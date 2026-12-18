import express from 'npm:express@4.21.2'
import { mountAccessibility } from './accessibility.js'
import bcrypt from 'npm:bcryptjs@2.4.3'
import crypto from 'node:crypto'
import { Buffer } from 'node:buffer'
import process from 'node:process'
import { createClient } from 'npm:@supabase/supabase-js@2.108.2'
import rateLimit from 'npm:express-rate-limit@7.5.1'

const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default
if (!serviceKey) throw Error('Supabase server credentials unavailable')
// Domain separation keeps the app session key distinct from Supabase credentials.
const JWT_SECRET = Deno.env.get('SIGNVISION_SESSION_SECRET') ||
    crypto.createHmac('sha256', serviceKey).update('signvision/session/v1').digest('hex')
if (JWT_SECRET.length < 32) throw Error('Session secret is too short')
const supabase = createClient(Deno.env.get('SUPABASE_URL'), serviceKey, {auth:{persistSession:false, autoRefreshToken:false}})
const service = express()
const app = express.Router()
service.set('trust proxy', 1)
service.use('/signvision', express.json({limit:'64kb'}), app)
app.use('/api/auth',rateLimit({windowMs:60000,limit:20}))


const VALID_USER_TYPES = ['student', 'deaf_user', 'teacher', 'public_user'];

function createRequestId() {
    return crypto.randomBytes(6).toString('hex');
}

function normalizeEmail(raw) {
    return typeof raw === 'string' ? raw.trim().toLowerCase() : '';
}

function isValidEmailFormat(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validateRegistrationInput(body) {
    const { name, email, password, user_type } = body || {};
    if (typeof name !== 'string' || !name.trim()) {
        return { error: 'Full name is required', field: 'name', code: 'MISSING_NAME' };
    }
    const cleanName = name.trim();
    if (cleanName.length > 200) {
        return { error: 'Full name must be 200 characters or less', field: 'name', code: 'NAME_TOO_LONG' };
    }
    const cleanEmail = normalizeEmail(email);
    if (!cleanEmail) {
        return { error: 'Email address is required', field: 'email', code: 'MISSING_EMAIL' };
    }
    if (!isValidEmailFormat(cleanEmail)) {
        return { error: 'Invalid email address', field: 'email', code: 'INVALID_EMAIL' };
    }
    if (typeof password !== 'string' || !password) {
        return { error: 'Password is required', field: 'password', code: 'MISSING_PASSWORD' };
    }
    if (password.length < 8) {
        return { error: 'Password must be at least 8 characters', field: 'password', code: 'WEAK_PASSWORD_LENGTH' };
    }
    if (!/[A-Z]/.test(password)) {
        return { error: 'Password must contain at least one uppercase letter', field: 'password', code: 'WEAK_PASSWORD_UPPER' };
    }
    if (!/[a-z]/.test(password)) {
        return { error: 'Password must contain at least one lowercase letter', field: 'password', code: 'WEAK_PASSWORD_LOWER' };
    }
    if (!/[0-9]/.test(password)) {
        return { error: 'Password must contain at least one number', field: 'password', code: 'WEAK_PASSWORD_DIGIT' };
    }

    let safeUserType = 'public_user';
    if (user_type !== undefined && user_type !== null && String(user_type).trim() !== '') {
        const candidate = String(user_type).trim();
        if (!VALID_USER_TYPES.includes(candidate)) {
            return {
                error: `Invalid profile type. Allowed: ${VALID_USER_TYPES.join(', ')}`,
                field: 'user_type',
                code: 'INVALID_USER_TYPE'
            };
        }
        safeUserType = candidate;
    }

    return {
        name: cleanName,
        email: cleanEmail,
        password,
        user_type: safeUserType
    };
}

function summarizeErrorForLog(error) {
    if (!error) return 'unknown_error';
    const code = error.code ? `[${error.code}] ` : '';
    const msg = String(error.message || error || '');
    if (/<!doctype html|<html/i.test(msg)) {
        const titleMatch = msg.match(/<title>([^<]{1,120})<\/title>/i);
        const cfStatus = titleMatch ? titleMatch[1].trim() : 'HTML error page from upstream proxy';
        return `${code}${cfStatus}`;
    }
    return `${code}${msg.replace(/\s+/g, ' ').trim().slice(0, 180)}`;
}

function classifySupabaseError(error) {
    if (!error) return null;
    const code = String(error.code || '');
    const msg = String(error.message || error || '');
    const status = Number(error.status || error.statusCode || 0);

    if (code === '23505') {
        return {
            transient: false,
            httpStatus: 409,
            code: 'EMAIL_ALREADY_REGISTERED',
            message: 'Email address already registered'
        };
    }
    if (code === 'PGRST116') {
        return {
            transient: false,
            httpStatus: 409,
            code: 'EMAIL_CONFLICT',
            message: 'Email address already registered'
        };
    }

    const isTransientHtmlOrUpstream =
        /<!doctype html|<html|error code 52\d|invalid ssl certificate|hibernation-pool|502 bad gateway|503 service|504 gateway/i.test(msg) ||
        /fetch failed|econnreset|etimedout|econnrefused|enotfound|ehostunreach|socket|network|timeout|abort/i.test(msg) ||
        (status >= 502 && status <= 526);

    if (isTransientHtmlOrUpstream) {
        return {
            transient: true,
            httpStatus: 503,
            code: 'DB_TEMPORARILY_UNAVAILABLE',
            message: 'Account database is waking up or temporarily unavailable. Please retry.'
        };
    }

    if (
        /invalid api key|jwt|permission denied|pgrst301|relation .* does not exist/i.test(msg) ||
        status === 401 ||
        status === 403
    ) {
        return {
            transient: false,
            httpStatus: 503,
            code: 'DB_CONFIG_ERROR',
            message: 'Account registration service is misconfigured on the server.'
        };
    }

    return {
        transient: false,
        httpStatus: 503,
        code: 'DB_ERROR',
        message: 'Account database error. Please retry shortly.'
    };
}

async function runSupabaseWithRetry(fn, options = {}) {
    const maxAttempts = options.maxAttempts || 4;
    const baseDelayMs = options.baseDelayMs !== undefined ? options.baseDelayMs : 600;
    const sleepFn = options.sleepFn || ((ms) => new Promise((r) => setTimeout(r, ms)));

    let lastResult = null;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
            const res = await fn();
            lastResult = res;
            if (!res || !res.error) return res;
            const info = classifySupabaseError(res.error);
            if (!info || !info.transient || attempt >= maxAttempts) {
                return res;
            }
        } catch (err) {
            lastResult = { error: err };
            const info = classifySupabaseError(err);
            if (!info || !info.transient || attempt >= maxAttempts) {
                return lastResult;
            }
        }
        if (baseDelayMs > 0) {
            await sleepFn(baseDelayMs * attempt);
        }
    }
    return lastResult;
}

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
        if (sig.length !== p[2].length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(p[2]))) throw new Error('Invalid signature');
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
        let user;
        const { data, error } = await runSupabaseWithRetry(() =>
            supabase.from('users').select('*').eq('id', decoded.id).maybeSingle()
        );
        if (error) {
            const info = classifySupabaseError(error);
            console.error('[AUTH] Token profile lookup error:', summarizeErrorForLog(error));
            return res.status(info.httpStatus).json({ error: info.message, code: info.code });
        }
        user = data;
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

app.post('/api/auth/register', async (req, res) => {
    const requestId = createRequestId();
    const rejectRegister = (status, msg, extra = {}) => {
        console.warn(`[AUTH req=${requestId}] POST /api/auth/register -> ${status} (${extra.code || msg})`);
        return res.status(status).json({ error: msg, request_id: requestId, ...extra });
    };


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

        // Case-insensitive lookup handles any legacy mixed-case emails cleanly without maybeSingle ambiguity
        const { data: existingRows, error: lookupError } = await runSupabaseWithRetry(() =>
            supabase.from('users').select('id').ilike('email', emailLower.replace(/[\\%_]/g, '\\$&')).limit(2)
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
    const emailLower = normalizeEmail(email);
    if (!emailLower || typeof password !== 'string' || !password) {
        return rejectLogin(400, 'Email and password are required', {
            field: !emailLower ? 'email' : 'password',
            code: 'MISSING_CREDENTIALS'
        });
    }

    try {
        let user;

        const { data: rows, error } = await runSupabaseWithRetry(() =>
            supabase.from('users').select('*').ilike('email', emailLower.replace(/[\\%_]/g, '\\$&')).limit(2)
        );
        if (error) {
            const info = classifySupabaseError(error);
            console.error(`[AUTH req=${requestId}] POST /api/auth/login lookup error:`, summarizeErrorForLog(error));
            return res.status(info.httpStatus).json({ error: info.message, code: info.code, request_id: requestId });
        }
        user = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;

        if (!user) return rejectLogin(401, 'Invalid email or password', { code: 'INVALID_CREDENTIALS' });
        const hash = user.password || user.password_hash;
        if (typeof hash !== 'string' || !hash || !bcrypt.compareSync(password, hash)) {
            return rejectLogin(401, 'Invalid email or password', { code: 'INVALID_CREDENTIALS' });
        }

        const { error: updateErr } = await runSupabaseWithRetry(() =>
            supabase.from('users').update({ last_login: new Date().toISOString() }).eq('id', user.id)
        );
        if (updateErr) {
            console.warn(`[AUTH req=${requestId}] last_login update warning:`, summarizeErrorForLog(updateErr));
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
        const { data, error } = await supabase.from('users').update(updates).eq('id', req.user.id).select().single();
        if (error) return res.status(500).json({ error: error.message });
        return res.json({ message: 'Settings updated', user: sanitizeUser(data) });
    } catch (e) { return res.status(500).json({ error: e.message }); }
});

app.get('/api/contacts', authenticate, async (req, res) => {
    try {
        const { data, error } = await supabase.from('contacts').select('*').eq('user_id', req.user.id).order('priority', { ascending: false });
        if (error) return res.status(500).json({ error: error.message });
        return res.json(data || []);
    } catch (e) { return res.status(500).json({ error: e.message }); }
});

app.post('/api/contacts', authenticate, async (req, res) => {
    const { name, phone, category, priority } = req.body;
    if (!name || !phone || !category) return res.status(400).json({ error: 'Name, phone, and category are required' });
    const contact = { id: crypto.randomInt(1, 2 ** 47), user_id: req.user.id, name, phone, category, priority: !!priority };
    try {
        const { data, error } = await supabase.from('contacts').insert(contact).select().single();
        if (error) return res.status(500).json({ error: error.message });
        return res.status(201).json(data);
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
        const { data, error } = await supabase.from('contacts').update(updates).eq('id', req.params.id).eq('user_id', req.user.id).select().single();
        if (error) return res.status(500).json({ error: error.message });
        if (!data) return res.status(404).json({ error: 'Contact not found' });
        return res.json(data);
    } catch (e) { return res.status(500).json({ error: e.message }); }
});

app.delete('/api/contacts/:id', authenticate, async (req, res) => {
    try {
        const { error } = await supabase.from('contacts').delete().eq('id', req.params.id).eq('user_id', req.user.id);
        if (error) return res.status(500).json({ error: error.message });
        return res.json({ message: 'Contact deleted' });
    } catch (e) { return res.status(500).json({ error: e.message }); }
});

app.post('/api/translations', authenticate, async (req, res) => {
    const { source_type, source_content, translated_content, confidence } = req.body;
    if (!source_type || !source_content || !translated_content) return res.status(400).json({ error: 'Missing required fields' });
    const record = { id: crypto.randomUUID(), user_id: req.user.id, source_type, source_content, translated_content, confidence: confidence || 100.0 };
    try {
        const { data, error } = await supabase.from('translations').insert(record).select().single();
        if (error) return res.status(500).json({ error: error.message });
        return res.status(201).json(data);
    } catch (e) { return res.status(500).json({ error: e.message }); }
});

app.get('/api/translations/history', authenticate, async (req, res) => {
    try {
        const { data, error } = await supabase.from('translations').select('*').eq('user_id', req.user.id).order('created_at', { ascending: false });
        if (error) return res.status(500).json({ error: error.message });
        return res.json(data || []);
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
    const progress = { id: crypto.randomUUID(),
        user_id: req.user.id,
        category: category.trim(),
        lesson_name: lesson_name.trim(),
        xp_earned: xp,
        accuracy_score: accuracy
    };
    try {
        const { data, error } = await supabase.from('progress_logs').insert(progress).select().single();
        if (error) return res.status(500).json({ error: error.message });
        await supabase.from('users').update({
            xp_points: (req.user.xp_points || 0) + xp,
            learning_streak: (req.user.learning_streak || 0) + 1
        }).eq('id', req.user.id);
        return res.status(201).json({ progress: data });
    } catch (e) { return res.status(500).json({ error: e.message }); }
});

app.post('/api/emergency/sos', authenticate, async (req, res) => {
    const { phrase_used, location } = req.body;
    const alert = { id: crypto.randomUUID(), user_id: req.user.id, phrase_used, location: location || null, audio_played: true };
    try {
        const { data, error } = await supabase.from('emergency_logs').insert(alert).select().single();
        if (error) return res.status(500).json({ error: error.message });
        return res.status(201).json({ status: 'ALERT_SENT', data });
    } catch (e) { return res.status(500).json({ error: e.message }); }
});


mountAccessibility(app, supabase, authenticate)

service.listen(8000)
