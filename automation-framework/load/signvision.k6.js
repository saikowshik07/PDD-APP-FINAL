import http from 'k6/http';
import { check } from 'k6';
import encoding from 'k6/encoding';
import { Counter, Rate, Trend } from 'k6/metrics';

const BASE_URL = (__ENV.SIGNVISION_BASE_URL || 'http://127.0.0.1:5000').replace(/\/+$/, '');
const PROFILE = (__ENV.K6_PROFILE || 'ci_baseline').trim();
const SCENARIOS = JSON.parse(open('./scenariosMeta.json'));

const ISL_H_B64 = encoding.b64encode(open('../../backend/sign_media/isl/H.jpg', 'b'));
const ASL_L_B64 = encoding.b64encode(open('../../backend/sign_media/asl/L.jpg', 'b'));
const BLANK_PNG_B64 =
  'iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAIAAAAlC+aJAAAAX0lEQVR4nO3PMQ0AMAzAsEIYf7QFscOqFCNI5h03OuBXA1oDWgNaA1oDWgNaA1oDWgNaA1oDWgNaA1oDWgNaA1oDWgNaA1oDWgNaA1oDWgNaA1oDWgNaA1oDWgNaA9oCbhwALriNtf8AAAAASUVORK5CYII=';

const raceCreatedCounter = new Counter('race201_tc_load_014');

const METRICS = {};
for (const s of SCENARIOS) {
  METRICS[s.key] = {
    reqs: new Counter(`reqs_${s.key}`),
    dur: new Trend(`dur_${s.key}`, true),
    fail: new Rate(`fail_${s.key}`),
    chk: new Rate(`chk_${s.key}`)
  };
}

const scenariosConfig = {};
const thresholdsConfig = {};
const isStress = PROFILE === 'stress_100vu_1m';

for (let idx = 0; idx < SCENARIOS.length; idx += 1) {
  const s = SCENARIOS[idx];
  if (isStress) {
    // 100 total concurrent VUs across 40 scenarios for 1 minute (20 x 3 VUs + 20 x 2 VUs = 100 VUs)
    const vusForScenario = idx < 20 ? 3 : 2;
    scenariosConfig[s.key] = {
      executor: 'constant-vus',
      exec: s.key,
      vus: vusForScenario,
      duration: '60s',
      gracefulStop: '5s'
    };
  } else {
    scenariosConfig[s.key] = {
      executor: 'shared-iterations',
      exec: s.key,
      vus: s.vus,
      iterations: s.iters,
      startTime: `${s.startSec}s`,
      maxDuration: s.timeout,
      gracefulStop: '2s'
    };
  }
  thresholdsConfig[`dur_${s.key}`] = [`p(95)<=${s.p95Ms}`];
  thresholdsConfig[`fail_${s.key}`] = [`rate<=${s.maxFail}`];
  thresholdsConfig[`chk_${s.key}`] = ['rate==1'];
}
thresholdsConfig.race201_tc_load_014 = [isStress ? 'count>=1' : 'count==1'];

export const options = {
  scenarios: scenariosConfig,
  thresholds: thresholdsConfig,
  setupTimeout: '30s',
  teardownTimeout: '10s'
};

function jsonHeaders(token) {
  const h = { 'Content-Type': 'application/json' };
  if (token) h.Authorization = `Bearer ${token}`;
  return h;
}

function record(key, res, passedChecks) {
  const m = METRICS[key];
  m.reqs.add(1);
  m.dur.add(res.timings.duration);
  const ok = check(res, passedChecks);
  m.chk.add(ok ? 1 : 0);
  m.fail.add(ok ? 0 : 1);
  return ok;
}

export function setup() {
  const runTs = Date.now();
  const primaryEmail = `k6_primary_${runTs}@signvision.local`;
  const primaryPass = 'K6LoadPass123!';
  const reg = http.post(
    `${BASE_URL}/api/auth/register`,
    JSON.stringify({ name: 'k6 Primary User', email: primaryEmail, password: primaryPass, user_type: 'public_user' }),
    { headers: jsonHeaders(null), timeout: '10s' }
  );
  if (reg.status !== 201) {
    throw new Error(`k6 setup failed registering primary user: HTTP ${reg.status} ${reg.body}`);
  }
  const token = reg.json('token');
  const contactIds = [];
  for (let i = 0; i < 4; i += 1) {
    const c = http.post(
      `${BASE_URL}/api/contacts`,
      JSON.stringify({ name: `Seed Contact ${i}`, phone: `+919800001${String(100 + i)}`, category: 'Family', priority: i === 0 }),
      { headers: jsonHeaders(token), timeout: '10s' }
    );
    if (c.status === 201 && c.json('id')) contactIds.push(c.json('id'));
  }
  return { runTs, primaryEmail, primaryPass, token, contactIds };
}

export function tc_load_001() {
  const r = http.get(`${BASE_URL}/api/health`, { timeout: '8s' });
  record('tc_load_001', r, { 'status is 200': (x) => x.status === 200 });
}

export function tc_load_002() {
  const r = http.get(`${BASE_URL}/api/health`, { timeout: '8s' });
  record('tc_load_002', r, { 'status is 200': (x) => x.status === 200 });
}

export function tc_load_003() {
  const r = http.get(`${BASE_URL}/api/health`, { timeout: '8s' });
  record('tc_load_003', r, { 'status is 200': (x) => x.status === 200 });
}

export function tc_load_004() {
  const r = http.get(`${BASE_URL}/api/models/status`, { timeout: '8s' });
  record('tc_load_004', r, {
    'status is 200': (x) => x.status === 200,
    'both models ready': (x) => Boolean(x.json('models.isl.ready') && x.json('models.asl.ready'))
  });
}

export function tc_load_005() {
  const r = http.get(`${BASE_URL}/api/models/status`, { timeout: '8s' });
  record('tc_load_005', r, { 'status is 200': (x) => x.status === 200 });
}

export function tc_load_006() {
  const r = http.get(`${BASE_URL}/api/sign-sequences?language=ISL&text=Hello`, { timeout: '8s' });
  record('tc_load_006', r, { 'status is 200': (x) => x.status === 200 });
}

export function tc_load_007() {
  const r = http.get(`${BASE_URL}/api/sign-sequences?language=ASL&text=Thank%20you`, { timeout: '8s' });
  record('tc_load_007', r, { 'status is 200': (x) => x.status === 200 });
}

export function tc_load_008() {
  const r = http.get(`${BASE_URL}/api/sign-sequences?language=ASL&text=JAZZ`, { timeout: '8s' });
  record('tc_load_008', r, {
    'status is 200': (x) => x.status === 200,
    'unsupported J & Z filtered': (x) => {
      const u = x.json('unsupported_characters') || [];
      return u.includes('J') && u.includes('Z');
    }
  });
}

export function tc_load_009() {
  const r = http.get(`${BASE_URL}/api/sign-sequences?language=ASL&text=!!!`, { timeout: '8s' });
  record('tc_load_009', r, {
    'status is 200': (x) => x.status === 200,
    'mode unsupported': (x) => x.json('mode') === 'unsupported'
  });
}

export function tc_load_010(data) {
  const r = http.post(
    `${BASE_URL}/api/translations/translate`,
    JSON.stringify({ text: 'hello', targetLang: 'hi' }),
    { headers: jsonHeaders(data.token), timeout: '8s' }
  );
  record('tc_load_010', r, {
    'status is 200': (x) => x.status === 200,
    'translatedText returned': (x) => String(x.json('translatedText') || '').length > 0
  });
}

export function tc_load_011() {
  const r = http.get(`${BASE_URL}/`, { timeout: '8s' });
  record('tc_load_011', r, { 'status is 200': (x) => x.status === 200 });
}

export function tc_load_012(data) {
  const em = `k6_seq_${data.runTs}_${__VU}_${__ITER}@signvision.local`;
  const r = http.post(
    `${BASE_URL}/api/auth/register`,
    JSON.stringify({ name: `k6 Seq ${__ITER}`, email: em, password: data.primaryPass, user_type: 'public_user' }),
    { headers: jsonHeaders(null), timeout: '10s' }
  );
  record('tc_load_012', r, { 'status is 201': (x) => x.status === 201 });
}

export function tc_load_013(data) {
  const roles = ['deaf_user', 'student', 'teacher', 'public_user'];
  const role = roles[(__VU + __ITER) % roles.length];
  const em = `k6_role_${data.runTs}_${__VU}_${__ITER}@signvision.local`;
  const r = http.post(
    `${BASE_URL}/api/auth/register`,
    JSON.stringify({ name: `k6 Role ${role}`, email: em, password: data.primaryPass, user_type: role }),
    { headers: jsonHeaders(null), timeout: '10s' }
  );
  record('tc_load_013', r, { 'status is 201': (x) => x.status === 201 });
}

export function tc_load_014(data) {
  const raceEmail = isStress
    ? `k6_race_${data.runTs}_${Math.floor(__ITER / 4)}@signvision.local`
    : `k6_race_${data.runTs}@signvision.local`;
  const r = http.post(
    `${BASE_URL}/api/auth/register`,
    JSON.stringify({
      name: `k6 Race ${__VU}`,
      email: __VU % 2 === 0 ? raceEmail : `  ${raceEmail.toUpperCase()} `,
      password: data.primaryPass,
      user_type: 'public_user'
    }),
    { headers: jsonHeaders(null), timeout: '10s' }
  );
  if (r.status === 201) raceCreatedCounter.add(1);
  record('tc_load_014', r, { 'atomic 201 or 409 (no 5xx)': (x) => x.status === 201 || x.status === 409 });
}

export function tc_load_015() {
  const r = http.post(
    `${BASE_URL}/api/auth/register`,
    JSON.stringify({ name: 'Bad', email: `bad_${__VU}_${__ITER}`, password: '123', user_type: 'public_user' }),
    { headers: jsonHeaders(null), timeout: '8s' }
  );
  record('tc_load_015', r, { 'status is 400': (x) => x.status === 400 });
}

export function tc_load_016(data) {
  const r = http.post(
    `${BASE_URL}/api/auth/login`,
    JSON.stringify({ email: data.primaryEmail, password: data.primaryPass }),
    { headers: jsonHeaders(null), timeout: '10s' }
  );
  record('tc_load_016', r, { 'status is 200': (x) => x.status === 200 });
}

export function tc_load_017(data) {
  const r = http.post(
    `${BASE_URL}/api/auth/login`,
    JSON.stringify({ email: data.primaryEmail, password: 'WrongPassword!999' }),
    { headers: jsonHeaders(null), timeout: '8s' }
  );
  record('tc_load_017', r, { 'status is 401': (x) => x.status === 401 });
}

export function tc_load_018(data) {
  const r = http.post(
    `${BASE_URL}/api/auth/login`,
    JSON.stringify({ email: `  ${data.primaryEmail.toUpperCase()} `, password: data.primaryPass }),
    { headers: jsonHeaders(null), timeout: '8s' }
  );
  record('tc_load_018', r, { 'status is 200': (x) => x.status === 200 });
}

export function tc_load_019(data) {
  const r = http.get(`${BASE_URL}/api/users/profile`, { headers: jsonHeaders(data.token), timeout: '8s' });
  record('tc_load_019', r, { 'status is 200': (x) => x.status === 200 });
}

export function tc_load_020() {
  const r = http.get(`${BASE_URL}/api/users/profile`, { timeout: '8s' });
  record('tc_load_020', r, { 'status is 401': (x) => x.status === 401 });
}

export function tc_load_021(data) {
  const r = http.put(
    `${BASE_URL}/api/users/settings`,
    JSON.stringify({
      accessibility_settings: {
        large_text: __ITER % 2 === 0,
        high_contrast: false,
        voice_assistant: true,
        sos_share_location: false,
        emergency_phone: '+919876543210',
        emergency_name: 'Load Contact'
      }
    }),
    { headers: jsonHeaders(data.token), timeout: '8s' }
  );
  record('tc_load_021', r, { 'status is 200': (x) => x.status === 200 });
}

export function tc_load_022(data) {
  const r = http.post(
    `${BASE_URL}/api/contacts`,
    JSON.stringify({
      name: `k6 Contact ${__ITER}`,
      phone: `+919800002${String(100 + __ITER)}`,
      category: 'Family',
      priority: false
    }),
    { headers: jsonHeaders(data.token), timeout: '8s' }
  );
  record('tc_load_022', r, { 'status is 201': (x) => x.status === 201 });
}

export function tc_load_023(data) {
  const r = http.get(`${BASE_URL}/api/contacts`, { headers: jsonHeaders(data.token), timeout: '8s' });
  record('tc_load_023', r, {
    'status is 200': (x) => x.status === 200,
    'returns array': (x) => Array.isArray(x.json())
  });
}

export function tc_load_024(data) {
  const cid = data.contactIds[__ITER % data.contactIds.length];
  const r = http.put(
    `${BASE_URL}/api/contacts/${cid}`,
    JSON.stringify({ name: `k6 Updated ${__ITER}`, priority: __ITER % 2 === 0 }),
    { headers: jsonHeaders(data.token), timeout: '8s' }
  );
  record('tc_load_024', r, { 'status is 200': (x) => x.status === 200 });
}

export function tc_load_025(data) {
  const cid = data.contactIds[__ITER % data.contactIds.length];
  const r = http.del(`${BASE_URL}/api/contacts/${cid}`, null, { headers: jsonHeaders(data.token), timeout: '8s' });
  record('tc_load_025', r, { 'status is 200': (x) => x.status === 200 });
}

export function tc_load_026(data) {
  const r = http.post(
    `${BASE_URL}/api/translations`,
    JSON.stringify({
      source_type: 'sign_to_text',
      source_content: `ISL (upload): K6_${__ITER}`,
      translated_content: 'H',
      confidence: 0.96
    }),
    { headers: jsonHeaders(data.token), timeout: '8s' }
  );
  record('tc_load_026', r, { 'status is 201': (x) => x.status === 201 });
}

export function tc_load_027(data) {
  const r = http.get(`${BASE_URL}/api/translations/history`, { headers: jsonHeaders(data.token), timeout: '8s' });
  record('tc_load_027', r, { 'status is 200': (x) => x.status === 200 });
}

export function tc_load_028(data) {
  const r = http.post(
    `${BASE_URL}/api/learning/progress`,
    JSON.stringify({ category: 'ISL', lesson_name: `K6_Lesson_${__ITER}`, xp_earned: 10, accuracy_score: 95.0 }),
    { headers: jsonHeaders(data.token), timeout: '8s' }
  );
  record('tc_load_028', r, { 'status is 201': (x) => x.status === 201 });
}

export function tc_load_029(data) {
  const r = http.post(
    `${BASE_URL}/api/emergency/sos`,
    JSON.stringify({ phrase_used: `[TEST] k6 SOS ${__VU}`, location: null }),
    { headers: jsonHeaders(data.token), timeout: '8s' }
  );
  record('tc_load_029', r, { 'status is 2xx': (x) => x.status >= 200 && x.status < 300 });
}

export function tc_load_030(data) {
  const r = http.post(
    `${BASE_URL}/api/predict`,
    JSON.stringify({ language: 'ISL', image_base64: ISL_H_B64, source: 'upload' }),
    { headers: jsonHeaders(data.token), timeout: '15s' }
  );
  record('tc_load_030', r, {
    'status is 200': (x) => x.status === 200,
    'predicted ISL H': (x) => x.json('prediction') === 'H' && x.json('supported') === true
  });
}

export function tc_load_031(data) {
  const r = http.post(
    `${BASE_URL}/api/predict`,
    JSON.stringify({ language: 'ASL', image_base64: ASL_L_B64, source: 'upload' }),
    { headers: jsonHeaders(data.token), timeout: '15s' }
  );
  record('tc_load_031', r, {
    'status is 200': (x) => x.status === 200,
    'predicted ASL L': (x) => x.json('prediction') === 'L' && x.json('supported') === true
  });
}

export function tc_load_032(data) {
  const r = http.post(
    `${BASE_URL}/api/predict`,
    JSON.stringify({ language: 'ISL', image_base64: ISL_H_B64, source: 'upload' }),
    { headers: jsonHeaders(data.token), timeout: '15s' }
  );
  record('tc_load_032', r, {
    'status is 200': (x) => x.status === 200,
    'predicted ISL H': (x) => x.json('prediction') === 'H'
  });
}

export function tc_load_033(data) {
  const r = http.post(
    `${BASE_URL}/api/predict`,
    JSON.stringify({ language: 'ASL', image_base64: ASL_L_B64, source: 'upload' }),
    { headers: jsonHeaders(data.token), timeout: '15s' }
  );
  record('tc_load_033', r, {
    'status is 200': (x) => x.status === 200,
    'predicted ASL L': (x) => x.json('prediction') === 'L'
  });
}

export function tc_load_034(data) {
  const isIsl = (__VU + __ITER) % 2 === 0;
  const r = http.post(
    `${BASE_URL}/api/predict`,
    JSON.stringify({ language: isIsl ? 'ISL' : 'ASL', image_base64: isIsl ? ISL_H_B64 : ASL_L_B64, source: 'upload' }),
    { headers: jsonHeaders(data.token), timeout: '15s' }
  );
  record('tc_load_034', r, {
    'status is 200': (x) => x.status === 200,
    'zero cross-model crosstalk': (x) => x.json('prediction') === (isIsl ? 'H' : 'L')
  });
}

export function tc_load_035(data) {
  const r = http.post(
    `${BASE_URL}/api/predict`,
    JSON.stringify({ language: 'ISL', image_base64: BLANK_PNG_B64, source: 'camera' }),
    { headers: jsonHeaders(data.token), timeout: '15s' }
  );
  record('tc_load_035', r, {
    'status is 200': (x) => x.status === 200,
    'blank rejected no_hand': (x) => x.json('status') === 'no_hand' && !x.json('prediction')
  });
}

export function tc_load_036(data) {
  const r = http.post(
    `${BASE_URL}/api/predict`,
    JSON.stringify({ language: 'ISL', image_base64: 'bm90LWEtdmFsaWQtaW1hZ2U=', source: 'upload' }),
    { headers: jsonHeaders(data.token), timeout: '10s' }
  );
  record('tc_load_036', r, { 'status is 400': (x) => x.status === 400 });
}

export function tc_load_037(data) {
  const rot = ((__VU + __ITER) % 4) * 90;
  const mir = (__VU + __ITER) % 2 === 1;
  const r = http.post(
    `${BASE_URL}/api/predict`,
    JSON.stringify({ language: 'ISL', image_base64: ISL_H_B64, source: 'camera', mirrored: mir, rotation_degrees: rot }),
    { headers: jsonHeaders(data.token), timeout: '15s' }
  );
  record('tc_load_037', r, { 'status is 200': (x) => x.status === 200 });
}

export function tc_load_038(data) {
  const mod = (__VU + __ITER) % 4;
  let r;
  if (mod === 0) r = http.get(`${BASE_URL}/api/health`, { timeout: '10s' });
  else if (mod === 1) r = http.get(`${BASE_URL}/api/users/profile`, { headers: jsonHeaders(data.token), timeout: '10s' });
  else if (mod === 2) r = http.get(`${BASE_URL}/api/translations/history`, { headers: jsonHeaders(data.token), timeout: '10s' });
  else {
    r = http.post(
      `${BASE_URL}/api/predict`,
      JSON.stringify({ language: 'ASL', image_base64: ASL_L_B64, source: 'upload' }),
      { headers: jsonHeaders(data.token), timeout: '15s' }
    );
  }
  record('tc_load_038', r, { 'status is 200': (x) => x.status === 200 });
}

export function tc_load_039() {
  const r = http.get(`${BASE_URL}/api/nonexistent_k6_probe_${__VU}_${__ITER}`, { timeout: '8s' });
  record('tc_load_039', r, { 'status is 404': (x) => x.status === 404 });
}

export function tc_load_040(data) {
  if (__ITER === 0) {
    const h = http.get(`${BASE_URL}/api/health`, { timeout: '10s' });
    record('tc_load_040', h, { 'post-burst health is 200': (x) => x.status === 200 });
  } else {
    const r = http.post(
      `${BASE_URL}/api/predict`,
      JSON.stringify({ language: 'ISL', image_base64: ISL_H_B64, source: 'upload' }),
      { headers: jsonHeaders(data.token), timeout: '15s' }
    );
    record('tc_load_040', r, {
      'status is 200': (x) => x.status === 200,
      'recovery ISL H': (x) => x.json('prediction') === 'H'
    });
  }
}
