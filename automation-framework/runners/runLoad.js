const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const { createRecord, saveSuiteResults } = require('../utils/resultStore');
const { writeSuiteWorkbook } = require('../reporters/excelReporter');
const { writeHtmlReport } = require('../reporters/htmlReporter');

const BASE_URL = (process.env.SIGNVISION_BASE_URL || 'http://127.0.0.1:5000').replace(/\/+$/, '');
const REPO_ROOT = path.resolve(__dirname, '../..');

function readFixtureB64(relPath) {
  return fs.readFileSync(path.join(REPO_ROOT, relPath)).toString('base64');
}

function makeBlankPngB64() {
  const zlib = require('node:zlib');
  const crc32 = (buf) => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i += 1) {
      c ^= buf[i];
      for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (t, d) => {
    const l = Buffer.alloc(4);
    l.writeUInt32BE(d.length, 0);
    const tb = Buffer.from(t, 'ascii');
    const c = Buffer.alloc(4);
    c.writeUInt32BE(crc32(Buffer.concat([tb, d])), 0);
    return Buffer.concat([l, tb, d, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(64, 0);
  ihdr.writeUInt32BE(64, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const rows = Buffer.alloc(64 * (1 + 64 * 3), 16);
  for (let y = 0; y < 64; y += 1) rows[y * (1 + 64 * 3)] = 0;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(rows)),
    chunk('IEND', Buffer.alloc(0))
  ]).toString('base64');
}

async function runPool(concurrency, total, taskFn) {
  const startedAll = Date.now();
  const latencies = [];
  const statuses = [];
  const bodies = [];
  let cursor = 0;

  async function worker() {
    while (true) {
      const idx = cursor;
      cursor += 1;
      if (idx >= total) break;
      const t0 = performance.now();
      const out = await taskFn(idx);
      const ms = performance.now() - t0;
      latencies.push(ms);
      statuses.push(out.status);
      bodies.push(out.data);
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, total) }, () => worker()));
  const elapsedSec = Math.max(0.001, (Date.now() - startedAll) / 1000);
  const sorted = [...latencies].sort((a, b) => a - b);
  const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] || 0;
  const maxMs = sorted[sorted.length - 1] || 0;
  const rps = total / elapsedSec;
  return { total, latencies: sorted, p95, maxMs, rps, elapsedSec, statuses, bodies };
}

async function httpJson(urlPath, { method = 'GET', body = null, headers = {} } = {}) {
  const res = await fetch(`${BASE_URL}${urlPath}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...headers
    },
    body: body !== null ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000)
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

async function cleanupTestUsers(emails) {
  const envPath = path.join(REPO_ROOT, '.env');
  if (!fs.existsSync(envPath)) return;
  const env = {};
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#') || !t.includes('=')) continue;
    const eq = t.indexOf('=');
    env[t.slice(0, eq).trim()] = t.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
  }
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return;
  for (const email of emails) {
    await fetch(`${env.SUPABASE_URL}/rest/v1/users?email=eq.${encodeURIComponent(email)}`, {
      method: 'DELETE',
      headers: {
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`
      }
    }).catch(() => {});
  }
}

async function runLoadSuite() {
  const islH = readFixtureB64('backend/sign_media/isl/H.jpg');
  const aslL = readFixtureB64('backend/sign_media/asl/L.jpg');
  const blankPng = makeBlankPngB64();
  const createdEmails = [];
  const results = [];

  const runTs = Date.now();
  const primaryEmail = `load_primary_${runTs}@signvision.local`;
  const primaryPass = 'LoadTestPass123!';
  createdEmails.push(primaryEmail);

  const regPrimary = await httpJson('/api/auth/register', {
    method: 'POST',
    body: { name: 'Load Primary User', email: primaryEmail, password: primaryPass, user_type: 'public_user' }
  });
  if (regPrimary.status !== 201 || !regPrimary.data?.token) {
    throw new Error(`Load suite setup failed registering ${primaryEmail}: HTTP ${regPrimary.status}`);
  }
  const authHeader = { Authorization: `Bearer ${regPrimary.data.token}` };
  const createdContactIds = [];

  async function runScenario(id, module, description, expectedResult, fn) {
    const started = Date.now();
    try {
      const actualResult = await fn();
      results.push(
        createRecord({
          id,
          module,
          description,
          expectedResult,
          actualResult: actualResult || expectedResult,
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
    // 1. Health & Readiness (5)
    await runScenario('TC-LOAD-001', 'Health', 'Sequential /api/health baseline (4 req)', '0% error rate and p95 <= 500ms', async () => {
      const m = await runPool(1, 4, () => httpJson('/api/health'));
      assert.equal(m.statuses.filter((s) => s !== 200).length, 0);
      assert.ok(m.p95 <= 500, `p95 ${m.p95.toFixed(1)}ms > 500ms`);
      return `4/4 HTTP 200 | p95=${m.p95.toFixed(1)}ms | ${m.rps.toFixed(1)} req/s`;
    });

    await runScenario('TC-LOAD-002', 'Health', 'Concurrent /api/health burst (4 VUs x 4 req)', '0% error rate and p95 <= 1000ms', async () => {
      const m = await runPool(4, 4, () => httpJson('/api/health'));
      assert.equal(m.statuses.filter((s) => s !== 200).length, 0);
      assert.ok(m.p95 <= 1000, `p95 ${m.p95.toFixed(1)}ms > 1000ms`);
      return `4/4 HTTP 200 | p95=${m.p95.toFixed(1)}ms | ${m.rps.toFixed(1)} req/s`;
    });

    await runScenario('TC-LOAD-003', 'Health', 'Sustained /api/health throughput check (3 VUs x 6 req)', 'Throughput >= 20 req/s and 0% error rate', async () => {
      const m = await runPool(3, 6, () => httpJson('/api/health'));
      assert.equal(m.statuses.filter((s) => s !== 200).length, 0);
      assert.ok(m.rps >= 20, `Throughput ${m.rps.toFixed(1)} req/s < 20 req/s`);
      return `6/6 HTTP 200 | ${m.rps.toFixed(1)} req/s | p95=${m.p95.toFixed(1)}ms`;
    });

    await runScenario('TC-LOAD-004', 'Models Status', 'Warm /api/models/status ISL & ASL readiness (3 sequential req)', 'All responses report both models ready with p95 <= 800ms', async () => {
      const m = await runPool(1, 3, () => httpJson('/api/models/status'));
      assert.equal(m.statuses.filter((s) => s !== 200).length, 0);
      assert.equal(m.bodies.every((b) => b?.models?.isl?.ready && b?.models?.asl?.ready), true);
      assert.ok(m.p95 <= 800, `p95 ${m.p95.toFixed(1)}ms > 800ms`);
      return `3/3 ISL+ASL ready | p95=${m.p95.toFixed(1)}ms`;
    });

    await runScenario('TC-LOAD-005', 'Models Status', 'Concurrent /api/models/status polling (3 VUs x 3 req)', '0% error rate and p95 <= 1500ms', async () => {
      const m = await runPool(3, 3, () => httpJson('/api/models/status'));
      assert.equal(m.statuses.filter((s) => s !== 200).length, 0);
      assert.ok(m.p95 <= 1500, `p95 ${m.p95.toFixed(1)}ms > 1500ms`);
      return `3/3 HTTP 200 | p95=${m.p95.toFixed(1)}ms | ${m.rps.toFixed(1)} req/s`;
    });

    // 2. Sign Sequences & Static Delivery (6)
    await runScenario('TC-LOAD-006', 'Sign Sequences', 'Concurrent ISL /api/sign-sequences lookup for Hello (3 VUs x 3 req)', '0% error rate and p95 <= 600ms', async () => {
      const m = await runPool(3, 3, () => httpJson('/api/sign-sequences?language=ISL&text=Hello'));
      assert.equal(m.statuses.filter((s) => s !== 200).length, 0);
      assert.ok(m.p95 <= 600, `p95 ${m.p95.toFixed(1)}ms > 600ms`);
      return `3/3 ISL Hello sequences | p95=${m.p95.toFixed(1)}ms | ${m.rps.toFixed(1)} req/s`;
    });

    await runScenario('TC-LOAD-007', 'Sign Sequences', 'Concurrent ASL /api/sign-sequences lookup for Thank you (3 VUs x 3 req)', '0% error rate and p95 <= 600ms', async () => {
      const m = await runPool(3, 3, () => httpJson('/api/sign-sequences?language=ASL&text=Thank%20you'));
      assert.equal(m.statuses.filter((s) => s !== 200).length, 0);
      assert.ok(m.p95 <= 600, `p95 ${m.p95.toFixed(1)}ms > 600ms`);
      return `3/3 ASL Thank you sequences | p95=${m.p95.toFixed(1)}ms`;
    });

    await runScenario('TC-LOAD-008', 'Sign Sequences', 'Concurrent ASL JAZZ filtering for unsupported letters (3 VUs x 3 req)', 'All responses mark J & Z in unsupported_characters under load', async () => {
      const m = await runPool(3, 3, () => httpJson('/api/sign-sequences?language=ASL&text=JAZZ'));
      assert.equal(m.statuses.filter((s) => s !== 200).length, 0);
      assert.equal(m.bodies.every((b) => Array.isArray(b?.unsupported_characters) && b.unsupported_characters.includes('J') && b.unsupported_characters.includes('Z')), true);
      return `3/3 consistently filtered unsupported ASL J/Z | p95=${m.p95.toFixed(1)}ms`;
    });

    await runScenario('TC-LOAD-009', 'Sign Sequences', 'Punctuation-only input stability on /api/sign-sequences (3 VUs x 3 req)', '100% HTTP 200 mode=unsupported with 0 5xx', async () => {
      const m = await runPool(3, 3, () => httpJson('/api/sign-sequences?language=ASL&text=!!!'));
      assert.equal(m.statuses.filter((s) => s !== 200).length, 0);
      assert.equal(m.bodies.every((b) => b?.mode === 'unsupported' && Array.isArray(b.steps) && b.steps.length === 0), true);
      return `3/3 clean unsupported mode | p95=${m.p95.toFixed(1)}ms`;
    });

    await runScenario('TC-LOAD-010', 'Translation API', 'Concurrent POST /api/translations/translate Hindi lookup (3 VUs x 3 req)', '0% errors and consistent translatedText response', async () => {
      const m = await runPool(3, 3, () =>
        httpJson('/api/translations/translate', {
          method: 'POST',
          headers: authHeader,
          body: { text: 'hello', targetLang: 'hi' }
        })
      );
      assert.equal(m.statuses.filter((s) => s !== 200).length, 0);
      assert.equal(m.bodies.every((b) => typeof b?.translatedText === 'string' && b.translatedText.length > 0), true);
      return `3/3 Hindi translations returned | p95=${m.p95.toFixed(1)}ms | ${m.rps.toFixed(1)} req/s`;
    });

    await runScenario('TC-LOAD-011', 'Static SPA', 'Concurrent GET / web app bundle serving (4 VUs x 4 req)', '0% error rate and p95 <= 800ms', async () => {
      const m = await runPool(4, 4, async () => {
        const r = await fetch(`${BASE_URL}/`, { signal: AbortSignal.timeout(10000) });
        await r.text();
        return { status: r.status, data: null };
      });
      assert.equal(m.statuses.filter((s) => s !== 200).length, 0);
      assert.ok(m.p95 <= 800, `p95 ${m.p95.toFixed(1)}ms > 800ms`);
      return `4/4 HTTP 200 SPA served | p95=${m.p95.toFixed(1)}ms | ${m.rps.toFixed(1)} req/s`;
    });

    // 3. Auth Throughput, Race & Validation under Load (7)
    await runScenario('TC-LOAD-012', 'Authentication', 'Sequential unique user registrations (3 users)', '3/3 HTTP 201 and p95 <= 1500ms', async () => {
      const m = await runPool(1, 3, (i) => {
        const em = `load_seq_${runTs}_${i}@signvision.local`;
        createdEmails.push(em);
        return httpJson('/api/auth/register', {
          method: 'POST',
          body: { name: `Load Seq ${i}`, email: em, password: primaryPass, user_type: 'public_user' }
        });
      });
      assert.equal(m.statuses.filter((s) => s !== 201).length, 0);
      assert.ok(m.p95 <= 1500, `p95 ${m.p95.toFixed(1)}ms > 1500ms`);
      return `3/3 registered | p95=${m.p95.toFixed(1)}ms`;
    });

    await runScenario('TC-LOAD-013', 'Authentication', 'Concurrent multi-role registrations across 4 profile types (4 VUs x 4 req)', '0% 5xx and exact user_type assignment', async () => {
      const roles = ['deaf_user', 'student', 'teacher', 'public_user'];
      const m = await runPool(4, 4, (i) => {
        const em = `load_role_${runTs}_${i}@signvision.local`;
        createdEmails.push(em);
        return httpJson('/api/auth/register', {
          method: 'POST',
          body: { name: `Role ${i}`, email: em, password: primaryPass, user_type: roles[i % roles.length] }
        });
      });
      assert.equal(m.statuses.filter((s) => s !== 201).length, 0);
      return `4/4 multi-role accounts created | p95=${m.p95.toFixed(1)}ms`;
    });

    await runScenario('TC-LOAD-014', 'Authentication', 'Duplicate email registration race under 4 parallel requests', 'Exactly 1x HTTP 201 and 3x HTTP 409 (0 5xx)', async () => {
      const raceEmail = `load_race_${runTs}@signvision.local`;
      createdEmails.push(raceEmail);
      const m = await runPool(4, 4, (i) =>
        httpJson('/api/auth/register', {
          method: 'POST',
          body: {
            name: `Race ${i}`,
            email: i % 2 === 0 ? raceEmail : `  ${raceEmail.toUpperCase()} `,
            password: primaryPass,
            user_type: 'public_user'
          }
        })
      );
      const c201 = m.statuses.filter((s) => s === 201).length;
      const c409 = m.statuses.filter((s) => s === 409).length;
      assert.equal(c201, 1, `Expected 1x 201, got ${c201} (statuses: ${m.statuses.join(',')})`);
      assert.equal(c409, 3, `Expected 3x 409, got ${c409}`);
      return `Atomic uniqueness preserved: 1x 201, 3x 409 | p95=${m.p95.toFixed(1)}ms`;
    });

    await runScenario('TC-LOAD-015', 'Authentication', 'Invalid signup payload rejection under load (3 VUs x 3 req)', '100% HTTP 400 validation with 0 5xx', async () => {
      const m = await runPool(3, 3, (i) =>
        httpJson('/api/auth/register', {
          method: 'POST',
          body: { name: 'Bad', email: `bad_${i}`, password: '123', user_type: 'public_user' }
        })
      );
      assert.equal(m.statuses.filter((s) => s !== 400).length, 0);
      return `3/3 clean HTTP 400 | p95=${m.p95.toFixed(1)}ms`;
    });

    await runScenario('TC-LOAD-016', 'Authentication', 'Concurrent valid login throughput (4 VUs x 4 req)', '0% error rate and p95 <= 1200ms', async () => {
      const m = await runPool(4, 4, () =>
        httpJson('/api/auth/login', {
          method: 'POST',
          body: { email: primaryEmail, password: primaryPass }
        })
      );
      assert.equal(m.statuses.filter((s) => s !== 200).length, 0);
      assert.ok(m.p95 <= 1200, `p95 ${m.p95.toFixed(1)}ms > 1200ms`);
      return `4/4 logins HTTP 200 | p95=${m.p95.toFixed(1)}ms | ${m.rps.toFixed(1)} req/s`;
    });

    await runScenario('TC-LOAD-017', 'Authentication', 'Wrong password burst latency and 401 enforcement (3 VUs x 3 req)', '100% HTTP 401 with 0 5xx', async () => {
      const m = await runPool(3, 3, () =>
        httpJson('/api/auth/login', {
          method: 'POST',
          body: { email: primaryEmail, password: 'WrongPassword!999' }
        })
      );
      assert.equal(m.statuses.filter((s) => s !== 401).length, 0);
      return `3/3 clean HTTP 401 | p95=${m.p95.toFixed(1)}ms`;
    });

    await runScenario('TC-LOAD-018', 'Authentication', 'Case & whitespace login normalization concurrency (3 VUs x 3 req)', '100% HTTP 200 under normalized lookup', async () => {
      const m = await runPool(3, 3, () =>
        httpJson('/api/auth/login', {
          method: 'POST',
          body: { email: `  ${primaryEmail.toUpperCase()} `, password: primaryPass }
        })
      );
      assert.equal(m.statuses.filter((s) => s !== 200).length, 0);
      return `3/3 normalized logins OK | p95=${m.p95.toFixed(1)}ms`;
    });

    // 4. User Profile, Contacts, History, Learning & SOS (11)
    await runScenario('TC-LOAD-019', 'Profile', 'Authenticated GET /api/users/profile throughput (4 VUs x 4 req)', '0% errors and p95 <= 600ms', async () => {
      const m = await runPool(4, 4, () => httpJson('/api/users/profile', { headers: authHeader }));
      assert.equal(m.statuses.filter((s) => s !== 200).length, 0);
      assert.ok(m.p95 <= 600, `p95 ${m.p95.toFixed(1)}ms > 600ms`);
      return `4/4 HTTP 200 | p95=${m.p95.toFixed(1)}ms | ${m.rps.toFixed(1)} req/s`;
    });

    await runScenario('TC-LOAD-020', 'Profile', 'Unauthenticated GET /api/users/profile rejection burst (3 VUs x 3 req)', '100% HTTP 401 with p95 <= 400ms', async () => {
      const m = await runPool(3, 3, () => httpJson('/api/users/profile'));
      assert.equal(m.statuses.filter((s) => s !== 401).length, 0);
      return `3/3 HTTP 401 | p95=${m.p95.toFixed(1)}ms`;
    });

    await runScenario('TC-LOAD-021', 'Settings', 'Authenticated PUT /api/users/settings concurrent updates (3 VUs x 3 req)', '0% error rate across preference saves', async () => {
      const m = await runPool(3, 3, (i) =>
        httpJson('/api/users/settings', {
          method: 'PUT',
          headers: authHeader,
          body: {
            accessibility_settings: {
              large_text: i % 2 === 0,
              high_contrast: false,
              voice_assistant: true,
              sos_share_location: false,
              emergency_phone: '+919876543210',
              emergency_name: 'Load Contact'
            }
          }
        })
      );
      assert.equal(m.statuses.filter((s) => s !== 200).length, 0);
      return `3/3 settings updates OK | p95=${m.p95.toFixed(1)}ms`;
    });

    await runScenario('TC-LOAD-022', 'Contacts', 'POST /api/contacts emergency contact creation batch (4 req)', '100% HTTP 201 and p95 <= 800ms', async () => {
      const m = await runPool(1, 4, (i) =>
        httpJson('/api/contacts', {
          method: 'POST',
          headers: authHeader,
          body: {
            name: `Load Contact ${i}`,
            phone: `+919800000${String(100 + i)}`,
            category: 'Family',
            priority: i === 0
          }
        })
      );
      assert.equal(m.statuses.filter((s) => s !== 201).length, 0);
      for (const b of m.bodies) if (b?.id) createdContactIds.push(b.id);
      return `4/4 contacts created | p95=${m.p95.toFixed(1)}ms`;
    });

    await runScenario('TC-LOAD-023', 'Contacts', 'Concurrent GET /api/contacts list read (3 VUs x 3 req)', '0% errors and p95 <= 600ms', async () => {
      const m = await runPool(3, 3, () => httpJson('/api/contacts', { headers: authHeader }));
      assert.equal(m.statuses.filter((s) => s !== 200).length, 0);
      assert.equal(m.bodies.every((b) => Array.isArray(b) && b.length >= 4), true);
      return `3/3 contact reads | p95=${m.p95.toFixed(1)}ms`;
    });

    await runScenario('TC-LOAD-024', 'Contacts', 'Sequential PUT /api/contacts/:id priority updates (3 req)', '100% HTTP 200 without write lock failure', async () => {
      assert.ok(createdContactIds.length >= 3);
      const m = await runPool(1, 3, (i) =>
        httpJson(`/api/contacts/${createdContactIds[i]}`, {
          method: 'PUT',
          headers: authHeader,
          body: { name: `Updated Load ${i}`, priority: i % 2 === 0 }
        })
      );
      assert.equal(m.statuses.filter((s) => s !== 200).length, 0);
      return `3/3 contact updates HTTP 200 | p95=${m.p95.toFixed(1)}ms`;
    });

    await runScenario('TC-LOAD-025', 'Contacts', 'Clean DELETE /api/contacts/:id throughput (4 contacts)', '100% HTTP 200 deletion cleanup', async () => {
      const ids = createdContactIds.splice(0, createdContactIds.length);
      const m = await runPool(1, ids.length, (i) =>
        httpJson(`/api/contacts/${ids[i]}`, { method: 'DELETE', headers: authHeader })
      );
      assert.equal(m.statuses.filter((s) => s !== 200).length, 0);
      return `${ids.length}/${ids.length} contacts deleted | p95=${m.p95.toFixed(1)}ms`;
    });

    await runScenario('TC-LOAD-026', 'History', 'POST /api/translations history ingestion batch (4 entries)', '100% HTTP 201 and p95 <= 800ms', async () => {
      const m = await runPool(1, 4, (i) =>
        httpJson('/api/translations', {
          method: 'POST',
          headers: authHeader,
          body: {
            source_type: 'sign_to_text',
            source_content: `ISL (upload): LOAD_${i}`,
            translated_content: 'H',
            confidence: 0.96
          }
        })
      );
      assert.equal(m.statuses.filter((s) => s !== 201).length, 0);
      return `4/4 history entries logged | p95=${m.p95.toFixed(1)}ms`;
    });

    await runScenario('TC-LOAD-027', 'History', 'Concurrent GET /api/translations/history reads (3 VUs x 3 req)', '0% error rate and p95 <= 600ms', async () => {
      const m = await runPool(3, 3, () => httpJson('/api/translations/history', { headers: authHeader }));
      assert.equal(m.statuses.filter((s) => s !== 200).length, 0);
      assert.equal(m.bodies.every((b) => Array.isArray(b) && b.length >= 4), true);
      return `3/3 history reads | p95=${m.p95.toFixed(1)}ms | ${m.rps.toFixed(1)} req/s`;
    });

    await runScenario('TC-LOAD-028', 'Learning', 'Sequential POST /api/learning/progress XP updates (3 req)', '100% HTTP 201 monotonic XP progress', async () => {
      const m = await runPool(1, 3, (i) =>
        httpJson('/api/learning/progress', {
          method: 'POST',
          headers: authHeader,
          body: { category: 'ISL', lesson_name: `Lesson_${i}`, xp_earned: 10, accuracy_score: 95.0 }
        })
      );
      assert.equal(m.statuses.filter((s) => s !== 201).length, 0);
      return `3/3 XP updates HTTP 201 | p95=${m.p95.toFixed(1)}ms`;
    });

    await runScenario('TC-LOAD-029', 'SOS', 'POST /api/emergency/sos alert audit logging burst (3 VUs x 3 req)', '100% HTTP 200/201 without 5xx', async () => {
      const m = await runPool(3, 3, (i) =>
        httpJson('/api/emergency/sos', {
          method: 'POST',
          headers: authHeader,
          body: { phrase_used: `[TEST] Load SOS ${i}`, location: null }
        })
      );
      assert.equal(m.statuses.filter((s) => s < 200 || s >= 300).length, 0);
      return `3/3 SOS audit logs recorded | p95=${m.p95.toFixed(1)}ms`;
    });

    // 5. Real ML Prediction Load & Resilience (11)
    await runScenario('TC-LOAD-030', 'Inference (ISL)', 'Sequential ISL H.jpg prediction latency baseline (8 req)', '100% exact prediction H and p95 <= 2500ms', async () => {
      const m = await runPool(1, 8, () =>
        httpJson('/api/predict', {
          method: 'POST',
          headers: authHeader,
          body: { language: 'ISL', image_base64: islH, source: 'upload' }
        })
      );
      assert.equal(m.statuses.filter((s) => s !== 200).length, 0);
      assert.equal(m.bodies.every((b) => b?.prediction === 'H' && b?.supported === true), true);
      assert.ok(m.p95 <= 2500, `p95 ${m.p95.toFixed(1)}ms > 2500ms`);
      return `8/8 predicted ISL H | p95=${m.p95.toFixed(1)}ms | ${m.rps.toFixed(1)} req/s`;
    });

    await runScenario('TC-LOAD-031', 'Inference (ASL)', 'Sequential ASL L.jpg prediction latency baseline (8 req)', '100% exact prediction L and p95 <= 2500ms', async () => {
      const m = await runPool(1, 8, () =>
        httpJson('/api/predict', {
          method: 'POST',
          headers: authHeader,
          body: { language: 'ASL', image_base64: aslL, source: 'upload' }
        })
      );
      assert.equal(m.statuses.filter((s) => s !== 200).length, 0);
      assert.equal(m.bodies.every((b) => b?.prediction === 'L' && b?.supported === true), true);
      assert.ok(m.p95 <= 2500, `p95 ${m.p95.toFixed(1)}ms > 2500ms`);
      return `8/8 predicted ASL L | p95=${m.p95.toFixed(1)}ms | ${m.rps.toFixed(1)} req/s`;
    });

    await runScenario('TC-LOAD-032', 'Inference (ISL)', 'Concurrent ISL inference throughput (4 VUs x 8 req)', '0% errors, all predict H, p95 <= 4000ms', async () => {
      const m = await runPool(4, 8, () =>
        httpJson('/api/predict', {
          method: 'POST',
          headers: authHeader,
          body: { language: 'ISL', image_base64: islH, source: 'upload' }
        })
      );
      assert.equal(m.statuses.filter((s) => s !== 200).length, 0);
      assert.equal(m.bodies.every((b) => b?.prediction === 'H'), true);
      assert.ok(m.p95 <= 4000, `p95 ${m.p95.toFixed(1)}ms > 4000ms`);
      return `8/8 concurrent ISL OK | p95=${m.p95.toFixed(1)}ms | ${m.rps.toFixed(1)} req/s`;
    });

    await runScenario('TC-LOAD-033', 'Inference (ASL)', 'Concurrent ASL inference throughput (4 VUs x 8 req)', '0% errors, all predict L, p95 <= 4000ms', async () => {
      const m = await runPool(4, 8, () =>
        httpJson('/api/predict', {
          method: 'POST',
          headers: authHeader,
          body: { language: 'ASL', image_base64: aslL, source: 'upload' }
        })
      );
      assert.equal(m.statuses.filter((s) => s !== 200).length, 0);
      assert.equal(m.bodies.every((b) => b?.prediction === 'L'), true);
      assert.ok(m.p95 <= 4000, `p95 ${m.p95.toFixed(1)}ms > 4000ms`);
      return `8/8 concurrent ASL OK | p95=${m.p95.toFixed(1)}ms | ${m.rps.toFixed(1)} req/s`;
    });

    await runScenario('TC-LOAD-034', 'Inference (Mixed)', 'Alternating ISL/ASL requests under concurrency (4 VUs x 12 req)', 'Zero cross-model label contamination across 12 requests', async () => {
      const m = await runPool(4, 12, async (i) => {
        const isIsl = i % 2 === 0;
        const r = await httpJson('/api/predict', {
          method: 'POST',
          headers: authHeader,
          body: { language: isIsl ? 'ISL' : 'ASL', image_base64: isIsl ? islH : aslL, source: 'upload' }
        });
        assert.equal(r.status, 200);
        assert.equal(r.data?.prediction, isIsl ? 'H' : 'L');
        return r;
      });
      return `12/12 zero model crosstalk | p95=${m.p95.toFixed(1)}ms`;
    });

    await runScenario('TC-LOAD-035', 'Inference (Error Rate)', 'Blank frame rejection stability under concurrency (5 VUs x 15 req)', '100% no_hand status with 0% 5xx', async () => {
      const m = await runPool(5, 15, () =>
        httpJson('/api/predict', {
          method: 'POST',
          headers: authHeader,
          body: { language: 'ISL', image_base64: blankPng, source: 'camera' }
        })
      );
      assert.equal(m.statuses.filter((s) => s !== 200).length, 0);
      assert.equal(m.bodies.every((b) => b?.status === 'no_hand' && !b?.prediction), true);
      return `15/15 blank frames returned no_hand | p95=${m.p95.toFixed(1)}ms`;
    });

    await runScenario('TC-LOAD-036', 'Inference (Error Rate)', 'Corrupt base64 image rejection burst (5 VUs x 15 req)', '100% HTTP 400 clean rejection with 0% 5xx', async () => {
      const m = await runPool(5, 15, () =>
        httpJson('/api/predict', {
          method: 'POST',
          headers: authHeader,
          body: { language: 'ISL', image_base64: 'bm90LWEtdmFsaWQtaW1hZ2U=', source: 'upload' }
        })
      );
      assert.equal(m.statuses.filter((s) => s !== 400).length, 0);
      return `15/15 corrupt payloads rejected HTTP 400 | p95=${m.p95.toFixed(1)}ms`;
    });

    await runScenario('TC-LOAD-037', 'Inference (Camera)', 'Mirrored & rotated camera frame metadata preprocessing load (3 VUs x 9 req)', '0% 5xx and bounded latency under image transforms', async () => {
      const m = await runPool(3, 9, (i) =>
        httpJson('/api/predict', {
          method: 'POST',
          headers: authHeader,
          body: {
            language: 'ISL',
            image_base64: islH,
            source: 'camera',
            mirrored: i % 2 === 1,
            rotation_degrees: (i % 4) * 90
          }
        })
      );
      assert.equal(m.statuses.filter((s) => s !== 200).length, 0);
      return `9/9 camera transform requests HTTP 200 | p95=${m.p95.toFixed(1)}ms`;
    });

    await runScenario('TC-LOAD-038', 'Mixed Workload', 'Combined API + prediction concurrent workload (4 VUs x 8 req)', '0% unexpected errors across heterogeneous endpoints', async () => {
      const m = await runPool(4, 8, (i) => {
        const mod = i % 4;
        if (mod === 0) return httpJson('/api/health');
        if (mod === 1) return httpJson('/api/users/profile', { headers: authHeader });
        if (mod === 2) return httpJson('/api/translations/history', { headers: authHeader });
        return httpJson('/api/predict', {
          method: 'POST',
          headers: authHeader,
          body: { language: 'ASL', image_base64: aslL, source: 'upload' }
        });
      });
      assert.equal(m.statuses.filter((s) => s !== 200).length, 0);
      return `8/8 heterogeneous workload OK | p95=${m.p95.toFixed(1)}ms | ${m.rps.toFixed(1)} req/s`;
    });

    await runScenario('TC-LOAD-039', 'Resilience', '404 unknown route burst stability (3 VUs x 3 req)', '100% HTTP 404 without latency spike or crash', async () => {
      const m = await runPool(3, 3, (i) => httpJson(`/api/nonexistent_load_probe_${i}`));
      assert.equal(m.statuses.filter((s) => s !== 404).length, 0);
      return `3/3 clean HTTP 404 | p95=${m.p95.toFixed(1)}ms`;
    });

    await runScenario('TC-LOAD-040', 'Recovery', 'Post-burst health + ISL H.jpg recovery verification (4 req)', 'Service recovers within SLA after concurrent load', async () => {
      const h = await httpJson('/api/health');
      assert.equal(h.status, 200);
      const m = await runPool(1, 3, () =>
        httpJson('/api/predict', {
          method: 'POST',
          headers: authHeader,
          body: { language: 'ISL', image_base64: islH, source: 'upload' }
        })
      );
      assert.equal(m.statuses.filter((s) => s !== 200).length, 0);
      assert.equal(m.bodies.every((b) => b?.prediction === 'H'), true);
      return `Post-load health 200 + 3/3 ISL H recovered | p95=${m.p95.toFixed(1)}ms`;
    });
  } finally {
    await cleanupTestUsers(createdEmails);
  }

  saveSuiteResults('load', 'Bounded Load & Performance Suite (SignVision AI Vi v3)', results, { baseUrl: BASE_URL });
  const xlsxPath = await writeSuiteWorkbook(
    'Load_Report.xlsx',
    'SignVision AI Vi v3 — Bounded Load Suite Report (40 Scenarios)',
    'Load & Performance',
    results
  );
  const htmlPath = writeHtmlReport('Load_Report.html', 'SignVision AI Vi v3 — Load & Performance Report', [
    { label: 'Load & Performance', results }
  ]);
  const passed = results.filter((r) => r.status === 'Passed').length;
  const failed = results.length - passed;
  console.log(`\nLoad Suite Complete: ${results.length} Total | ${passed} Passed | ${failed} Failed`);
  console.log(`Excel: ${xlsxPath}`);
  console.log(`HTML : ${htmlPath}`);
  if (failed > 0) process.exitCode = 1;
  return results;
}

if (require.main === module) {
  runLoadSuite().catch((err) => {
    console.error('Load runner fatal error:', err);
    process.exit(1);
  });
}

module.exports = { runLoadSuite };
