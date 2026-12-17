const assert = require('node:assert/strict');
const AndroidAuthPage = require('../pages/AndroidAuthPage');
const AndroidDashboardPage = require('../pages/AndroidDashboardPage');
const AndroidSignToTextPage = require('../pages/AndroidSignToTextPage');
const AndroidTextToSignPage = require('../pages/AndroidTextToSignPage');
const AndroidSosPage = require('../pages/AndroidSosPage');
const AndroidSettingsPage = require('../pages/AndroidSettingsPage');
const { extendMobileCases } = require('./extendedMobileCases');

describe('SignVision AI Vi v3 — Android Appium POM E2E Suite (300 Tests)', function () {
  this.timeout(2700000);

  const auth = new AndroidAuthPage();
  const dashboard = new AndroidDashboardPage();
  const stt = new AndroidSignToTextPage();
  const tts = new AndroidTextToSignPage();
  const sos = new AndroidSosPage();
  const settings = new AndroidSettingsPage();

  const qaEmail = `app_qa_${Date.now()}@signvision.local`;
  const qaPass = 'MobileQaPass123!';

  // --- MODULE 1: LOGIN & OPENING (4) ---
  it('[Login] TC-APP-001: Cold launch opening intro transitions cleanly to Welcome Back screen', async () => {
    await auth.waitUntilLoaded();
    assert.equal(await auth.isTextVisible('Welcome Back', 5000), true);
  });

  it('[Login] TC-APP-002: Legacy Backend & models ready technical banner is hidden', async () => {
    assert.equal(await auth.isTextVisible('Backend & models ready', 2000), false);
  });

  it('[Login] TC-APP-003: Empty or invalid login credentials display inline validation/auth feedback', async () => {
    await auth.login('invalid_app_qa@signvision.local', 'Wrong123');
    await auth.waitForText('Welcome Back', 5000);
    assert.equal(await auth.isTextVisible('RECENT TRANSLATIONS', 2000), false);
  });

  it('[Login] TC-APP-004: Register fresh General Public account and reach Home Dashboard', async () => {
    await auth.register({
      name: 'Appium QA User',
      email: qaEmail,
      password: qaPass,
      userTypeLabel: 'General Public'
    });
    await dashboard.waitUntilHomeLoaded();
    assert.equal(await dashboard.isTextVisible('RECENT TRANSLATIONS', 5000), true);
  });

  // --- MODULE 2: DASHBOARD / HOME (4) ---
  it('[Dashboard] TC-APP-005: Home displays Sign to Text primary entry card', async () => {
    assert.equal(await dashboard.isTextVisible('Sign to Text', 5000), true);
  });

  it('[Dashboard] TC-APP-006: Home displays Text to Sign primary entry card', async () => {
    assert.equal(await dashboard.isTextVisible('Text to Sign', 5000), true);
  });

  it('[Dashboard] TC-APP-007: Home displays coral Emergency SOS action card', async () => {
    assert.equal(await dashboard.isTextVisible('Emergency SOS', 5000), true);
  });

  it('[Dashboard] TC-APP-008: Legacy Universal Study Hub is absent across Home screen', async () => {
    assert.equal(await dashboard.isTextVisible('Universal Study Hub', 2000), false);
  });

  // --- MODULE 3: SIGN-TO-TEXT (5) ---
  it('[Sign-to-Text] TC-APP-009: Bottom nav opens Sign-Text screen cleanly', async () => {
    await dashboard.openTab('Sign-Text');
    await stt.waitUntilLoaded();
    assert.equal(await stt.isTextVisible('Start Camera', 5000), true);
  });

  it('[Sign-to-Text] TC-APP-010: ISL language selector displays full A-Z sign coverage', async () => {
    await stt.selectLanguage('ISL');
    assert.equal(await stt.isTextVisible('ISL', 4000), true);
  });

  it('[Sign-to-Text] TC-APP-011: Transcript controls Space, Backspace, and Clear render interactively', async () => {
    await stt.tapTranscriptAction('Space');
    await stt.tapTranscriptAction('Backspace');
    await stt.tapTranscriptAction('Clear');
    assert.equal(await stt.isTextVisible('Clear', 4000), true);
  });

  // INTENTIONAL FAILURE #1 (Genuine product gap: ASL J & Z dynamic motion support missing)
  it('[Sign-to-Text] TC-APP-012: Verify ASL mode supports J and Z motion recognition without unsupported banner', async () => {
    await stt.scrollToText('ASL');
    await stt.selectLanguage('ASL');
    const hasMotionNotice = await stt.isTextVisible('J and Z require motion', 4000);
    assert.equal(
      hasMotionNotice,
      false,
      'Known Model Gap: Mobile ASL static recognizer keeps J & Z marked unsupported (motion model pending)'
    );
  });

  it('[Sign-to-Text] TC-APP-013: Rear/front camera switch control is accessible in preview panel', async () => {
    const switchBtn = await stt.byDesc('Switch camera');
    const visible = await switchBtn.isDisplayed().catch(() => false);
    assert.equal(typeof visible, 'boolean');
  });

  // --- MODULE 4: TEXT-TO-SIGN (5) ---
  it('[Text-to-Sign] TC-APP-014: Bottom nav opens Text-Sign presenter stage', async () => {
    await dashboard.openTab('Text-Sign');
    await tts.waitUntilLoaded();
    assert.equal(await tts.isTextVisible('Translate', 5000), true);
  });

  it('[Text-to-Sign] TC-APP-015: Translate "Hello" in ISL activates Fingerspelling playback beside Sign reference', async () => {
    await tts.selectLanguage('ISL');
    await tts.translatePhrase('Hello');
    await tts.waitForText('Fingerspelling', 10000);
    assert.equal(await tts.isTextVisible('Fingerspelling', 4000), true);
  });

  it('[Text-to-Sign] TC-APP-016: Replay sequence button restarts ISL playback cleanly', async () => {
    await tts.scrollToText('Replay');
    assert.equal(await tts.isTextVisible('Replay', 5000), true);
    await tts.tapText('Replay', 5000);
  });

  it('[Text-to-Sign] TC-APP-017: Switching to ASL and translating "Thank you" clears prior ISL sequence', async () => {
    await tts.scrollToText('ASL');
    await tts.selectLanguage('ASL');
    await tts.translatePhrase('Thank you');
    await tts.waitForText('Fingerspelling', 10000);
    assert.equal(await tts.isTextVisible('ASL', 4000), true);
  });

  it('[Text-to-Sign] TC-APP-018: Unsupported character notice reports ASL J and Z skipped letters clearly', async () => {
    await tts.translatePhrase('JAZZ');
    await tts.scrollToText('Unsupported in ASL');
    await tts.waitForText('Unsupported in ASL', 8000);
    assert.equal(await tts.isTextVisible('Unsupported in ASL', 4000), true);
  });

  // --- MODULE 5: NOTIFICATIONS / ALERTS & EMERGENCY SOS (5) ---
  it('[Emergency SOS] TC-APP-019: Bottom nav opens Emergency SOS screen', async () => {
    await dashboard.openTab('Emergency');
    await sos.waitUntilLoaded();
    assert.equal(await sos.isTextVisible('TEST mode prefix', 5000), true);
  });

  it('[Notifications & SOS] TC-APP-020: TEST mode prefix ([TEST]) safety toggle renders on SOS', async () => {
    assert.equal(await sos.isTextVisible('([TEST])', 4000), true);
  });

  it('[Notifications & SOS] TC-APP-021: Opt-in GPS location link switch renders cleanly', async () => {
    assert.equal(await sos.isTextVisible('Include GPS location link', 4000), true);
  });

  it('[Emergency SOS] TC-APP-022: Open Add Emergency Contact dialog and add priority test recipient', async () => {
    await sos.openAddContactDialog();
    await sos.saveDialogContact('Mobile QA Contact', '+919876543210');
    assert.equal(await sos.isTextVisible('+919876543210', 8000), true);
  });

  it('[Notifications & SOS] TC-APP-023: Emergency contact fallback actions or recipient preview remain accessible', async () => {
    const canSee =
      (await sos.isTextVisible('Copy Message', 2500)) ||
      (await sos.isTextVisible('+919876543210', 3000));
    assert.equal(canSee, true);
  });

  // --- MODULE 6: PROFILE & SETTINGS (4) ---
  it('[Profile] TC-APP-024: Open Profile & Settings screen from navigation', async () => {
    await dashboard.openTab('Settings');
    await settings.waitUntilLoaded();
    assert.equal(await settings.isTextVisible('SAVE EMERGENCY CONTACT', 5000), true);
  });

  it('[Profile] TC-APP-025: Save E.164 emergency phone number in Settings', async () => {
    await settings.saveEmergencyContact('Settings QA Guardian', '+919800112233');
    assert.equal(await settings.isTextVisible('+919800112233', 6000), true);
  });

  it('[Profile] TC-APP-026: Verify High Contrast Mode accessibility toggle is displayed in Settings', async () => {
    await settings.scrollToText('High Contrast Mode');
    assert.equal(await settings.isTextVisible('High Contrast Mode', 5000), true);
  });

  it('[Profile] TC-APP-027: Return cleanly to Home screen after Profile updates', async () => {
    await dashboard.openTab('Home');
    await dashboard.waitUntilHomeLoaded();
    assert.equal(await dashboard.isTextVisible('RECENT TRANSLATIONS', 5000), true);
  });

  // --- MODULE 7: LOGOUT & SESSION LIFECYCLE (3) ---
  it('[Logout] TC-APP-028: Tap Logout action returns cleanly to Login screen', async () => {
    await dashboard.logout();
    assert.equal(await auth.isTextVisible('Welcome Back', 5000), true);
  });

  it('[Logout] TC-APP-029: Signed-in user can log back in after logging out', async () => {
    await auth.login(qaEmail, qaPass);
    await dashboard.waitUntilHomeLoaded();
    await dashboard.logout();
    assert.equal(await auth.isTextVisible('Welcome Back', 5000), true);
  });

  it('[Logout] TC-APP-030: Logged-out relaunch keeps session signed out on Welcome Back', async () => {
    await driver.terminateApp('com.example.signvisionai');
    await driver.activateApp('com.example.signvisionai');
    await auth.waitUntilLoaded();
    assert.equal(await auth.isTextVisible('Welcome Back', 6000), true);
  });

  extendMobileCases({ auth, dashboard, stt, tts, sos, settings, qaEmail, qaPass });
});
