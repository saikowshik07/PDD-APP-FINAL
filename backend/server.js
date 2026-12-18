
/**
 * SignVision AI — Production Express Backend
 * 
 * Supabase primary DB with flat-file fallback when credentials are absent.
 */

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const {
    createRequestId,
    normalizeEmail,
    validateRegistrationInput,
    summarizeErrorForLog,
    classifySupabaseError,
    runSupabaseWithRetry
} = require('./auth_helpers');

const app = express();

// ---------------------------------------------------------------------------
// Environment loader
// ---------------------------------------------------------------------------
const envPath = path.join(__dirname, '../.env');
if (fs.existsSync(envPath)) {
    fs.readFileSync(envPath, 'utf-8').split(/\r?\n/).forEach(line => {
        const t = line.trim();
        if (!t || t.startsWith('#')) return;
        const eq = t.indexOf('=');
        if (eq === -1) return;
        const key = t.slice(0, eq).trim();
        let val = t.slice(eq + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) val = val.slice(1, -1);
        if (!process.env[key]) process.env[key] = val;
    });
}

const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET.length < 32) {
    throw new Error('[FATAL] JWT_SECRET env var required (min 32 chars)');
}

// ---------------------------------------------------------------------------
// Supabase (primary) — require valid config in production/hosted builds
// ---------------------------------------------------------------------------
let supabase = null;
let supabaseConfigIssue = null;
const hasSbUrl = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_URL.trim());
const hasSbKey = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY.trim());

if (hasSbUrl && hasSbKey) {
    try {
        const { createClient } = require('@supabase/supabase-js');
        supabase = createClient(process.env.SUPABASE_URL.trim(), process.env.SUPABASE_SERVICE_ROLE_KEY.trim(), {
            auth: { autoRefreshToken: false, persistSession: false }
        });
        console.log('[DB] Supabase connected:', process.env.SUPABASE_URL);
    } catch (e) {
        supabaseConfigIssue = 'Supabase client initialization failed';
        console.error('[DB] Supabase init failed:', e.message);
    }
} else if (hasSbUrl !== hasSbKey) {
    supabaseConfigIssue = 'Partial Supabase configuration: both SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.';
    console.error('[DB]', supabaseConfigIssue);
} else if (process.env.NODE_ENV === 'production') {
    supabaseConfigIssue = 'Supabase configuration missing in production environment.';
    console.error('[DB]', supabaseConfigIssue);
} else {
    console.log('[DB] Supabase not configured — local flat-file development mode');
}

// Flat-file fallback (override DB_FILE for persistent disk mounts)
const DB_FILE = process.env.DB_FILE || path.join(__dirname, '../database/db.json');
const defaultDB = { users: [], contacts: [], translations: [], emergencyLogs: [], progressLogs: [] };

const INFERENCE_SERVICE_URL = (process.env.INFERENCE_SERVICE_URL || '').trim().replace(/\/+$/, '');
const MODELS_DIR = process.env.MODELS_DIR || path.join(__dirname, 'ml', 'saved_models');
const PREDICTION_CONFIDENCE_THRESHOLD = Number(process.env.PREDICTION_CONFIDENCE_THRESHOLD || 0.65);

function readDB() {
    try {
        if (!fs.existsSync(DB_FILE)) {
            const dir = path.dirname(DB_FILE);
            if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
            fs.writeFileSync(DB_FILE, JSON.stringify(defaultDB, null, 2), 'utf-8');
            return defaultDB;
        }
        return JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
    } catch { return defaultDB; }
}

function writeDB(data) {
    try { fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8'); } catch (e) { console.error('DB write error:', e); }
}

// ---------------------------------------------------------------------------
// Middleware
// ---------------------------------------------------------------------------
const defaultDevOrigins = [
    'http://localhost:5000',
    'http://127.0.0.1:5000',
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:5174',
    'http://localhost:4173',
    'http://127.0.0.1:4173'
];
const configuredOrigins = process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map(o => o.trim()).filter(Boolean)
    : [];
const allowedOrigins = Array.from(new Set([...defaultDevOrigins, ...configuredOrigins]));
if (process.env.RENDER_EXTERNAL_URL && !allowedOrigins.includes(process.env.RENDER_EXTERNAL_URL)) {
    allowedOrigins.push(process.env.RENDER_EXTERNAL_URL.trim().replace(/\/+$/, ''));
}

app.set('trust proxy', 1);
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            imgSrc: ["'self'", 'data:', 'blob:'],
            mediaSrc: ["'self'", 'blob:', 'data:'],
            upgradeInsecureRequests: null
        }
    },
    crossOriginEmbedderPolicy: false
}));
app.use(cors((req, cb) => {
    const origin = req.header('Origin');
    const host = req.get('host');
    const isSameOrigin = Boolean(
        origin &&
        host &&
        (origin === `http://${host}` || origin === `https://${host}`)
    );
    if (!origin || isSameOrigin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        return cb(null, {
            origin: true,
            methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
            allowedHeaders: ['Content-Type', 'Authorization'],
            credentials: true
        });
    }
    return cb(new Error('Origin not permitted'));
}));
app.use(express.json({ limit: '5mb' }));
app.use((error, req, res, next) => {
    if (error.type === 'entity.parse.failed') {
        return res.status(400).json({ error: 'Invalid JSON request body' });
    }
    return next(error);
});

// Rate limiter — 120 req/min per IP (higher allowance for real-time /api/predict)
const rlStore = new Map();
app.use((req, res, next) => {
    const ip = req.ip || req.socket.remoteAddress;
    const now = Date.now();
    const win = 60000;
    const key = req.path === '/api/predict' ? `${ip}:predict` : ip;
    const limit = req.path === '/api/predict' ? 600 : 120;
    if (!rlStore.has(key)) rlStore.set(key, []);
    const ts = rlStore.get(key).filter(t => now - t < win);
    ts.push(now);
    rlStore.set(key, ts);
    if (ts.length > limit) return res.status(429).json({ error: 'Too many requests' });
    next();
});

// ---------------------------------------------------------------------------
// JWT (custom HS256, no jsonwebtoken dep)
// ---------------------------------------------------------------------------
const jwtUtils = {
    sign(payload, secret) {
        const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
        const exp = Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60;
        const body = Buffer.from(JSON.stringify({ ...payload, exp })).toString('base64url');
        const sig = crypto.createHmac('sha256', secret).update(`${header}.${body}`).digest('base64url');
        return `${header}.${body}.${sig}`;
    },
    verify(token, secret) {
        const p = token.split('.');
        if (p.length !== 3) throw new Error('Invalid token');
        const sig = crypto.createHmac('sha256', secret).update(`${p[0]}.${p[1]}`).digest('base64url');
        if (sig !== p[2]) throw new Error('Invalid signature');
        const decoded = JSON.parse(Buffer.from(p[1], 'base64url').toString());
        if (decoded.exp && Math.floor(Date.now() / 1000) > decoded.exp) throw new Error('Token expired');
        return decoded;
    }
};

// Strip password from user objects before returning
function sanitizeUser(u) {
    if (!u) return u;
    const out = { ...u };
    delete out.password;
    delete out.password_hash;
    return out;
}

// ---------------------------------------------------------------------------
// Auth middleware
// ---------------------------------------------------------------------------
async function authenticate(req, res, next) {
    const authHeader = req.headers['authorization'];
    if (!authHeader) return res.status(401).json({ error: 'Access token required' });
    const token = authHeader.split(' ')[1];
    if (!token || token === 'undefined') return res.status(401).json({ error: 'Access token required' });
    try {
        const decoded = jwtUtils.verify(token, JWT_SECRET);
        if (supabaseConfigIssue) {
            return res.status(503).json({ error: 'Authentication service is not configured on the server.' });
        }
        let user;
        if (supabase) {
            const { data, error } = await runSupabaseWithRetry(() =>
                supabase.from('users').select('*').eq('id', decoded.id).maybeSingle()
            );
            if (error) {
                const info = classifySupabaseError(error);
                console.error('[AUTH] Token profile lookup error:', summarizeErrorForLog(error));
                return res.status(info.httpStatus).json({ error: info.message, code: info.code });
            }
            user = data;
        } else {
            const db = readDB();
            user = db.users.find(u => u.id === decoded.id);
        }
        if (!user) return res.status(401).json({ error: 'User not found' });
        req.user = user;
        next();
    } catch (e) {
        return res.status(401).json({ error: 'Access token required or expired' });
    }
}

// ==========================================================================
// PUBLIC ROUTES
// ==========================================================================

async function checkDatabaseReadiness() {
    if (supabaseConfigIssue) {
        return {
            db: 'unconfigured',
            db_reachable: false,
            registration_ready: false,
            registration_status: 'unavailable',
            registration_message: supabaseConfigIssue
        };
    }
    if (!supabase) {
        return {
            db: 'flatfile',
            db_reachable: true,
            registration_ready: true,
            registration_status: 'ready',
            registration_message: 'Local flat-file account store ready (dev mode).'
        };
    }
    const res = await runSupabaseWithRetry(
        () => supabase.from('users').select('id').limit(1),
        { maxAttempts: 2, baseDelayMs: 250 }
    );
    if (res && res.error) {
        const info = classifySupabaseError(res.error);
        return {
            db: 'supabase',
            db_reachable: false,
            registration_ready: false,
            registration_status: 'unavailable',
            registration_message: info ? `${info.message} (${info.code})` : 'Account database unreachable.'
        };
    }
    return {
        db: 'supabase',
        db_reachable: true,
        registration_ready: true,
        registration_status: 'ready',
        registration_message: 'Account database reachable.'
    };
}

app.get('/api/health', async (req, res) => {
    const dbCheck = await checkDatabaseReadiness();
    res.json({
        status: 'ok',
        db: dbCheck.db,
        db_reachable: dbCheck.db_reachable,
        registration_ready: dbCheck.registration_ready,
        registration_status: dbCheck.registration_status,
        registration_message: dbCheck.registration_message,
        uptime: process.uptime(),
        timestamp: new Date().toISOString()
    });
});

function inspectLocalModelArtifacts() {
    const islJoblib = path.join(MODELS_DIR, 'isl.joblib');
    const aslJoblib = path.join(MODELS_DIR, 'asl.joblib');
    const hasIsl = fs.existsSync(islJoblib);
    const hasAsl = fs.existsSync(aslJoblib);
    return {
        isl: {
            ready: false,
            format: hasIsl ? 'joblib' : null,
            supported_labels: [],
            unsupported_labels: hasIsl ? [] : ['A-Z (ISL model weights not found)'],
            reason: hasIsl
                ? 'Model file exists; start Python inference service and set INFERENCE_SERVICE_URL'
                : 'Missing ISL model file (backend/ml/saved_models/isl.joblib)'
        },
        asl: {
            ready: false,
            format: hasAsl ? 'joblib' : null,
            supported_labels: [],
            unsupported_labels: ['J', 'Z'],
            reason: hasAsl
                ? 'Model file exists; start Python inference service and set INFERENCE_SERVICE_URL'
                : 'Missing ASL model file (backend/ml/saved_models/asl.joblib)'
        }
    };
}

app.get('/api/models/status', async (req, res) => {
    const started = Date.now();
    if (INFERENCE_SERVICE_URL) {
        try {
            const resp = await fetch(`${INFERENCE_SERVICE_URL}/status`, {
                signal: AbortSignal.timeout(5000)
            });
            if (resp.ok) {
                const data = await resp.json();
                return res.json({
                    ...data,
                    backend_reachable: true,
                    cold_start_ms: Date.now() - started
                });
            }
            // Fallback probe for ZIP's FastAPI service layout (/api/v1/models/{lang}/status)
            const [islResp, aslResp] = await Promise.all([
                fetch(`${INFERENCE_SERVICE_URL}/api/v1/models/isl/status`, { signal: AbortSignal.timeout(5000) }),
                fetch(`${INFERENCE_SERVICE_URL}/api/v1/models/asl/status`, { signal: AbortSignal.timeout(5000) })
            ]);
            if (islResp.ok && aslResp.ok) {
                const isl = await islResp.json();
                const asl = await aslResp.json();
                const supported_languages = [];
                if (isl.status === 'ready') supported_languages.push('ISL');
                if (asl.status === 'ready') supported_languages.push('ASL');
                return res.json({
                    status: supported_languages.length > 0 ? 'ready' : 'unavailable',
                    ready: supported_languages.length > 0,
                    backend_reachable: true,
                    cold_start_ms: Date.now() - started,
                    supported_languages,
                    models: {
                        isl: { ...isl, ready: isl.status === 'ready', unsupported_labels: [] },
                        asl: { ...asl, ready: asl.status === 'ready', unsupported_labels: ['J', 'Z'] }
                    },
                    message: 'Connected to Python FastAPI inference service.'
                });
            }
            return res.status(503).json({
                status: 'warming_up',
                ready: false,
                backend_reachable: true,
                cold_start_ms: Date.now() - started,
                supported_languages: [],
                models: inspectLocalModelArtifacts(),
                message: `Inference service returned HTTP ${resp.status}`
            });
        } catch (e) {
            return res.status(503).json({
                status: 'warming_up',
                ready: false,
                backend_reachable: true,
                cold_start_ms: Date.now() - started,
                supported_languages: [],
                models: inspectLocalModelArtifacts(),
                message: `Inference service unreachable or warming up: ${e.message}`
            });
        }
    }

    const models = inspectLocalModelArtifacts();
    return res.json({
        status: 'unavailable',
        ready: false,
        backend_reachable: true,
        cold_start_ms: Date.now() - started,
        supported_languages: [],
        models,
        message: 'INFERENCE_SERVICE_URL is not configured.'
    });
});

function validatePredictionPayload(body) {
    if (!body || typeof body !== 'object') {
        return { error: 'Request body must be a JSON object', code: 'INVALID_PAYLOAD' };
    }
    const language = typeof body.language === 'string' ? body.language.trim().toUpperCase() : '';
    if (language !== 'ISL' && language !== 'ASL') {
        return { error: 'Unsupported language. Expected ISL or ASL.', code: 'INVALID_LANGUAGE' };
    }
    const source = body.source === 'upload' ? 'upload' : 'camera';
    const mirrored = Boolean(body.mirrored);
    const rotationDegrees = Number.isFinite(Number(body.rotation_degrees)) ? Number(body.rotation_degrees) : 0;

    const hasLandmarks = Array.isArray(body.landmarks);
    const hasImage = typeof body.image_base64 === 'string' && body.image_base64.trim().length > 0;
    if (!hasLandmarks && !hasImage) {
        return { error: 'Provide either 21 hand landmarks or image_base64.', code: 'EMPTY_INPUT' };
    }

    if (hasLandmarks) {
        if (body.landmarks.length === 0) {
            return { noHand: true, language, source, mirrored, rotationDegrees };
        }
        if (body.landmarks.length !== 21 || !body.landmarks.every(pt => Array.isArray(pt) && pt.length >= 2 && pt.every(v => typeof v === 'number' && Number.isFinite(v)))) {
            return { error: 'landmarks must be an array of 21 [x, y, z] finite numeric coordinates.', code: 'INVALID_LANDMARKS' };
        }
        const allZero = body.landmarks.every(pt => pt[0] === 0 && pt[1] === 0 && (pt[2] || 0) === 0);
        if (allZero) {
            return { noHand: true, language, source, mirrored, rotationDegrees };
        }
    }

    if (hasImage) {
        const cleaned = body.image_base64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '').trim();
        if (!/^[A-Za-z0-9+/=]+$/.test(cleaned)) {
            return { error: 'Invalid base64 image encoding.', code: 'INVALID_IMAGE' };
        }
        const buf = Buffer.from(cleaned, 'base64');
        if (buf.length < 64) {
            return { error: 'Image payload is too small or corrupted.', code: 'INVALID_IMAGE' };
        }
    }

    return {
        valid: true,
        language,
        source,
        mirrored,
        rotationDegrees,
        landmarks: hasLandmarks ? body.landmarks : null,
        image_base64: hasImage ? body.image_base64 : null
    };
}

app.post('/api/predict', async (req, res) => {
    const started = Date.now();
    const parsed = validatePredictionPayload(req.body);
    if (parsed.error) {
        return res.status(400).json({
            status: 'invalid_input',
            error: parsed.error,
            code: parsed.code,
            supported: false,
            prediction: null,
            confidence: 0,
            latency_ms: Date.now() - started
        });
    }
    if (parsed.noHand) {
        return res.json({
            status: 'no_hand',
            prediction: null,
            confidence: 0,
            supported: false,
            language: parsed.language,
            latency_ms: Date.now() - started,
            message: 'Blank frame or no hand landmarks detected.'
        });
    }

    if (!INFERENCE_SERVICE_URL) {
        return res.status(503).json({
            status: 'model_unavailable',
            prediction: null,
            confidence: 0,
            supported: false,
            language: parsed.language,
            latency_ms: Date.now() - started,
            error: `Real ${parsed.language} inference model is not deployed. Provide trained weights/label map and configure INFERENCE_SERVICE_URL.`
        });
    }

    try {
        let resp = await fetch(`${INFERENCE_SERVICE_URL}/predict`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                language: parsed.language,
                landmarks: parsed.landmarks,
                image_base64: parsed.image_base64,
                source: parsed.source,
                mirrored: parsed.mirrored,
                rotation_degrees: parsed.rotationDegrees
            }),
            signal: AbortSignal.timeout(10000)
        });
        // Fallback to FastAPI binary image endpoint (/api/v1/predict/{language}) if /predict is 404
        if (resp.status === 404 && parsed.image_base64) {
            const cleaned = parsed.image_base64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '').trim();
            const imgBuf = Buffer.from(cleaned, 'base64');
            resp = await fetch(`${INFERENCE_SERVICE_URL}/api/v1/predict/${parsed.language.toLowerCase()}?threshold=${PREDICTION_CONFIDENCE_THRESHOLD}`, {
                method: 'POST',
                headers: { 'Content-Type': 'image/jpeg' },
                body: imgBuf,
                signal: AbortSignal.timeout(10000)
            });
        }
        const raw = await resp.json();
        const latencyMs = Date.now() - started;

        if (!resp.ok) {
            return res.status(resp.status).json({
                ...raw,
                latency_ms: latencyMs
            });
        }

        // Normalize both { status: 'predicted', prediction } and { status: 'recognized', label }
        const normalizedStatus = raw.status === 'recognized' ? 'predicted' : raw.status;
        const prediction = raw.prediction ?? raw.label ?? null;
        const confidence = Number(raw.confidence || 0);
        const supported = normalizedStatus === 'predicted' && Boolean(prediction);

        if (normalizedStatus === 'predicted' && confidence < PREDICTION_CONFIDENCE_THRESHOLD) {
            return res.json({
                status: 'low_confidence',
                prediction: null,
                confidence,
                supported: false,
                language: parsed.language,
                latency_ms: latencyMs,
                message: 'Low confidence frame — hold hand steady inside frame.'
            });
        }

        return res.json({
            ...raw,
            status: normalizedStatus,
            prediction,
            supported,
            confidence,
            language: parsed.language,
            latency_ms: latencyMs
        });
    } catch (e) {
        return res.status(503).json({
            status: 'inference_unreachable',
            prediction: null,
            confidence: 0,
            supported: false,
            language: parsed.language,
            latency_ms: Date.now() - started,
            error: `Inference service error: ${e.message}`
        });
    }
});

app.post('/api/translations/translate', (req, res) => {
    const { text, targetLang } = req.body;
    if (!text || !targetLang) return res.status(400).json({ error: 'Missing text or targetLang' });
    const dict = {
        hi: { hello: 'नमस्ते', help: 'मदद', emergency: 'आपातकाल' },
        te: { hello: 'నమస్కారం', help: 'సహాయం', emergency: 'అత్యవసర పరిస్థితి' }
    };
    const word = text.toLowerCase().trim();
    const translated = (dict[targetLang] && dict[targetLang][word]) ? dict[targetLang][word] : text;
    res.json({ translatedText: translated });
});

// Register — direct email+password, no OTP
app.post('/api/auth/register', async (req, res) => {
    const requestId = createRequestId();
    const rejectRegister = (status, msg, extra = {}) => {
        console.warn(`[AUTH req=${requestId}] POST /api/auth/register -> ${status} (${extra.code || msg})`);
        return res.status(status).json({ error: msg, request_id: requestId, ...extra });
    };

    if (supabaseConfigIssue) {
        return rejectRegister(503, 'Registration service is not configured on the server.', {
            code: 'REGISTRATION_CONFIG_MISSING'
        });
    }

    const validated = validateRegistrationInput(req.body);
    if (validated.error) {
        return rejectRegister(400, validated.error, {
            field: validated.field,
            code: validated.code
        });
    }

    try {
        const passwordHash = bcrypt.hashSync(validated.password, 10);
        const id = crypto.randomUUID ? crypto.randomUUID() : (crypto.randomBytes(16).toString('hex'));
        const emailLower = validated.email;
        const now = new Date().toISOString();
        const newUser = {
            id,
            name: validated.name,
            email: emailLower,
            password: passwordHash,
            user_type: validated.user_type,
            xp_points: 0,
            learning_streak: 0,
            login_method: 'password',
            created_date: now,
            last_login: now,
            accessibility_settings: { large_text: false, high_contrast: false, voice_assistant: false }
        };

        if (supabase) {
            // Case-insensitive lookup handles any legacy mixed-case emails cleanly without maybeSingle ambiguity
            const { data: existingRows, error: lookupError } = await runSupabaseWithRetry(() =>
                supabase.from('users').select('id').ilike('email', emailLower).limit(2)
            );
            if (lookupError) {
                const info = classifySupabaseError(lookupError);
                console.error(`[AUTH req=${requestId}] POST /api/auth/register lookup error:`, summarizeErrorForLog(lookupError));
                return res.status(info.httpStatus).json({
                    error: info.message,
                    code: info.code,
                    request_id: requestId
                });
            }
            if (Array.isArray(existingRows) && existingRows.length > 0) {
                if (existingRows.length > 1) {
                    console.warn(`[AUTH req=${requestId}] Duplicate email rows detected in users table during signup check`);
                }
                return rejectRegister(409, 'Email address already registered', {
                    field: 'email',
                    code: 'EMAIL_ALREADY_REGISTERED'
                });
            }

            const { data, error } = await runSupabaseWithRetry(() =>
                supabase.from('users').insert(newUser).select().single()
            );
            if (error) {
                // Handle concurrent race or retry after connection drop where insert actually committed
                if (error.code === '23505') {
                    const checkOwn = await runSupabaseWithRetry(() =>
                        supabase.from('users').select('*').eq('id', newUser.id).maybeSingle()
                    );
                    if (checkOwn && checkOwn.data) {
                        const token = jwtUtils.sign({ id: checkOwn.data.id, email: checkOwn.data.email }, JWT_SECRET);
                        console.log(`[AUTH req=${requestId}] POST /api/auth/register -> 201 (recovered idempotent retry)`);
                        return res.status(201).json({ message: 'Registration successful', token, user: sanitizeUser(checkOwn.data) });
                    }
                    return rejectRegister(409, 'Email address already registered', {
                        field: 'email',
                        code: 'EMAIL_ALREADY_REGISTERED'
                    });
                }
                const info = classifySupabaseError(error);
                console.error(`[AUTH req=${requestId}] POST /api/auth/register insert error:`, summarizeErrorForLog(error));
                return res.status(info.httpStatus).json({
                    error: info.message,
                    code: info.code,
                    request_id: requestId
                });
            }

            const token = jwtUtils.sign({ id: data.id, email: data.email }, JWT_SECRET);
            console.log(`[AUTH req=${requestId}] POST /api/auth/register -> 201`);
            return res.status(201).json({ message: 'Registration successful', token, user: sanitizeUser(data) });
        } else {
            const db = readDB();
            if (db.users.find(u => normalizeEmail(u.email) === emailLower)) {
                return rejectRegister(409, 'Email address already registered', {
                    field: 'email',
                    code: 'EMAIL_ALREADY_REGISTERED'
                });
            }
            db.users.push(newUser);
            writeDB(db);
            const token = jwtUtils.sign({ id: newUser.id, email: newUser.email }, JWT_SECRET);
            console.log(`[AUTH req=${requestId}] POST /api/auth/register -> 201`);
            return res.status(201).json({ message: 'Registration successful', token, user: sanitizeUser(newUser) });
        }
    } catch (e) {
        const info = classifySupabaseError(e);
        console.error(`[AUTH req=${requestId}] POST /api/auth/register exception:`, summarizeErrorForLog(e));
        return res.status(info.httpStatus).json({ error: info.message, code: info.code, request_id: requestId });
    }
});

// Login — email + password
app.post('/api/auth/login', async (req, res) => {
    const requestId = createRequestId();
    const { email, password } = req.body || {};
    const rejectLogin = (status, msg, extra = {}) => {
        console.warn(`[AUTH req=${requestId}] POST /api/auth/login -> ${status} (${extra.code || msg})`);
        return res.status(status).json({ error: msg, request_id: requestId, ...extra });
    };
    if (supabaseConfigIssue) {
        return rejectLogin(503, 'Authentication service is not configured on the server.', {
            code: 'AUTH_CONFIG_MISSING'
        });
    }
    const emailLower = normalizeEmail(email);
    if (!emailLower || typeof password !== 'string' || !password) {
        return rejectLogin(400, 'Email and password are required', {
            field: !emailLower ? 'email' : 'password',
            code: 'MISSING_CREDENTIALS'
        });
    }

    try {
        let user;

        if (supabase) {
            const { data: rows, error } = await runSupabaseWithRetry(() =>
                supabase.from('users').select('*').ilike('email', emailLower).limit(2)
            );
            if (error) {
                const info = classifySupabaseError(error);
                console.error(`[AUTH req=${requestId}] POST /api/auth/login lookup error:`, summarizeErrorForLog(error));
                return res.status(info.httpStatus).json({ error: info.message, code: info.code, request_id: requestId });
            }
            user = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
        } else {
            const db = readDB();
            user = db.users.find(u => normalizeEmail(u.email) === emailLower);
        }

        if (!user) return rejectLogin(401, 'Invalid email or password', { code: 'INVALID_CREDENTIALS' });
        const hash = user.password || user.password_hash;
        if (typeof hash !== 'string' || !hash || !bcrypt.compareSync(password, hash)) {
            return rejectLogin(401, 'Invalid email or password', { code: 'INVALID_CREDENTIALS' });
        }

        if (supabase) {
            const { error: updateErr } = await runSupabaseWithRetry(() =>
                supabase.from('users').update({ last_login: new Date().toISOString() }).eq('id', user.id)
            );
            if (updateErr) {
                console.warn(`[AUTH req=${requestId}] last_login update warning:`, summarizeErrorForLog(updateErr));
            }
        } else {
            const db = readDB();
            const idx = db.users.findIndex(u => u.id === user.id);
            if (idx !== -1) { db.users[idx].last_login = new Date().toISOString(); writeDB(db); }
        }

        const token = jwtUtils.sign({ id: user.id, email: user.email }, JWT_SECRET);
        console.log(`[AUTH req=${requestId}] POST /api/auth/login -> 200`);
        return res.json({ message: 'Login successful', token, user: sanitizeUser(user) });
    } catch (e) {
        const info = classifySupabaseError(e);
        console.error(`[AUTH req=${requestId}] POST /api/auth/login exception:`, summarizeErrorForLog(e));
        return res.status(info.httpStatus).json({ error: info.message, code: info.code, request_id: requestId });
    }
});

// ==========================================================================
// PRIVATE ROUTES
// ==========================================================================

app.get('/api/users/profile', authenticate, (req, res) => {
    res.json(sanitizeUser(req.user));
});

app.put('/api/users/settings', authenticate, async (req, res) => {
    const { name, user_type, xp_points, learning_streak, accessibility_settings } = req.body;
    const updates = {};
    if (name !== undefined) updates.name = name;
    if (user_type !== undefined) updates.user_type = user_type;
    if (xp_points !== undefined) updates.xp_points = xp_points;
    if (learning_streak !== undefined) updates.learning_streak = learning_streak;
    if (accessibility_settings !== undefined) updates.accessibility_settings = accessibility_settings;

    try {
        if (supabase) {
            const { data, error } = await supabase.from('users').update(updates).eq('id', req.user.id).select().single();
            if (error) return res.status(500).json({ error: error.message });
            return res.json({ message: 'Settings updated', user: sanitizeUser(data) });
        } else {
            const db = readDB();
            const idx = db.users.findIndex(u => u.id === req.user.id);
            if (idx === -1) return res.status(404).json({ error: 'User not found' });
            Object.assign(db.users[idx], updates);
            writeDB(db);
            return res.json({ message: 'Settings updated', user: sanitizeUser(db.users[idx]) });
        }
    } catch (e) { return res.status(500).json({ error: e.message }); }
});

app.get('/api/contacts', authenticate, async (req, res) => {
    try {
        if (supabase) {
            const { data, error } = await supabase.from('contacts').select('*').eq('user_id', req.user.id).order('created_at', { ascending: false });
            if (error) return res.status(500).json({ error: error.message });
            return res.json(data || []);
        } else {
            const db = readDB();
            return res.json(db.contacts.filter(c => c.user_id === req.user.id));
        }
    } catch (e) { return res.status(500).json({ error: e.message }); }
});

app.post('/api/contacts', authenticate, async (req, res) => {
    const { name, phone, category, priority } = req.body;
    if (!name || !phone || !category) return res.status(400).json({ error: 'Name, phone, and category are required' });
    const contact = { user_id: req.user.id, name, phone, category, priority: !!priority };
    try {
        if (supabase) {
            const { data, error } = await supabase.from('contacts').insert(contact).select().single();
            if (error) return res.status(500).json({ error: error.message });
            return res.status(201).json(data);
        } else {
            const db = readDB();
            const c = { id: Date.now(), ...contact };
            db.contacts.push(c);
            writeDB(db);
            return res.status(201).json(c);
        }
    } catch (e) { return res.status(500).json({ error: e.message }); }
});

app.put('/api/contacts/:id', authenticate, async (req, res) => {
    const { name, phone, category, priority } = req.body;
    const updates = {};
    if (name !== undefined) updates.name = name;
    if (phone !== undefined) updates.phone = phone;
    if (category !== undefined) updates.category = category;
    if (priority !== undefined) updates.priority = !!priority;
    try {
        if (supabase) {
            const { data, error } = await supabase.from('contacts').update(updates).eq('id', req.params.id).eq('user_id', req.user.id).select().single();
            if (error) return res.status(500).json({ error: error.message });
            if (!data) return res.status(404).json({ error: 'Contact not found' });
            return res.json(data);
        } else {
            const db = readDB();
            const idx = db.contacts.findIndex(c => String(c.id) === req.params.id && c.user_id === req.user.id);
            if (idx === -1) return res.status(404).json({ error: 'Contact not found' });
            Object.assign(db.contacts[idx], updates);
            writeDB(db);
            return res.json(db.contacts[idx]);
        }
    } catch (e) { return res.status(500).json({ error: e.message }); }
});

app.delete('/api/contacts/:id', authenticate, async (req, res) => {
    try {
        if (supabase) {
            const { error } = await supabase.from('contacts').delete().eq('id', req.params.id).eq('user_id', req.user.id);
            if (error) return res.status(500).json({ error: error.message });
            return res.json({ message: 'Contact deleted' });
        } else {
            const db = readDB();
            const before = db.contacts.length;
            db.contacts = db.contacts.filter(c => !(String(c.id) === req.params.id && c.user_id === req.user.id));
            if (db.contacts.length === before) return res.status(404).json({ error: 'Contact not found' });
            writeDB(db);
            return res.json({ message: 'Contact deleted' });
        }
    } catch (e) { return res.status(500).json({ error: e.message }); }
});

app.post('/api/translations', authenticate, async (req, res) => {
    const { source_type, source_content, translated_content, confidence } = req.body;
    if (!source_type || !source_content || !translated_content) return res.status(400).json({ error: 'Missing required fields' });
    const record = { user_id: req.user.id, source_type, source_content, translated_content, confidence: confidence || 100.0 };
    try {
        if (supabase) {
            const { data, error } = await supabase.from('translations').insert(record).select().single();
            if (error) return res.status(500).json({ error: error.message });
            return res.status(201).json(data);
        } else {
            const db = readDB();
            const t = { id: crypto.randomBytes(8).toString('hex'), ...record, created_at: new Date().toISOString() };
            db.translations.unshift(t);
            writeDB(db);
            return res.status(201).json(t);
        }
    } catch (e) { return res.status(500).json({ error: e.message }); }
});

app.get('/api/translations/history', authenticate, async (req, res) => {
    try {
        if (supabase) {
            const { data, error } = await supabase.from('translations').select('*').eq('user_id', req.user.id).order('created_at', { ascending: false });
            if (error) return res.status(500).json({ error: error.message });
            return res.json(data || []);
        } else {
            const db = readDB();
            return res.json(db.translations.filter(t => t.user_id === req.user.id));
        }
    } catch (e) { return res.status(500).json({ error: e.message }); }
});

app.post('/api/learning/progress', authenticate, async (req, res) => {
    const { category, lesson_name, xp_earned: xp = 10, accuracy_score: accuracy = 80 } = req.body ?? {};
    if (typeof category !== 'string' || !category.trim() || typeof lesson_name !== 'string' || !lesson_name.trim()) {
        return res.status(400).json({ error: 'Category and lesson name are required' });
    }
    if (!Number.isSafeInteger(xp) || xp < 0 || !Number.isFinite(accuracy) || accuracy < 0 || accuracy > 100) {
        return res.status(400).json({ error: 'XP must be a non-negative integer and accuracy must be between 0 and 100' });
    }
    const progress = {
        user_id: req.user.id,
        category: category.trim(),
        lesson_name: lesson_name.trim(),
        xp_earned: xp,
        accuracy_score: accuracy
    };
    try {
        if (supabase) {
            const { data, error } = await supabase.from('progress_logs').insert(progress).select().single();
            if (error) return res.status(500).json({ error: error.message });
            await supabase.from('users').update({
                xp_points: (req.user.xp_points || 0) + xp,
                learning_streak: (req.user.learning_streak || 0) + 1
            }).eq('id', req.user.id);
            return res.status(201).json({ progress: data });
        } else {
            const db = readDB();
            const p = { id: crypto.randomBytes(8).toString('hex'), ...progress, completed_at: new Date().toISOString() };
            db.progressLogs.push(p);
            const uIdx = db.users.findIndex(u => u.id === req.user.id);
            if (uIdx !== -1) {
                db.users[uIdx].xp_points = (db.users[uIdx].xp_points || 0) + xp;
                db.users[uIdx].learning_streak = (db.users[uIdx].learning_streak || 0) + 1;
            }
            writeDB(db);
            return res.status(201).json({ progress: p });
        }
    } catch (e) { return res.status(500).json({ error: e.message }); }
});

app.post('/api/emergency/sos', authenticate, async (req, res) => {
    const { phrase_used, location } = req.body;
    const alert = { user_id: req.user.id, phrase_used, location: location || null, audio_played: true };
    try {
        if (supabase) {
            const { data, error } = await supabase.from('emergency_logs').insert(alert).select().single();
            if (error) return res.status(500).json({ error: error.message });
            return res.status(201).json({ status: 'ALERT_SENT', data });
        } else {
            const db = readDB();
            const a = { id: crypto.randomBytes(8).toString('hex'), ...alert, created_at: new Date().toISOString() };
            db.emergencyLogs.push(a);
            writeDB(db);
            return res.status(201).json({ status: 'ALERT_SENT', data: a });
        }
    } catch (e) { return res.status(500).json({ error: e.message }); }
});

const SIGN_MEDIA_DIR = path.join(__dirname, 'sign_media');
if (fs.existsSync(SIGN_MEDIA_DIR)) {
    app.use('/sign-media', express.static(SIGN_MEDIA_DIR));
}

app.get('/api/sign-sequences', (req, res) => {
    const lang = String(req.query.language || 'ISL').trim().toUpperCase();
    const rawText = String(req.query.text || '').trim();
    const catalogPath = path.join(SIGN_MEDIA_DIR, 'catalog.json');
    if (!fs.existsSync(catalogPath)) {
        return res.status(503).json({ error: 'Sign reference catalog unavailable on server.' });
    }
    try {
        const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf-8'));
        const langKey = lang === 'ASL' ? 'asl' : 'isl';
        const lettersMap = catalog[langKey] || {};
        const unsupportedLetters = langKey === 'asl' ? new Set(['J', 'Z']) : new Set();

        const missingWords = [];
        const unsupportedChars = [];
        const steps = [];

        const words = rawText ? rawText.split(/\s+/).filter(Boolean) : [];
        for (const word of words) {
            const cleanLetters = word.toUpperCase().replace(/[^A-Z0-9]/g, '');
            if (cleanLetters.length > 1) {
                missingWords.push(word);
            }
            for (const ch of word.toUpperCase()) {
                if (lettersMap[ch] && !unsupportedLetters.has(ch)) {
                    steps.push({
                        label: ch,
                        kind: 'fingerspell_reference',
                        language: langKey.toUpperCase(),
                        media_url: lettersMap[ch],
                        verified_motion: false
                    });
                } else if (/[A-Z0-9]/.test(ch) && !unsupportedChars.includes(ch)) {
                    unsupportedChars.push(ch);
                }
            }
        }

        return res.json({
            language: langKey.toUpperCase(),
            input: rawText,
            mode: steps.length > 0 ? 'fingerspelling_reference' : 'unsupported',
            verified_word_animations: [],
            missing_word_animations: missingWords,
            unsupported_characters: unsupportedChars,
            supported_letters: Object.keys(lettersMap),
            steps
        });
    } catch (e) {
        return res.status(500).json({ error: `Failed to inspect sign catalog: ${e.message}` });
    }
});

const DEBUG_APK_PATH = path.join(__dirname, '../mobile/app/build/outputs/apk/debug/app-debug.apk');
app.get(['/apk', '/download/signvision-ai.apk'], (req, res) => {
    if (!fs.existsSync(DEBUG_APK_PATH)) {
        return res.status(404).json({ error: 'Debug APK not found. Run :app:assembleDebug first.' });
    }
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    return res.download(DEBUG_APK_PATH, 'SignVisionAI-debug.apk');
});

const FRONTEND_DIST = path.join(__dirname, '../frontend/dist');
if (fs.existsSync(FRONTEND_DIST)) {
    app.use(express.static(FRONTEND_DIST));
    app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api')) return next();
        return res.sendFile(path.join(FRONTEND_DIST, 'index.html'));
    });
}

app.use((req, res) => {
    res.status(404).json({ error: `Route not found: ${req.method} ${req.path}` });
});

if (require.main === module) {
    app.listen(PORT, '0.0.0.0', () => {
        console.log(`SignVision AI backend running on http://0.0.0.0:${PORT}`);
        console.log(`DB mode: ${supabaseConfigIssue ? 'UNCONFIGURED' : (supabase ? 'Supabase' : 'flat-file fallback')}`);
        // Warm up Supabase connection on boot and keep free-tier active while server runs
        checkDatabaseReadiness().then((r) => {
            console.log(`[DB] Startup readiness: ${r.registration_status} (${r.registration_message})`);
        }).catch(() => { });
        const keepAlive = setInterval(() => {
            checkDatabaseReadiness().catch(() => { });
        }, 6 * 60 * 60 * 1000);
        if (typeof keepAlive.unref === 'function') keepAlive.unref();
    });
}

module.exports = {
    app,
    checkDatabaseReadiness,
    __setSupabaseForTest(client, configIssue = null) {
        supabase = client;
        supabaseConfigIssue = configIssue;
    }
};
