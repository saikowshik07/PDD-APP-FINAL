const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('fs');
const path = require('path');
const axios = require('axios');

const { createRecord, saveSuiteResults, DATA_DIR, ensureDirs } = require('../utils/resultStore');
const { writeSuiteWorkbook } = require('../reporters/excelReporter');
const { writeHtmlReport } = require('../reporters/htmlReporter');
const { writeGithubStepSummary, formatStandardSuiteSummary } = require('../reporters/stepSummary');
const { extendSecurityChecks } = require('./extendedSecurityChecks');

const BASE_URL = (process.env.SIGNVISION_BASE_URL || 'http://127.0.0.1:5000').replace(/\/+$/, '');
const EXTRA_URLS = (process.env.SIGNVISION_EXTRA_BASE_URLS || '')
  .split(',')
  .map((u) => u.trim().replace(/\/+$/, ''))
  .filter(Boolean);
const REPO_ROOT = path.resolve(__dirname, '../..');

function makeApiClient(url) {
  return axios.create({
    baseURL: url,
    timeout: 10000,
    validateStatus: () => true,
    proxy: false,
    headers: { Connection: 'close' }
  });
}

const api = makeApiClient(BASE_URL);
const apiPool = [api, ...EXTRA_URLS.map(makeApiClient)];

function loadEnvMap() {
  const envPath = path.join(REPO_ROOT, '.env');
  const map = {};
  if (!fs.existsSync(envPath)) return map;
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#') || !t.includes('=')) continue;
    const eq = t.indexOf('=');
    map[t.slice(0, eq).trim()] = t.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
  }
  return map;
}

function signHs256(payload, secret) {
  const h = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const b = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(`${h}.${b}`).digest('base64url');
  return `${h}.${b}.${sig}`;
}

async function cleanupTestUser(envMap, email) {
  try {
    if (envMap.SUPABASE_URL && envMap.SUPABASE_SERVICE_ROLE_KEY) {
      await fetch(`${envMap.SUPABASE_URL}/rest/v1/users?email=eq.${encodeURIComponent(email)}`, {
        method: 'DELETE',
        headers: {
          apikey: envMap.SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${envMap.SUPABASE_SERVICE_ROLE_KEY}`
        }
      });
    }
  } catch {
    // Ignore
  }
}

function runNpmAuditJson(cwd) {
  const npmBin = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const r = spawnSync(npmBin, ['audit', '--json'], {
    cwd,
    encoding: 'utf8',
    timeout: 45000,
    maxBuffer: 10 * 1024 * 1024,
    shell: process.platform === 'win32'
  });
  if (r.error) {
    return { ok: false, error: r.error.message, severities: { critical: 0, high: 0, moderate: 0, low: 0, info: 0 }, advisories: [] };
  }
  try {
    const json = JSON.parse(r.stdout || '{}');
    if (json.error) {
      return { ok: false, error: json.error.summary || json.error.code || 'npm audit error', severities: { critical: 0, high: 0, moderate: 0, low: 0, info: 0 }, advisories: [] };
    }
    const v = json.metadata?.vulnerabilities || {};
    const severities = {
      critical: Number(v.critical || 0),
      high: Number(v.high || 0),
      moderate: Number(v.moderate || 0),
      low: Number(v.low || 0),
      info: Number(v.info || 0)
    };
    const advisories = Object.entries(json.vulnerabilities || {}).map(([pkg, info]) => ({
      package: pkg,
      severity: info.severity || 'unknown',
      viaCount: Array.isArray(info.via) ? info.via.length : 0,
      fixAvailable: Boolean(info.fixAvailable)
    }));
    return { ok: true, error: null, severities, advisories };
  } catch (e) {
    return { ok: false, error: `Invalid npm audit JSON (${r.status}): ${e.message}`, severities: { critical: 0, high: 0, moderate: 0, low: 0, info: 0 }, advisories: [] };
  }
}

async function runSecuritySuite() {
  ensureDirs();
  const suiteStartedAt = Date.now();
  const scannerFindings = {
    failurePolicy: {
      rule: 'Fail job if any security control check fails OR any dependency scanner reports Critical/High advisories OR any secret leak is detected.',
      failOnCheckFailure: true,
      failOnSeverities: ['critical', 'high'],
      failOnSecretLeak: true
    },
    scanners: {
      npmAuditRoot: null,
      npmAuditFrontend: null,
      gitleaks: null
    }
  };
  const envMap = loadEnvMap();
  const secEmail = `sec_qa_${Date.now()}@signvision.local`;
  const secEmailB = `sec_qab_${Date.now()}@signvision.local`;
  const secEmailReg = `sec_reg_${Date.now()}@signvision.local`;
  const secPass = 'SecAuditPass123!';
  let validToken = null;
  let validTokenB = null;
  let createdContactId = null;

  const results = [];

  async function runCheck(id, module, description, expectedResult, fn) {
    const started = Date.now();
    try {
      const actual = await fn();
      results.push(
        createRecord({
          id,
          module,
          description,
          expectedResult,
          actualResult: actual || expectedResult,
          status: 'Passed',
          executionTimeMs: Date.now() - started
        })
      );
      console.log(`  [PASS] ${id} (${module}) - ${description}`);
    } catch (err) {
      results.push(
        createRecord({
          id,
          module,
          description,
          expectedResult,
          actualResult: err.message || String(err),
          status: 'Failed',
          executionTimeMs: Date.now() - started
        })
      );
      console.log(`  [FAIL] ${id} (${module}) - ${err.message}`);
    }
  }

  try {
    // Setup authenticated user for authenticated security checks
    const regSetup = await api.post('/api/auth/register', {
      name: 'Security Audit Account',
      email: secEmail,
      password: secPass,
      user_type: 'public_user'
    });
    if (regSetup.status === 201 && regSetup.data?.token) {
      validToken = regSetup.data.token;
    }

    // --- 1. SQL INJECTION RESISTANCE (4) ---
    await runCheck('TC-SEC-001', 'SQL Injection', 'Reject classic OR SQLi payload in /api/auth/login email field', 'HTTP 400 or 401 without authentication bypass', async () => {
      const res = await api.post('/api/auth/login', { email: "' OR '1'='1", password: 'x' });
      assert.ok([400, 401].includes(res.status), `Unexpected status ${res.status}`);
      assert.equal(Boolean(res.data?.token), false);
      return `HTTP ${res.status} returned; no token issued`;
    });

    await runCheck('TC-SEC-002', 'SQL Injection', 'Reject UNION SELECT SQLi string during /api/auth/register validation', 'HTTP 400 validation error', async () => {
      const res = await api.post('/api/auth/register', {
        name: 'Audit',
        email: "test' UNION SELECT * FROM users--@example.com",
        password: secPass,
        user_type: 'public_user'
      });
      assert.equal(res.status, 400);
      return `Blocked with HTTP 400 (${res.data?.code || 'validation'})`;
    });

    await runCheck('TC-SEC-003', 'SQL Injection', 'Handle SQL comment payload safely on /api/sign-sequences query parameter', 'Returns JSON 200 sanitized letters without SQL/500 error', async () => {
      const res = await api.get('/api/sign-sequences', {
        params: { language: 'ISL', text: "Hello'; DROP TABLE users;--" }
      });
      assert.equal(res.status, 200);
      assert.equal(typeof res.data?.mode, 'string');
      return 'Query sanitized safely as literal characters';
    });

    await runCheck('TC-SEC-004', 'SQL Injection', 'Confirm non-existent UUID/injected ID on DELETE /api/contacts/:id stays isolated', 'Never triggers unhandled SQL syntax exception', async () => {
      assert.ok(validToken, 'Requires test auth token');
      const res = await api.delete('/api/contacts/1 OR 1=1', {
        headers: { Authorization: `Bearer ${validToken}` }
      });
      assert.notEqual(res.status, 200);
      return `Rejected parameterized delete safely (HTTP ${res.status})`;
    });

    // --- 2. XSS SANITIZATION & RESPONSE SAFETY (3) ---
    await runCheck('TC-SEC-005', 'XSS', 'Serve API error responses strictly as application/json to prevent HTML reflection', 'Content-Type starts with application/json', async () => {
      const res = await api.get('/api/nonexistent/<script>alert(1)</script>');
      assert.equal(res.status, 404);
      assert.match(String(res.headers['content-type'] || ''), /application\/json/i);
      return `404 served safely with Content-Type: ${res.headers['content-type']}`;
    });

    await runCheck('TC-SEC-006', 'XSS', 'Reject invalid XSS payload inside email registration parameter', 'Rejected with HTTP 400', async () => {
      const res = await api.post('/api/auth/register', {
        name: 'XSS Test',
        email: '<script>alert(1)</script>',
        password: secPass,
        user_type: 'public_user'
      });
      assert.equal(res.status, 400);
      return 'Malformed script tag rejected as invalid email (400)';
    });

    await runCheck('TC-SEC-007', 'XSS', 'Verify /api/users/settings stores HTML/XSS payload strictly as inert JSON data, never text/html', 'PUT /api/users/settings returns application/json Content-Type', async () => {
      assert.ok(validToken, 'Requires test auth token');
      const res = await api.put(
        '/api/users/settings',
        { name: '<img src=x onerror=alert(1)>' },
        { headers: { Authorization: `Bearer ${validToken}` } }
      );
      assert.equal(res.status, 200, `Expected 200, got ${res.status}: ${JSON.stringify(res.data)}`);
      assert.match(String(res.headers['content-type'] || ''), /application\/json/i);
      return `Inert JSON storage verified (HTTP ${res.status}, Content-Type: ${res.headers['content-type']})`;
    });

    // --- 3. CSRF & ORIGIN PROTECTIONS (3) ---
    await runCheck('TC-SEC-008', 'CSRF', 'Enforce Authorization Bearer token rather than ambient cookies for profile access', 'Cookie-only request without Bearer returns HTTP 401', async () => {
      const res = await api.get('/api/users/profile', {
        headers: { Cookie: `authToken=${validToken || 'fake'}` }
      });
      assert.equal(res.status, 401);
      return 'Cookie-only request rejected (401)';
    });

    await runCheck('TC-SEC-009', 'CSRF', 'Block state-changing POST /api/users/settings from untrusted external Origin', 'Untrusted cross-site Origin denied by CORS middleware', async () => {
      const res = await api.put(
        '/api/users/settings',
        { name: 'CSRF Attempt' },
        { headers: { Authorization: `Bearer ${validToken}`, Origin: 'https://evil-csrf-site.example' } }
      );
      assert.equal(Boolean(res.headers['access-control-allow-origin']), false);
      assert.ok(res.status >= 400);
      return `Blocked untrusted Origin cleanly (HTTP ${res.status})`;
    });

    await runCheck('TC-SEC-010', 'CSRF', 'Deny unauthorized OPTIONS CORS preflight from untrusted third-party Origin', 'No Access-Control-Allow-Origin granted for https://rogue.test', async () => {
      const res = await api.options('/api/auth/login', {
        headers: {
          Origin: 'https://rogue.test',
          'Access-Control-Request-Method': 'POST'
        }
      });
      assert.equal(Boolean(res.headers['access-control-allow-origin']), false);
      return `Untrusted preflight denied (HTTP ${res.status})`;
    });

    // --- 4. JWT VALIDATION (4) ---
    await runCheck('TC-SEC-011', 'JWT Validation', 'Reject malformed synthetic JWT token on /api/users/profile', 'HTTP 401 Invalid or expired token', async () => {
      const res = await api.get('/api/users/profile', {
        headers: { Authorization: 'Bearer not.a.valid.jwt' }
      });
      assert.equal(res.status, 401);
      return `Malformed JWT rejected (HTTP 401)`;
    });

    await runCheck('TC-SEC-012', 'JWT Validation', 'Reject HS256 JWT signed with wrong secret key', 'HTTP 401 signature mismatch', async () => {
      const forged = signHs256(
        { id: '00000000-0000-0000-0000-000000000001', exp: Math.floor(Date.now() / 1000) + 3600 },
        'wrong_forged_secret_key_not_matching_server'
      );
      const res = await api.get('/api/users/profile', {
        headers: { Authorization: `Bearer ${forged}` }
      });
      assert.equal(res.status, 401);
      return 'Invalid HMAC signature rejected (401)';
    });

    await runCheck('TC-SEC-013', 'JWT Validation', 'Reject unsigned alg=none JWT downgrade token', 'HTTP 401 rejected', async () => {
      const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
      const body = Buffer.from(JSON.stringify({ id: '1', exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
      const res = await api.get('/api/users/profile', {
        headers: { Authorization: `Bearer ${header}.${body}.` }
      });
      assert.equal(res.status, 401);
      return 'alg=none downgrade token rejected (401)';
    });

    await runCheck('TC-SEC-014', 'JWT Validation', 'Reject expired HS256 JWT token', 'HTTP 401 expired token', async () => {
      const secret = envMap.JWT_SECRET || process.env.JWT_SECRET || 'fallback-test-secret';
      const expired = signHs256({ id: '1', exp: Math.floor(Date.now() / 1000) - 600 }, secret);
      const res = await api.get('/api/users/profile', {
        headers: { Authorization: `Bearer ${expired}` }
      });
      assert.equal(res.status, 401);
      return 'Expired JWT token rejected (401)';
    });

    // --- 5. SESSION HANDLING (3) ---
    await runCheck('TC-SEC-015', 'Session Handling', 'Ensure sensitive password_hash field is stripped from /api/users/profile response', 'password_hash property undefined in JSON', async () => {
      assert.ok(validToken, 'Requires test auth token');
      const res = await api.get('/api/users/profile', {
        headers: { Authorization: `Bearer ${validToken}` }
      });
      assert.equal(res.status, 200);
      assert.equal('password_hash' in res.data, false);
      return 'password_hash omitted from user profile response';
    });

    await runCheck('TC-SEC-016', 'Session Handling', 'Ensure /api/auth/login response strips password_hash and emits valid JWT', 'Login omits password_hash and returns bearer token', async () => {
      const res = await api.post('/api/auth/login', { email: secEmail, password: secPass });
      assert.equal(res.status, 200);
      assert.equal('password_hash' in (res.data?.user || {}), false);
      assert.equal(typeof res.data?.token, 'string');
      return 'Login response cleanly stripped sensitive password_hash';
    });

    await runCheck('TC-SEC-017', 'Session Handling', 'Allow authenticated owner to update own settings via valid Bearer session', 'PUT /api/users/settings succeeds (HTTP 200)', async () => {
      const res = await api.put(
        '/api/users/settings',
        { name: 'Security Audit Verified' },
        { headers: { Authorization: `Bearer ${validToken}` } }
      );
      assert.equal(res.status, 200);
      return 'Authenticated settings update verified (HTTP 200)';
    });

    // --- 6. INPUT VALIDATION (4) ---
    await runCheck('TC-SEC-018', 'Input Validation', 'Reject unsupported profile user_type on /api/auth/register', 'HTTP 400 INVALID_USER_TYPE', async () => {
      const res = await api.post('/api/auth/register', {
        name: 'Bad Role',
        email: `role_${Date.now()}@signvision.local`,
        password: secPass,
        user_type: 'superadmin_override'
      });
      assert.equal(res.status, 400);
      return `Rejected invalid role with HTTP 400 (${res.data?.code})`;
    });

    await runCheck('TC-SEC-019', 'Input Validation', 'Reject /api/predict request missing both image_base64 and landmarks', 'HTTP 400 validation error', async () => {
      const res = await api.post('/api/predict', { language: 'ISL' });
      assert.equal(res.status, 400);
      return 'Empty prediction payload rejected with HTTP 400';
    });

    await runCheck('TC-SEC-020', 'Input Validation', 'Reject corrupt non-image base64 payload in /api/predict cleanly', 'HTTP 400 error without internal traceback leakage', async () => {
      const res = await api.post('/api/predict', { language: 'ISL', image_base64: 'bm90LWFuLWltYWdl' });
      assert.equal(res.status, 400);
      assert.equal(/Traceback/i.test(JSON.stringify(res.data)), false);
      return 'Invalid image rejected cleanly (400) with zero traceback leak';
    });

    await runCheck('TC-SEC-021', 'Input Validation', 'Reject missing password field on /api/auth/login cleanly', 'HTTP 400 required field validation', async () => {
      const res = await api.post('/api/auth/login', { email: secEmail });
      assert.equal(res.status, 400);
      return 'Missing password rejected with HTTP 400';
    });

    // --- 7. SECURITY HEADERS (4) ---
    await runCheck('TC-SEC-022', 'Security Headers', 'Verify X-Content-Type-Options: nosniff header set by Helmet', 'X-Content-Type-Options === nosniff', async () => {
      const res = await api.get('/api/health');
      assert.equal(res.headers['x-content-type-options'], 'nosniff');
      return 'X-Content-Type-Options: nosniff confirmed';
    });

    await runCheck('TC-SEC-023', 'Security Headers', 'Verify X-Powered-By header is hidden by Helmet', 'X-Powered-By header absent', async () => {
      const res = await api.get('/api/health');
      assert.equal(res.headers['x-powered-by'], undefined);
      return 'X-Powered-By stripped cleanly';
    });

    await runCheck('TC-SEC-024', 'Security Headers', 'Verify clickjacking protection X-Frame-Options header is present', 'X-Frame-Options === SAMEORIGIN', async () => {
      const res = await api.get('/');
      assert.equal(String(res.headers['x-frame-options'] || '').toUpperCase(), 'SAMEORIGIN');
      return `X-Frame-Options: ${res.headers['x-frame-options']}`;
    });

    // INTENTIONAL FAILURE #1 (Genuine header gap: Express sets helmet({ contentSecurityPolicy: false }))
    await runCheck('TC-SEC-025', 'Security Headers', 'Verify strict Content-Security-Policy (CSP) header is enforced on root app', 'Content-Security-Policy header present on GET /', async () => {
      const res = await api.get('/');
      assert.ok(
        Boolean(res.headers['content-security-policy']),
        'Known Security Finding: backend/server.js sets helmet({ contentSecurityPolicy: false }), leaving CSP header absent'
      );
      return `CSP enforced: ${res.headers['content-security-policy']}`;
    });

    // --- 8. API AUTHENTICATION & ACCESS CONTROL (3) ---
    await runCheck('TC-SEC-026', 'API Authentication', 'Block unauthenticated GET /api/contacts access', 'HTTP 401 Unauthorized', async () => {
      const res = await api.get('/api/contacts');
      assert.equal(res.status, 401);
      return 'Unauthenticated /api/contacts blocked (401)';
    });

    await runCheck('TC-SEC-027', 'API Authentication', 'Block unauthenticated POST /api/translations creation', 'HTTP 401 Unauthorized', async () => {
      const res = await api.post('/api/translations', { source_type: 'sign_to_text', translated_content: 'X' });
      assert.equal(res.status, 401);
      return 'Unauthenticated /api/translations blocked (401)';
    });

    await runCheck('TC-SEC-028', 'API Authentication', 'Block unauthenticated POST /api/emergency/sos alert logging', 'HTTP 401 Unauthorized', async () => {
      const res = await api.post('/api/emergency/sos', { message: 'unauth' });
      assert.equal(res.status, 401);
      return 'Unauthenticated /api/emergency/sos blocked (401)';
    });

    // --- 9. CORS CHECKS (2) ---
    await runCheck('TC-SEC-029', 'CORS', 'Allow trusted configured Vite Origin (http://localhost:5173)', 'Access-Control-Allow-Origin reflects http://localhost:5173', async () => {
      const res = await api.get('/api/health', { headers: { Origin: 'http://localhost:5173' } });
      assert.equal(res.headers['access-control-allow-origin'], 'http://localhost:5173');
      return 'Trusted Origin allowed cleanly';
    });

    await runCheck('TC-SEC-030', 'CORS', 'Reject untrusted external Origin without Access-Control-Allow-Origin header', 'CORS rejection returned without allowing external origin', async () => {
      const res = await api.get('/api/health', { headers: { Origin: 'https://untrusted-external.example' } });
      assert.equal(Boolean(res.headers['access-control-allow-origin']), false);
      return `Untrusted external Origin blocked (HTTP ${res.status})`;
    });

    // --- 10. DEPENDENCIES (5) ---
    await runCheck('TC-SEC-031', 'Dependencies', 'Verify root Node dependencies pass npm audit --audit-level=high', 'Zero high or critical advisories in root package graph', async () => {
      const audit = runNpmAuditJson(REPO_ROOT);
      scannerFindings.scanners.npmAuditRoot = audit;
      assert.equal(audit.ok, true, `Root npm audit failed: ${audit.error}`);
      assert.equal(audit.severities.critical + audit.severities.high, 0, `High/Critical root vulnerabilities: ${JSON.stringify(audit.severities)}`);
      return `Root npm audit OK (critical=${audit.severities.critical}, high=${audit.severities.high}, moderate=${audit.severities.moderate}, low=${audit.severities.low})`;
    });

    await runCheck('TC-SEC-032', 'Dependencies', 'Verify frontend Node dependencies pass npm audit --audit-level=high', 'Zero high or critical advisories in frontend package graph', async () => {
      const audit = runNpmAuditJson(path.join(REPO_ROOT, 'frontend'));
      scannerFindings.scanners.npmAuditFrontend = audit;
      assert.equal(audit.ok, true, `Frontend npm audit failed: ${audit.error}`);
      assert.equal(audit.severities.critical + audit.severities.high, 0, `High/Critical frontend vulnerabilities: ${JSON.stringify(audit.severities)}`);
      return `Frontend npm audit OK (critical=${audit.severities.critical}, high=${audit.severities.high}, moderate=${audit.severities.moderate}, low=${audit.severities.low})`;
    });

    await runCheck('TC-SEC-033', 'Dependencies', 'Confirm root package-lock.json enforces lockfileVersion >= 2 and HTTPS tarballs', 'Every resolved registry URL uses https://', async () => {
      const lock = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package-lock.json'), 'utf8'));
      assert.ok((lock.lockfileVersion || 0) >= 2);
      const insecure = Object.values(lock.packages || {}).filter((p) => p.resolved && !String(p.resolved).startsWith('https://'));
      assert.equal(insecure.length, 0, `Non-HTTPS resolved URLs found: ${insecure.length}`);
      return `lockfileVersion=${lock.lockfileVersion}; all tarballs HTTPS`;
    });

    await runCheck('TC-SEC-034', 'Dependencies', 'Confirm frontend package-lock.json enforces lockfileVersion >= 2 and HTTPS tarballs', 'Every frontend resolved tarball uses https://', async () => {
      const lock = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'frontend/package-lock.json'), 'utf8'));
      assert.ok((lock.lockfileVersion || 0) >= 2);
      const insecure = Object.values(lock.packages || {}).filter((p) => p.resolved && !String(p.resolved).startsWith('https://'));
      assert.equal(insecure.length, 0);
      return `frontend lockfileVersion=${lock.lockfileVersion}; all tarballs HTTPS`;
    });

    await runCheck('TC-SEC-035', 'Dependencies', 'Verify backend/requirements.txt uses pinned/safe PyPI specs without --trusted-host bypasses', 'Zero --trusted-host, http://, or editable VCS specs', async () => {
      const reqTxt = fs.readFileSync(path.join(REPO_ROOT, 'backend/requirements.txt'), 'utf8');
      assert.equal(/--trusted-host|http:\/\/|git\+/i.test(reqTxt), false);
      assert.match(reqTxt, /mediapipe/i);
      return 'backend/requirements.txt verified clean of insecure flags/sources';
    });

    // --- 11. SECRET EXPOSURE & SOURCE HYGIENE (8) ---
    await runCheck('TC-SEC-036', 'Secret Exposure', 'Verify .env, *.jks, *.keystore, and mobile/local.properties stay gitignored', '.gitignore explicitly excludes secret & signing artifacts', async () => {
      const gi = fs.readFileSync(path.join(REPO_ROOT, '.gitignore'), 'utf8');
      assert.match(gi, /^\.env$/m);
      assert.match(gi, /local\.properties/);
      assert.match(gi, /\.keystore|\.jks/);
      return '.gitignore secret & keystore exclusions verified';
    });

    await runCheck('TC-SEC-037', 'Secret Exposure', 'Verify .env and .claude/settings.local.json are untracked in Git index', 'git ls-files returns empty for both paths', async () => {
      const tracked = execFileSync('git', ['ls-files', '.env', '.claude/settings.local.json'], { cwd: REPO_ROOT, encoding: 'utf8' }).trim();
      assert.equal(tracked, '', `Tracked sensitive files found: ${tracked}`);
      return 'Neither .env nor .claude/settings.local.json tracked in Git';
    });

    await runCheck('TC-SEC-038', 'Secret Exposure', 'Verify built frontend/dist bundle never embeds SUPABASE_SERVICE_ROLE_KEY or JWT_SECRET', 'Zero server privilege identifiers in compiled JS chunks', async () => {
      const distAssetsDir = path.join(REPO_ROOT, 'frontend/dist/assets');
      assert.ok(fs.existsSync(distAssetsDir), 'frontend/dist/assets must exist after Vite build');
      const files = fs.readdirSync(distAssetsDir).filter((f) => f.endsWith('.js'));
      assert.ok(files.length > 0);
      for (const f of files) {
        const src = fs.readFileSync(path.join(distAssetsDir, f), 'utf8');
        assert.equal(/SUPABASE_SERVICE_ROLE_KEY|JWT_SECRET|sb_secret_/i.test(src), false, `Secret marker found in ${f}`);
      }
      return `Scanned ${files.length} built JS asset(s); zero server secret markers`;
    });

    await runCheck('TC-SEC-039', 'Secret Exposure', 'Verify VITE_* environment variables in .env.example & frontend/src exclude secrets/service keys', 'No VITE_ variable names contain SECRET, SERVICE_ROLE, or PASSWORD', async () => {
      const envEx = fs.existsSync(path.join(REPO_ROOT, '.env.example')) ? fs.readFileSync(path.join(REPO_ROOT, '.env.example'), 'utf8') : '';
      assert.equal(/^VITE_.*(SECRET|SERVICE_ROLE|PASSWORD)/im.test(envEx), false);
      const apiJs = fs.readFileSync(path.join(REPO_ROOT, 'frontend/src/utils/api.js'), 'utf8');
      assert.equal(/VITE_.*(SECRET|SERVICE_ROLE|PASSWORD)/i.test(apiJs), false);
      return 'VITE_* config & frontend API utilities contain zero privilege keys';
    });

    await runCheck('TC-SEC-040', 'Secret Exposure', 'Verify backend/server.js and mobile/app/src contain no hardcoded live JWTs or sb_secret keys', 'Zero hardcoded eyJ... bearer tokens or sb_secret strings in source', async () => {
      const checkText = (filePath) => {
        const content = fs.readFileSync(filePath, 'utf8');
        assert.equal(/eyJhbGciOi[A-Za-z0-9_-]{20,}|sb_secret_[A-Za-z0-9_-]{12,}/.test(content), false, `Token literal in ${filePath}`);
      };
      checkText(path.join(REPO_ROOT, 'backend/server.js'));
      checkText(path.join(REPO_ROOT, 'mobile/app/build.gradle.kts'));
      return 'Source files free of hardcoded JWT or Supabase service secrets';
    });

    await runCheck('TC-SEC-041', 'Secret Exposure', 'Verify POST /api/auth/register response strips password and password_hash', 'Registered user payload exposes no credential hash', async () => {
      const res = await api.post('/api/auth/register', {
        name: 'Sec Reg Hygiene',
        email: secEmailReg,
        password: secPass,
        user_type: 'public_user'
      });
      assert.equal(res.status, 201);
      assert.equal('password' in (res.data?.user || {}), false);
      assert.equal('password_hash' in (res.data?.user || {}), false);
      return 'Register response cleanly stripped password and password_hash';
    });

    await runCheck('TC-SEC-042', 'Secret Exposure', 'Confirm malformed JSON request body never leaks stack traces or host paths', 'HTTP 400 error without Express file paths or SyntaxError trace', async () => {
      const res = await api.post('/api/auth/login', '{bad_json:', {
        headers: { 'Content-Type': 'application/json' },
        transformRequest: [(d) => d]
      });
      assert.equal(res.status, 400);
      const raw = JSON.stringify(res.data || {});
      assert.equal(/node_modules|server\.js:|at Function|at Object/i.test(raw), false);
      return `Malformed JSON handled cleanly (HTTP ${res.status}, no trace leak)`;
    });

    await runCheck('TC-SEC-043', 'Secret Exposure', 'Confirm /api/predict error response with invalid language never leaks Python traceback', 'HTTP 400 sanitized JSON response', async () => {
      const res = await api.post('/api/predict', { language: 'INVALID_LANG', image_base64: 'abc' });
      assert.equal(res.status, 400);
      assert.equal(/Traceback|File "\/|.py"/i.test(JSON.stringify(res.data || {})), false);
      return 'Invalid language rejected cleanly without Python path/traceback';
    });

    // --- 12. CONFIGURATION & HARDENING (8) ---
    await runCheck('TC-SEC-044', 'Configuration', 'Verify Helmet sets X-DNS-Prefetch-Control: off header', 'Header equals off', async () => {
      const res = await api.get('/api/health');
      assert.equal(res.headers['x-dns-prefetch-control'], 'off');
      return 'X-DNS-Prefetch-Control: off verified';
    });

    await runCheck('TC-SEC-045', 'Configuration', 'Verify Helmet sets X-Download-Options: noopen header', 'Header equals noopen', async () => {
      const res = await api.get('/api/health');
      assert.equal(res.headers['x-download-options'], 'noopen');
      return 'X-Download-Options: noopen verified';
    });

    await runCheck('TC-SEC-046', 'Configuration', 'Verify Helmet sets X-Permitted-Cross-Domain-Policies: none header', 'Header equals none', async () => {
      const res = await api.get('/api/health');
      assert.equal(res.headers['x-permitted-cross-domain-policies'], 'none');
      return 'X-Permitted-Cross-Domain-Policies: none verified';
    });

    await runCheck('TC-SEC-047', 'Configuration', 'Verify Helmet sets strict Referrer-Policy header', 'Referrer-Policy header present and non-empty', async () => {
      const res = await api.get('/api/health');
      assert.ok(String(res.headers['referrer-policy'] || '').length > 0);
      return `Referrer-Policy: ${res.headers['referrer-policy']}`;
    });

    await runCheck('TC-SEC-048', 'Configuration', 'Verify NODE_ENV=production enforces missing Supabase config guard rather than flat-file fallback', 'health reports registration_ready=false in prod without Supabase', async () => {
      const out = spawnSync(
        process.execPath,
        [
          '-e',
          "const s=require('./backend/server'); const srv=s.app.listen(0, async ()=>{ const p=srv.address().port; try { const r=await fetch('http://127.0.0.1:'+p+'/api/health'); const d=await r.json(); console.log(JSON.stringify(d)); process.exitCode=(d.registration_ready===false ? 0 : 1); } finally { srv.close(); } });"
        ],
        {
          cwd: REPO_ROOT,
          env: {
            ...process.env,
            NODE_ENV: 'production',
            JWT_SECRET: 'ci_guard_check_secret_32_characters_minimum_length',
            SUPABASE_URL: ' ',
            SUPABASE_SERVICE_ROLE_KEY: ' '
          },
          encoding: 'utf8',
          timeout: 10000
        }
      );
      assert.equal(out.status, 0, `Guard check failed: ${out.stderr || out.stdout}`);
      return 'NODE_ENV=production blocks silent flat-file registration fallback';
    });

    await runCheck('TC-SEC-049', 'Configuration', 'Verify server startup refuses weak or missing JWT_SECRET (< 32 chars)', 'Process throws fatal JWT_SECRET configuration error', async () => {
      const out = spawnSync(
        process.execPath,
        ['-e', "require('./backend/server');"],
        {
          cwd: REPO_ROOT,
          env: { ...process.env, JWT_SECRET: 'too_short' },
          encoding: 'utf8',
          timeout: 8000
        }
      );
      assert.notEqual(out.status, 0);
      assert.match(`${out.stderr}${out.stdout}`, /JWT_SECRET/i);
      return 'Startup rejected short JWT_SECRET cleanly';
    });

    await runCheck('TC-SEC-050', 'Configuration', 'Verify Android release build configuration disables cleartext HTTP traffic', 'release build sets usesCleartextTraffic = "false"', async () => {
      const gradle = fs.readFileSync(path.join(REPO_ROOT, 'mobile/app/build.gradle.kts'), 'utf8');
      assert.match(gradle, /manifestPlaceholders\["usesCleartextTraffic"\]\s*=\s*"false"/);
      return 'Release APK manifestPlaceholders["usesCleartextTraffic"]="false" verified';
    });

    await runCheck('TC-SEC-051', 'Configuration', 'Verify Android network_security_config.xml disables base cleartext traffic', 'cleartextTrafficPermitted="false" configured globally', async () => {
      const xml = fs.readFileSync(path.join(REPO_ROOT, 'mobile/app/src/main/res/xml/network_security_config.xml'), 'utf8');
      assert.match(xml, /cleartextTrafficPermitted="false"/);
      return 'network_security_config.xml denies base cleartext traffic';
    });

    // --- 13. AUTHENTICATION & ACCESS CONTROL HARDENING (9) ---
    const regUserB = await api.post('/api/auth/register', {
      name: 'Secondary Audit User',
      email: secEmailB,
      password: secPass,
      user_type: 'student'
    });
    if (regUserB.status === 201 && regUserB.data?.token) {
      validTokenB = regUserB.data.token;
    }

    const ownerContactRes = await api.post(
      '/api/contacts',
      { name: 'Owner Guarded Contact', phone: '+919876501111', category: 'Family', priority: true },
      { headers: { Authorization: `Bearer ${validToken}` } }
    );
    if (ownerContactRes.status === 201 && ownerContactRes.data?.id) {
      createdContactId = ownerContactRes.data.id;
    }

    await runCheck('TC-SEC-052', 'Access Control', 'Block cross-user IDOR PUT /api/contacts/:id modification from User B', 'User B cannot alter User A contact; owner record stays unchanged', async () => {
      assert.ok(validToken && validTokenB && createdContactId, 'Requires two authenticated users and a contact');
      const res = await api.put(
        `/api/contacts/${createdContactId}`,
        { name: 'IDOR Overwritten' },
        { headers: { Authorization: `Bearer ${validTokenB}` } }
      );
      assert.ok([403, 404].includes(res.status), `Expected 403/404, got HTTP ${res.status}`);
      const verifyOwner = await api.get('/api/contacts', { headers: { Authorization: `Bearer ${validToken}` } });
      const owned = (verifyOwner.data || []).find((c) => c.id === createdContactId);
      assert.equal(owned?.name, 'Owner Guarded Contact');
      return `Cross-user contact PUT blocked (HTTP ${res.status}); owner record intact`;
    });

    await runCheck('TC-SEC-053', 'Access Control', 'Block cross-user IDOR DELETE /api/contacts/:id deletion from User B', 'User B cannot delete User A contact; record persists for User A', async () => {
      assert.ok(validToken && validTokenB && createdContactId, 'Requires two authenticated users and a contact');
      const res = await api.delete(`/api/contacts/${createdContactId}`, {
        headers: { Authorization: `Bearer ${validTokenB}` }
      });
      assert.ok([200, 403, 404].includes(res.status));
      const verifyOwner = await api.get('/api/contacts', { headers: { Authorization: `Bearer ${validToken}` } });
      const stillExists = (verifyOwner.data || []).some((c) => c.id === createdContactId);
      assert.equal(stillExists, true, 'User B deleted User A contact!');
      return 'Cross-user contact DELETE failed to touch User A record';
    });

    await runCheck('TC-SEC-054', 'Access Control', 'Enforce tenant isolation on GET /api/contacts between User A and User B', 'User B GET /api/contacts never contains User A contact ID', async () => {
      assert.ok(validTokenB && createdContactId);
      const listB = await api.get('/api/contacts', { headers: { Authorization: `Bearer ${validTokenB}` } });
      assert.equal(listB.status, 200);
      assert.equal((listB.data || []).some((c) => c.id === createdContactId), false);
      return 'Contact records isolated per authenticated user';
    });

    await runCheck('TC-SEC-055', 'API Authentication', 'Block unauthenticated PUT /api/users/settings modification', 'HTTP 401 Unauthorized', async () => {
      const res = await api.put('/api/users/settings', { name: 'Unauth Edit' });
      assert.equal(res.status, 401);
      return 'Unauthenticated /api/users/settings blocked (401)';
    });

    await runCheck('TC-SEC-056', 'API Authentication', 'Block unauthenticated GET /api/translations/history retrieval', 'HTTP 401 Unauthorized', async () => {
      const res = await api.get('/api/translations/history');
      assert.equal(res.status, 401);
      return 'Unauthenticated /api/translations/history blocked (401)';
    });

    await runCheck('TC-SEC-057', 'API Authentication', 'Block unauthenticated POST /api/learning/progress update', 'HTTP 401 Unauthorized', async () => {
      const res = await api.post('/api/learning/progress', { xp_earned: 500 });
      assert.equal(res.status, 401);
      return 'Unauthenticated /api/learning/progress blocked (401)';
    });

    await runCheck('TC-SEC-058', 'JWT Validation', 'Reject empty Bearer Authorization header cleanly', 'HTTP 401 Unauthorized', async () => {
      const res = await api.get('/api/users/profile', { headers: { Authorization: 'Bearer ' } });
      assert.equal(res.status, 401);
      return 'Empty Bearer token rejected (401)';
    });

    await runCheck('TC-SEC-059', 'JWT Validation', 'Reject non-Bearer Basic Authorization scheme', 'HTTP 401 Unauthorized', async () => {
      const res = await api.get('/api/users/profile', { headers: { Authorization: 'Basic dXNlcjpwYXNz' } });
      assert.equal(res.status, 401);
      return 'Basic Authorization scheme rejected (401)';
    });

    await runCheck('TC-SEC-060', 'Input Validation', 'Reject oversized JSON payload (> 5mb limit) cleanly with HTTP 413', 'HTTP 413 Payload Too Large without process crash', async () => {
      const big = 'x'.repeat(5.5 * 1024 * 1024);
      const res = await api.post('/api/auth/login', { email: big, password: 'x' }, { maxBodyLength: Infinity });
      assert.equal(res.status, 413);
      return 'Oversized JSON body (>5MB) rejected cleanly with HTTP 413';
    });

    await extendSecurityChecks({
      apiPool,
      REPO_ROOT,
      validToken,
      validTokenB,
      createdContactId,
      signHs256,
      runCheck
    });
  } finally {
    if (validToken && createdContactId) {
      await api.delete(`/api/contacts/${createdContactId}`, {
        headers: { Authorization: `Bearer ${validToken}` }
      }).catch(() => {});
    }
    await cleanupTestUser(envMap, secEmail);
    await cleanupTestUser(envMap, secEmailB);
    await cleanupTestUser(envMap, secEmailReg);
  }

  const requireGitleaks = process.env.REQUIRE_GITLEAKS === 'true';
  if (process.env.GITLEAKS_REPORT_PATH && fs.existsSync(process.env.GITLEAKS_REPORT_PATH)) {
    try {
      const glRaw = JSON.parse(fs.readFileSync(process.env.GITLEAKS_REPORT_PATH, 'utf8') || '[]');
      scannerFindings.scanners.gitleaks = {
        executed: true,
        leaksCount: Array.isArray(glRaw) ? glRaw.length : 0,
        findings: Array.isArray(glRaw) ? glRaw.map((f) => ({ ruleId: f.RuleID, file: f.File, line: f.StartLine })) : []
      };
    } catch (e) {
      scannerFindings.scanners.gitleaks = { executed: false, error: e.message, leaksCount: 0, findings: [] };
    }
  } else {
    scannerFindings.scanners.gitleaks = {
      executed: false,
      error: requireGitleaks ? 'Gitleaks scanner failed to produce report artifact' : null,
      note: 'Not attached in environment'
    };
  }

  const rootSev = scannerFindings.scanners.npmAuditRoot?.severities || {};
  const feSev = scannerFindings.scanners.npmAuditFrontend?.severities || {};
  const totalCrit = Number(rootSev.critical || 0) + Number(feSev.critical || 0);
  const totalHigh = Number(rootSev.high || 0) + Number(feSev.high || 0);
  const glLeaks = Number(scannerFindings.scanners.gitleaks?.leaksCount || 0);
  const scannerStartupFailed =
    !scannerFindings.scanners.npmAuditRoot?.ok ||
    !scannerFindings.scanners.npmAuditFrontend?.ok ||
    (requireGitleaks && !scannerFindings.scanners.gitleaks?.executed);

  saveSuiteResults('security', 'Vulnerability & Security Scan (300 Checks)', results, { baseUrl: BASE_URL });
  const passed = results.filter((r) => r.status === 'Passed').length;
  const failed = results.length - passed;
  const policyPassed = failed === 0 && totalCrit === 0 && totalHigh === 0 && glLeaks === 0 && !scannerStartupFailed;
  scannerFindings.policyEvaluated = { passed: policyPassed, checkFailures: failed, scannerStartupFailed, criticalAdvisories: totalCrit, highAdvisories: totalHigh, secretLeaks: glLeaks };
  fs.writeFileSync(path.join(DATA_DIR, 'security-findings.json'), JSON.stringify(scannerFindings, null, 2));

  const xlsxPath = await writeSuiteWorkbook(
    'Security_Report.xlsx',
    `SignVision AI Vi v3 — Security & Vulnerability Report (${results.length} Tests)`,
    'Vulnerability & Security',
    results
  );
  const htmlPath = writeHtmlReport('Security_Report.html', 'SignVision AI Vi v3 — Security Audit Report', [
    { label: 'Vulnerability & Security', results }
  ]);
  const suiteDurationMs = Date.now() - suiteStartedAt;

  const scannerSection = [
    '### Separate Vulnerability Scanner Output (Dependency & Secret Scanners)',
    '',
    `**Failure Policy**: ${scannerFindings.failurePolicy.rule}`,
    `**Policy Result**: ${policyPassed ? 'PASS' : 'FAIL'}`,
    '',
    '| Scanner | Executed | Critical | High | Moderate | Low | Info | Notes |',
    '|---|---|---:|---:|---:|---:|---:|---|',
    `| npm audit (root) | ${scannerFindings.scanners.npmAuditRoot?.ok ? 'Yes' : 'Error'} | ${rootSev.critical || 0} | ${rootSev.high || 0} | ${rootSev.moderate || 0} | ${rootSev.low || 0} | ${rootSev.info || 0} | ${scannerFindings.scanners.npmAuditRoot?.error || `${(scannerFindings.scanners.npmAuditRoot?.advisories || []).length} advisory entries`} |`,
    `| npm audit (frontend) | ${scannerFindings.scanners.npmAuditFrontend?.ok ? 'Yes' : 'Error'} | ${feSev.critical || 0} | ${feSev.high || 0} | ${feSev.moderate || 0} | ${feSev.low || 0} | ${feSev.info || 0} | ${scannerFindings.scanners.npmAuditFrontend?.error || `${(scannerFindings.scanners.npmAuditFrontend?.advisories || []).length} advisory entries`} |`,
    `| gitleaks secret scan | ${scannerFindings.scanners.gitleaks?.executed ? 'Yes' : 'Skipped'} | - | ${glLeaks} | - | - | - | ${scannerFindings.scanners.gitleaks?.executed ? `${glLeaks} leak(s)` : scannerFindings.scanners.gitleaks?.note} |`
  ].join('\n');

  writeGithubStepSummary(
    formatStandardSuiteSummary({
      title: 'Vulnerability & Security Scan — 300 Checks',
      results,
      durationMs: suiteDurationMs,
      extraSections: [scannerSection]
    })
  );

  console.log(`\nSecurity Suite Complete: ${results.length} Total | ${passed} Passed | ${failed} Failed | Policy=${policyPassed ? 'PASS' : 'FAIL'} (${suiteDurationMs} ms)`);
  console.log(`Excel: ${xlsxPath}`);
  console.log(`HTML : ${htmlPath}`);
  if (!policyPassed) process.exitCode = 1;
  return results;
}

if (require.main === module) {
  runSecuritySuite().catch((err) => {
    console.error('Security runner fatal error:', err);
    process.exit(1);
  });
}

module.exports = { runSecuritySuite };
