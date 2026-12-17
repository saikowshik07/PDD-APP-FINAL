const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { Builder, By } = require('selenium-webdriver');
const chrome = require('selenium-webdriver/chrome');
const edge = require('selenium-webdriver/edge');

const AuthPage = require('../selenium/pages/AuthPage');
const DashboardPage = require('../selenium/pages/DashboardPage');
const SignToTextPage = require('../selenium/pages/SignToTextPage');
const TextToSignPage = require('../selenium/pages/TextToSignPage');
const SosPage = require('../selenium/pages/SosPage');
const SettingsPage = require('../selenium/pages/SettingsPage');
const { extendSeleniumCases } = require('../selenium/tests/extendedCases');
const { createRecord, saveSuiteResults } = require('../utils/resultStore');
const { writeSuiteWorkbook } = require('../reporters/excelReporter');
const { writeHtmlReport } = require('../reporters/htmlReporter');
const { writeGithubStepSummary, formatStandardSuiteSummary } = require('../reporters/stepSummary');

const BASE_URL = (process.env.SIGNVISION_BASE_URL || 'http://localhost:5000').replace(/\/+$/, '');
const REPO_ROOT = path.resolve(__dirname, '../..');
const ISL_H_JPG = path.join(REPO_ROOT, 'backend/sign_media/isl/H.jpg');
const ASL_L_JPG = path.join(REPO_ROOT, 'backend/sign_media/asl/L.jpg');
const BLANK_PNG = path.resolve(__dirname, '../reports/screenshots/_blank_frame.png');

const zlib = require('node:zlib');

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i];
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

function createBlankTestPng() {
  fs.mkdirSync(path.dirname(BLANK_PNG), { recursive: true });
  const w = 64;
  const h = 64;
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  const rawRows = Buffer.alloc(h * (1 + w * 3), 16);
  for (let y = 0; y < h; y += 1) rawRows[y * (1 + w * 3)] = 0; // filter=0
  const idat = zlib.deflateSync(rawRows);
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    makePngChunk('IHDR', ihdr),
    makePngChunk('IDAT', idat),
    makePngChunk('IEND', Buffer.alloc(0))
  ]);
  fs.writeFileSync(BLANK_PNG, png);
}

async function cleanupTestUser(email) {
  try {
    const envPath = path.join(REPO_ROOT, '.env');
    if (!fs.existsSync(envPath)) return;
    const env = {};
    for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
      const t = line.trim();
      if (!t || t.startsWith('#') || !t.includes('=')) continue;
      const idx = t.indexOf('=');
      env[t.slice(0, idx).trim()] = t.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
    }
    if (env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY) {
      await fetch(`${env.SUPABASE_URL}/rest/v1/users?email=eq.${encodeURIComponent(email)}`, {
        method: 'DELETE',
        headers: {
          apikey: env.SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`
        }
      });
    }
  } catch {
    // Ignore cleanup errors if offline
  }
}

async function createDriver() {
  const browser = (process.env.SELENIUM_BROWSER || 'chrome').toLowerCase();
  if (browser === 'edge') {
    const opts = new edge.Options();
    opts.addArguments(
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--window-size=1280,800',
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream'
    );
    return new Builder().forBrowser('MicrosoftEdge').setEdgeOptions(opts).build();
  }
  const opts = new chrome.Options();
  opts.addArguments(
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--window-size=1280,800',
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream'
  );
  return new Builder().forBrowser('chrome').setChromeOptions(opts).build();
}

async function runSeleniumSuite() {
  const suiteStartedAt = Date.now();
  createBlankTestPng();
  const driver = await createDriver();
  const auth = new AuthPage(driver, BASE_URL);
  const dashboard = new DashboardPage(driver, BASE_URL);
  const stt = new SignToTextPage(driver, BASE_URL);
  const tts = new TextToSignPage(driver, BASE_URL);
  const sos = new SosPage(driver, BASE_URL);
  const settings = new SettingsPage(driver, BASE_URL);

  const testEmail = `sel_qa_${Date.now()}@signvision.local`;
  const testPass = 'DemoPassword123!';
  const extraEmails = [];
  const results = [];

  async function runCase(id, module, description, expectedResult, fn) {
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
      let screenshotPath = null;
      try {
        screenshotPath = await auth.captureScreenshot(id);
      } catch {
        // Ignore screenshot failure if browser exited
      }
      results.push(
        createRecord({
          id,
          module,
          description,
          expectedResult,
          actualResult: err.message || String(err),
          status: 'Failed',
          executionTimeMs: Date.now() - started,
          screenshotPath
        })
      );
      console.log(`  [FAIL] ${id} (${module}) - ${err.message}`);
    }
  }

  try {
    // --- MODULE 1: LOGIN & OPENING (4) ---
    await runCase('TC-SEL-001', 'Login', 'Open SignVision AI web app and complete branded opening transition', 'Login view displays Welcome Back with SignVision AI branding', async () => {
      await auth.open('/');
      await auth.waitUntilReady();
      const title = await driver.getTitle();
      assert.match(title, /SignVision/i);
      return `Loaded "${title}" and reached Login view`;
    });

    await runCase('TC-SEL-002', 'Login', 'Verify removed legacy "Backend & models ready" banner stays absent', 'No technical status banner shown above Login form', async () => {
      const body = await auth.bodyText();
      assert.equal(/Backend & models ready/i.test(body), false, 'Legacy Ready banner should not appear');
      return 'Technical Ready banner absent from Login view';
    });

    await runCase('TC-SEL-003', 'Login', 'Toggle Login password Show/Hide button', 'Password field type switches between password and text', async () => {
      const t1 = await auth.toggleLoginPasswordVisibility();
      assert.equal(t1, 'text');
      const t2 = await auth.toggleLoginPasswordVisibility();
      assert.equal(t2, 'password');
      return 'Password input toggles text <-> password';
    });

    await runCase('TC-SEL-004', 'Login', 'Reject invalid credentials with inline validation/auth alert', 'Displays inline error alert without crashing', async () => {
      await auth.login('missing_qa_user@signvision.local', 'WrongPass999');
      const alert = await auth.getAlertText();
      assert.ok(alert.length > 4, 'Expected inline auth error');
      return `Inline alert displayed: "${alert}"`;
    });

    // --- MODULE 2: REGISTRATION (4) ---
    await runCase('TC-SEL-005', 'Registration', 'Validate mismatched Confirm Password on Create Account form', 'Displays password mismatch alert before submission', async () => {
      await auth.register({
        name: 'QA Tester',
        email: testEmail,
        password: testPass,
        confirmPassword: 'MismatchPassword99'
      });
      const alert = await auth.getAlertText();
      assert.match(alert, /match/i);
      return `Validation alert: "${alert}"`;
    });

    await runCase('TC-SEL-006', 'Registration', 'Validate weak short password rejection on Create Account', 'Displays password complexity validation alert', async () => {
      await auth.setValue('#reg-password', 'abc');
      await auth.setValue('#reg-confirm', 'abc');
      await auth.submitForm();
      const alert = await auth.getAlertText();
      assert.match(alert, /8|character|least|upper/i);
      return `Weak password blocked: "${alert}"`;
    });

    await runCase('TC-SEL-007', 'Registration', 'Create new account with General Public profile type', 'Registers in Supabase and navigates to Home Dashboard', async () => {
      await auth.register({
        name: 'Selenium QA Demo',
        email: testEmail,
        password: testPass,
        confirmPassword: testPass,
        userType: 'public_user'
      });
      await dashboard.waitUntilLoaded('Selenium QA Demo');
      return `Registered ${testEmail} as General Public`;
    });

    await runCase('TC-SEL-008', 'Registration', 'Reject duplicate email registration after logout', 'Server rejects existing email with conflict message', async () => {
      await dashboard.logout();
      await auth.register({
        name: 'Duplicate Test',
        email: testEmail,
        password: testPass,
        confirmPassword: testPass
      });
      const alert = await auth.getAlertText();
      assert.match(alert, /exist|already|registered/i);
      await auth.switchToLogin();
      await auth.login(testEmail, testPass);
      await dashboard.waitUntilLoaded('Selenium QA Demo');
      return `Duplicate signup blocked ("${alert}") & valid login succeeded`;
    });

    // --- MODULE 3: HOME DASHBOARD (4) ---
    await runCase('TC-SEL-009', 'Dashboard', 'Display primary Sign-to-Text, Text-to-Sign, and SOS hero cards', 'All three main entry cards render on Home Dashboard', async () => {
      const txt = await dashboard.bodyText();
      assert.match(txt, /Sign to Text/i);
      assert.match(txt, /Text to Sign/i);
      assert.match(txt, /Emergency SOS/i);
      return 'Primary Home action cards verified';
    });

    await runCase('TC-SEL-010', 'Dashboard', 'Confirm legacy Universal Study Hub is absent from Home and navigation', 'Universal Study Hub string absent across UI', async () => {
      const txt = await dashboard.bodyText();
      assert.equal(/Universal Study Hub/i.test(txt), false);
      return 'Universal Study Hub verified absent';
    });

    await runCase('TC-SEL-011', 'Dashboard', 'Display Recent Translations report panel on Home Dashboard', 'RECENT TRANSLATIONS card renders cleanly', async () => {
      const txt = await dashboard.bodyText();
      assert.match(txt, /RECENT TRANSLATIONS/i);
      return 'Recent Translations card rendered';
    });

    await runCase('TC-SEL-012', 'Dashboard', 'Navigate from Home to Sign-to-Text via Open Camera CTA', 'Opens Sign-to-Text recognition workspace', async () => {
      await dashboard.navigateTo('Open Camera');
      await stt.waitUntilLoaded();
      return 'Navigated to Sign-to-Text workspace';
    });

    // --- MODULE 4: SIGN-TO-TEXT RECOGNITION (6) ---
    await runCase('TC-SEL-013', 'Sign-to-Text', 'Verify ISL default model displays full A-Z alphabet coverage', 'Coverage indicates A–Z supported', async () => {
      const txt = await stt.bodyText();
      assert.match(txt, /Coverage:\s*A–Z/i);
      return 'ISL A–Z coverage confirmed';
    });

    // INTENTIONAL FAILURE #1 (Genuine product gap: ASL J & Z motion support)
    await runCase('TC-SEL-014', 'Sign-to-Text', 'Verify ASL motion coverage includes letters J and Z', 'ASL model supports all 26 letters including J and Z without unsupported warnings', async () => {
      await stt.selectLanguage('ASL');
      await stt.waitForBodyContains('Unsupported in ASL', 5000);
      const txt = await stt.bodyText();
      assert.equal(
        /Unsupported in ASL:\s*J,\s*Z/i.test(txt),
        false,
        'Known Model Gap: ASL static ANN model excludes J & Z (dynamic motion recordings required)'
      );
      return 'All 26 ASL letters supported';
    });

    await runCase('TC-SEL-015', 'Sign-to-Text', 'Upload ISL sign image (H.jpg) and verify real Random Forest prediction', 'Predicts "H" with confidence and appends to transcript', async () => {
      await stt.selectLanguage('ISL');
      await stt.uploadSignImage(ISL_H_JPG);
      await stt.waitForBodyContains('ISL detected "H"', 15000);
      const val = await stt.getTranscriptValue();
      assert.ok(val.includes('H'), `Expected transcript to contain H, got "${val}"`);
      return `ISL predicted H; transcript="${val}"`;
    });

    await runCase('TC-SEL-016', 'Sign-to-Text', 'Switch to ASL and upload ASL sign image (L.jpg)', 'Predicts "L" via ASL ANN model and appends to transcript', async () => {
      await stt.selectLanguage('ASL');
      await stt.uploadSignImage(ASL_L_JPG);
      await stt.waitForBodyContains('ASL detected "L"', 15000);
      const val = await stt.getTranscriptValue();
      assert.ok(val.includes('L'), `Expected transcript to contain L, got "${val}"`);
      return `ASL predicted L; transcript="${val}"`;
    });

    await runCase('TC-SEL-017', 'Sign-to-Text', 'Reject blank/uniform image without appending a guessed letter', 'Shows Blank or uniform frame / No hand detected and keeps transcript unchanged', async () => {
      const before = await stt.getTranscriptValue();
      await stt.uploadSignImage(BLANK_PNG);
      await driver.wait(async () => {
        const t = await stt.bodyText();
        return /No hand detected|Blank or uniform frame/i.test(t);
      }, 15000, 'Timed out waiting for blank-frame rejection notice');
      const after = await stt.getTranscriptValue();
      assert.equal(after, before);
      return `Blank frame rejected cleanly without guessing; transcript stayed "${after}"`;
    });

    await runCase('TC-SEL-018', 'Sign-to-Text', 'Start live webcam stream using synthetic media device and stop cleanly', 'Video activates then returns cleanly to Camera Idle', async () => {
      await stt.clickAction('Start Camera');
      await stt.waitForBodyContains('Live camera active', 6000);
      await stt.clickAction('Stop Camera');
      await stt.waitForBodyContains('Camera Idle', 6000);
      return 'Webcam start/stop lifecycle verified';
    });

    // --- MODULE 5: REPORTS / HISTORY & TEXT-TO-SIGN (6) ---
    // INTENTIONAL FAILURE #2 (Genuine asset gap: missing word-level "Hello" animation video)
    await runCase('TC-SEL-019', 'Text-to-Sign', 'Verify "Hello" translates using a verified word-level animation asset', 'Stage badge plays Verified Word Animation instead of Fingerspelling fallback', async () => {
      await dashboard.navigateTo('Text to Sign');
      await tts.waitUntilLoaded();
      await tts.selectLanguage('ISL');
      await tts.translatePhrase('Hello');
      await tts.waitForBodyContains("Sign reference: ISL 'H'", 8000);
      const body = await tts.bodyText();
      assert.match(
        body,
        /Verified Word Sign/i,
        'Known Asset Gap: backend/sign_media lacks word-level Hello motion asset; uses Fingerspelling fallback'
      );
      return 'Verified Word Sign played for Hello';
    });

    await runCase('TC-SEL-020', 'Text-to-Sign', 'Verify 2D Human Presenter Canvas renders articulated hands synchronized with reference', 'Presenter canvas renders >1000 pixels alongside ISL Sign reference', async () => {
      const px = await tts.getCanvasRenderedPixelCount();
      assert.ok(px > 1000, `Expected presenter pixels >1000, got ${px}`);
      return `Human presenter rendered (${px} sampled alpha pixels) beside ISL 'H' reference`;
    });

    await runCase('TC-SEL-021', 'Text-to-Sign', 'Verify Replay button restarts ISL Fingerspelling sequence', 'Clicking Replay keeps sequence active at Step 1', async () => {
      await tts.replay();
      await tts.waitForBodyContains('Step 1 / 5', 4000);
      return 'Replay restarted Hello sequence at Step 1 / 5';
    });

    await runCase('TC-SEL-022', 'Text-to-Sign', 'Switch to ASL and translate "Thank you" cancelling prior ISL playback', 'Stage switches cleanly to ASL references and calls out missing word assets', async () => {
      await tts.selectLanguage('ASL');
      await tts.translatePhrase('Thank you');
      await tts.waitForBodyContains("Sign reference: ASL 'T'", 8000);
      const txt = await tts.bodyText();
      assert.match(txt, /Fingerspelling|Missing word animations/i);
      return "ASL 'Thank you' fingerspelling reference rendered";
    });

    await runCase('TC-SEL-023', 'Reports', 'Edit Sign-to-Text transcript controls (Space/Backspace/Clear) and verify Home Reports panel', 'Transcript controls update value cleanly and Home RECENT TRANSLATIONS loads', async () => {
      await dashboard.navigateTo('Sign to Text');
      await stt.waitUntilLoaded();
      await stt.setTranscriptValue('QA');
      await stt.clickAction('Space');
      await stt.clickAction('Backspace');
      assert.equal(await stt.getTranscriptValue(), 'QA');
      await stt.clickAction('Clear');
      assert.equal(await stt.getTranscriptValue(), '');
      await dashboard.navigateTo('Home');
      await dashboard.waitForBodyContains('RECENT TRANSLATIONS', 8000);
      return 'Transcript actions & Home Recent Translations report section verified';
    });

    await runCase('TC-SEL-024', 'Dashboard', 'Verify responsive mobile viewport (390x844) renders without horizontal overflow', 'document.documentElement.scrollWidth <= window.innerWidth', async () => {
      await driver.manage().window().setRect({ width: 390, height: 844 });
      await dashboard.navigateTo('Text-Sign');
      await tts.waitUntilLoaded();
      const overflow = await driver.executeScript('return document.documentElement.scrollWidth > window.innerWidth;');
      await driver.manage().window().setRect({ width: 1280, height: 800 });
      assert.equal(overflow, false, 'Horizontal overflow detected at 390px phone width');
      return 'Zero horizontal overflow at 390x844 mobile viewport';
    });

    // --- MODULE 6: PROFILE / SETTINGS & EMERGENCY SOS (4) ---
    await runCase('TC-SEL-025', 'Profile', 'Configure Emergency SOS Contact (+919876543210) in Profile & Settings', 'Saves E.164 phone number and displays confirmation', async () => {
      await dashboard.navigateTo('Profile & Settings');
      await settings.waitUntilLoaded();
      await settings.saveEmergencyContact('QA Emergency', '+919876543210');
      return 'Emergency contact +919876543210 saved in Profile & Settings';
    });

    await runCase('TC-SEL-026', 'Profile', 'Enable Enlarge typography accessibility toggle and save preferences', 'Adds accessibility-large-text class to document.body and persists settings', async () => {
      await settings.toggleLargeText();
      const hasClass = await driver.executeScript("return document.body.classList.contains('accessibility-large-text');");
      assert.equal(hasClass, true);
      return 'Enlarge typography class active on document.body & preferences saved';
    });

    await runCase('TC-SEL-027', 'Emergency SOS', 'Generate [TEST] WhatsApp SOS draft for saved contact', 'Opens api.whatsapp.com/send with +919876543210 and [TEST] message', async () => {
      await dashboard.navigateTo('Emergency SOS');
      await sos.waitUntilLoaded();
      const urls = await sos.triggerWhatsAppDraft();
      assert.ok(urls.some((u) => u.includes('api.whatsapp.com/send') && u.includes('919876543210') && u.includes('TEST')));
      return `WhatsApp draft generated: ${urls[0]}`;
    });

    await runCase('TC-SEL-028', 'Emergency SOS', 'Add secondary emergency contact in SOS Recipient Contacts list', 'New contact appears in SOS recipient cards', async () => {
      await sos.addContact('Backup Contact', '+919111222333');
      await sos.waitForBodyContains('Backup Contact', 8000);
      return 'Backup Contact (+919111222333) added to SOS list';
    });

    // --- MODULE 7: LOGOUT & SESSION GUARD (2) ---
    await runCase('TC-SEL-029', 'Logout', 'Logout clears authToken and redirects cleanly to Login view', 'localStorage authToken removed and Welcome Back visible', async () => {
      await dashboard.logout();
      const token = await driver.executeScript("return localStorage.getItem('authToken');");
      assert.equal(token, null);
      return 'Logout cleared authToken and returned to Login';
    });

    await runCase('TC-SEL-030', 'Logout', 'Protected hash route (#sign-to-text) blocks unauthenticated access after logout', 'Unauthenticated session stays on Login view', async () => {
      await driver.get(`${BASE_URL}/#sign-to-text`);
      await auth.waitUntilReady();
      const txt = await auth.bodyText();
      assert.match(txt, /Welcome Back/i);
      return 'Protected route remained gated behind Login after logout';
    });

    await extendSeleniumCases({
      driver,
      BASE_URL,
      auth,
      dashboard,
      stt,
      tts,
      sos,
      settings,
      runCase,
      ISL_H_JPG,
      ASL_L_JPG,
      BLANK_PNG,
      REPO_ROOT,
      testPass,
      extraEmails
    });
  } finally {
    await driver.quit();
    await cleanupTestUser(testEmail);
    for (const em of extraEmails) await cleanupTestUser(em);
  }

  saveSuiteResults('selenium', 'Selenium E2E (SignVision AI Vi v3)', results, { baseUrl: BASE_URL });
  const xlsxPath = await writeSuiteWorkbook(
    'Selenium_Report.xlsx',
    `SignVision AI Vi v3 — Selenium E2E Report (${results.length} Tests)`,
    'Selenium E2E',
    results
  );
  const htmlPath = writeHtmlReport('Selenium_Report.html', 'SignVision AI Vi v3 — Selenium E2E Report', [
    { label: 'Selenium E2E', results }
  ]);
  const passed = results.filter((r) => r.status === 'Passed').length;
  const failed = results.length - passed;
  const suiteDurationMs = Date.now() - suiteStartedAt;
  writeGithubStepSummary(
    formatStandardSuiteSummary({
      title: 'Selenium End-to-End Test Suite — 100 Cases',
      results,
      durationMs: suiteDurationMs
    })
  );
  console.log(`\nSelenium Suite Complete: ${results.length} Total | ${passed} Passed | ${failed} Failed (${suiteDurationMs} ms)`);
  console.log(`Excel: ${xlsxPath}`);
  console.log(`HTML : ${htmlPath}`);
  if (failed > 0) process.exitCode = 1;
  return results;
}

async function runSeleniumSmoke() {
  const driver = await createDriver();
  const auth = new AuthPage(driver, BASE_URL);
  const dashboard = new DashboardPage(driver, BASE_URL);
  const stt = new SignToTextPage(driver, BASE_URL);
  const testEmail = `sel_smoke_${Date.now()}@signvision.local`;
  const testPass = 'DemoPassword123!';
  const results = [];

  async function runCase(id, module, description, expectedResult, fn) {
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
      let screenshotPath = null;
      try {
        screenshotPath = await auth.captureScreenshot(id);
      } catch {
        // Ignore screenshot failure if browser exited
      }
      results.push(
        createRecord({
          id,
          module,
          description,
          expectedResult,
          actualResult: err.message || String(err),
          status: 'Failed',
          executionTimeMs: Date.now() - started,
          screenshotPath
        })
      );
      console.log(`  [FAIL] ${id} (${module}) - ${err.message}`);
    }
  }

  try {
    await runCase('TC-SEL-SMK-01', 'Login', 'Open built web app cleanly without legacy Ready banner', 'Welcome Back visible and Ready banner absent', async () => {
      await auth.open('/');
      await auth.waitUntilReady();
      const body = await auth.bodyText();
      assert.equal(/Backend & models ready/i.test(body), false, 'Legacy Ready banner must not appear');
      return 'Login view rendered cleanly';
    });

    await runCase('TC-SEL-SMK-02', 'Registration', 'Register fresh General Public user and load Home Dashboard', 'Home Dashboard renders without Universal Study Hub', async () => {
      await auth.register({
        name: 'Selenium Smoke User',
        email: testEmail,
        password: testPass,
        confirmPassword: testPass,
        userType: 'public_user'
      });
      await dashboard.waitUntilLoaded('Selenium Smoke User');
      const txt = await dashboard.bodyText();
      assert.match(txt, /Sign to Text/i);
      assert.equal(/Universal Study Hub/i.test(txt), false, 'Universal Study Hub must remain removed');
      return `Registered ${testEmail} and loaded Dashboard`;
    });

    await runCase('TC-SEL-SMK-03', 'Sign-to-Text', 'Verify real ISL (H.jpg) and ASL (L.jpg) browser predictions', 'Uploads predict H (ISL) and L (ASL) into transcript', async () => {
      await dashboard.navigateTo('Open Camera');
      await stt.waitUntilLoaded();
      await stt.selectLanguage('ISL');
      await stt.uploadSignImage(ISL_H_JPG);
      await stt.waitForBodyContains('ISL detected "H"', 15000);
      await stt.selectLanguage('ASL');
      await stt.uploadSignImage(ASL_L_JPG);
      await stt.waitForBodyContains('ASL detected "L"', 15000);
      const val = await stt.getTranscriptValue();
      assert.ok(val.includes('H') && val.includes('L'), `Expected transcript to contain H and L, got "${val}"`);
      return `Verified browser ISL H + ASL L predictions ("${val}")`;
    });

    await runCase('TC-SEL-SMK-04', 'Logout', 'Logout clears authToken and returns to Login', 'authToken cleared and Welcome Back visible', async () => {
      await dashboard.logout();
      const token = await driver.executeScript("return localStorage.getItem('authToken');");
      assert.equal(token, null);
      return 'Logout cleared authToken cleanly';
    });
  } finally {
    await driver.quit();
    await cleanupTestUser(testEmail);
  }

  const htmlPath = writeHtmlReport('Selenium_Smoke_Report.html', 'SignVision AI — Selenium Core Smoke Report', [
    { label: 'Selenium Core Smoke', results }
  ]);
  const passed = results.filter((r) => r.status === 'Passed').length;
  const failed = results.length - passed;
  console.log(`\nSelenium Smoke Complete: ${results.length} Total | ${passed} Passed | ${failed} Failed`);
  console.log(`HTML : ${htmlPath}`);
  if (failed > 0) {
    process.exitCode = 1;
  }
  return results;
}

if (require.main === module) {
  const entry = process.argv.includes('--smoke') ? runSeleniumSmoke : runSeleniumSuite;
  entry().catch((err) => {
    console.error('Selenium runner fatal error:', err);
    process.exit(1);
  });
}

module.exports = { runSeleniumSuite, runSeleniumSmoke };
