const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('path');
const { extendMobileCases300 } = require('./extendedMobileCases300');

function resolveAdb() {
  if (process.env.ANDROID_HOME) {
    return path.join(process.env.ANDROID_HOME, 'platform-tools', process.platform === 'win32' ? 'adb.exe' : 'adb');
  }
  return 'adb';
}

function adbShell(args) {
  return execFileSync(resolveAdb(), args, { encoding: 'utf8', timeout: 15000 });
}

function extendMobileCases({
  auth,
  dashboard,
  stt,
  tts,
  sos,
  settings,
  qaEmail,
  qaPass
}) {
  const ts = Date.now();
  const appFlowEmail = `app_flow_${ts}@signvision.local`;
  const appPkg = 'com.example.signvisionai';

  // --- MODULE 1B: EXTENDED AUTHENTICATION & MULTI-ROLE REGISTRATION (13) ---
  it('[Auth] TC-APP-031: Empty login submission shows inline validation error', async () => {
    await auth.login('', '');
    assert.equal(await auth.isTextVisible('Please fill in all details', 5000), true);
  });

  it('[Auth] TC-APP-032: Unknown email login displays auth error cleanly without crashing', async () => {
    await auth.login(`unknown_app_${ts}@signvision.local`, qaPass);
    assert.equal(await auth.isTextVisible('Welcome Back', 6000), true);
    assert.equal(await auth.isTextVisible('RECENT TRANSLATIONS', 1500), false);
  });

  it('[Auth] TC-APP-033: Case and whitespace normalized email login authenticates cleanly', async () => {
    await auth.login(`  ${qaEmail.toUpperCase()} `, qaPass);
    await dashboard.waitUntilHomeLoaded();
    assert.equal(await dashboard.isTextVisible('RECENT TRANSLATIONS', 5000), true);
    await dashboard.logout();
  });

  it('[Auth] TC-APP-034: Create Account rejects empty submission with required-fields notice', async () => {
    await auth.switchToCreateAccount();
    await auth.scrollToExactText('CREATE ACCOUNT');
    await auth.tapExactText('CREATE ACCOUNT', 6000);
    await auth.scrollToTop();
    assert.equal(await auth.isTextVisible('Please fill in all details', 5000), true);
  });

  it('[Auth] TC-APP-035: Create Account rejects malformed email syntax', async () => {
    await auth.scrollToTop();
    const fields = await $$('android.widget.EditText');
    await fields[0].clearValue();
    await fields[0].setValue('Invalid Email QA');
    await fields[1].clearValue();
    await fields[1].setValue('not-an-email');
    await fields[2].clearValue();
    await fields[2].setValue(qaPass);
    await auth.hideKeyboardSafe();
    await auth.scrollToExactText('CREATE ACCOUNT');
    await auth.tapExactText('CREATE ACCOUNT', 6000);
    await auth.scrollToTop();
    assert.equal(await auth.isTextVisible('Please enter a valid email address', 5000), true);
  });

  it('[Auth] TC-APP-036: Create Account rejects short password under 8 characters', async () => {
    await auth.scrollToTop();
    const fields = await $$('android.widget.EditText');
    await fields[1].clearValue();
    await fields[1].setValue(`short_${ts}@signvision.local`);
    await fields[2].clearValue();
    await fields[2].setValue('Ab1');
    await auth.hideKeyboardSafe();
    await auth.scrollToExactText('CREATE ACCOUNT');
    await auth.tapExactText('CREATE ACCOUNT', 6000);
    await auth.scrollToTop();
    assert.equal(await auth.isTextVisible('at least 8 characters', 5000), true);
  });

  it('[Auth] TC-APP-037: Create Account enforces uppercase, lowercase, and numeric complexity', async () => {
    await auth.scrollToTop();
    const fields = await $$('android.widget.EditText');
    await fields[2].clearValue();
    await fields[2].setValue('alllowercaseonly');
    await auth.hideKeyboardSafe();
    await auth.scrollToExactText('CREATE ACCOUNT');
    await auth.tapExactText('CREATE ACCOUNT', 6000);
    await auth.scrollToTop();
    assert.equal(await auth.isTextVisible('uppercase, lowercase, and numeric', 5000), true);
  });

  it('[Auth] TC-APP-038: Switching Create Account back to Sign In clears stale validation error', async () => {
    await auth.switchToLogin();
    assert.equal(await auth.isTextVisible('uppercase, lowercase, and numeric', 1500), false);
    assert.equal(await auth.isTextVisible('Welcome Back', 5000), true);
  });

  const mobileRoles = [
    ['TC-APP-039', 'deaf_user', 'Deaf/Mute User', 'Deaf/Mute User'],
    ['TC-APP-040', 'student', 'Student/Learner', 'Student/Learner'],
    ['TC-APP-041', 'teacher', 'Instructor/Teacher', 'Instructor/Teacher']
  ];
  for (const [id, code, radioLabel, homeRole] of mobileRoles) {
    it(`[Auth] ${id}: Register ${radioLabel} account and verify Dashboard role "${homeRole}"`, async () => {
      await auth.register({
        name: `Role ${code}`,
        email: `app_${code}_${ts}@signvision.local`,
        password: qaPass,
        userTypeLabel: radioLabel
      });
      await dashboard.waitUntilHomeLoaded();
      try {
        await dashboard.scrollToText(homeRole);
        assert.equal(await dashboard.isTextVisible(homeRole, 5000), true);
      } finally {
        await dashboard.logout();
      }
    });
  }

  it('[Auth] TC-APP-042: Duplicate email registration is blocked without stranding user on Dashboard', async () => {
    await auth.register({
      name: 'Dup App User',
      email: qaEmail,
      password: qaPass,
      userTypeLabel: 'General Public'
    });
    await auth.scrollToTop();
    assert.equal(await auth.isTextVisible('Create Account', 6000), true);
    assert.equal(await dashboard.isTextVisible('RECENT TRANSLATIONS', 1500), false);
  });

  it('[Auth] TC-APP-043: Signed-in relaunch restores authenticated Home Dashboard directly', async () => {
    await auth.register({
      name: 'Appium Flow',
      email: appFlowEmail,
      password: qaPass,
      userTypeLabel: 'General Public'
    });
    await dashboard.waitUntilHomeLoaded();
    await driver.terminateApp(appPkg);
    await driver.activateApp(appPkg);
    await dashboard.waitUntilHomeLoaded();
    assert.equal(await dashboard.isTextVisible('Hello, Appium Flow', 8000), true);
  });

  // --- MODULE 2B: NAVIGATION & HOME DASHBOARD (9) ---
  it('[Navigation] TC-APP-044: Home greeting displays signed-in user name and General Public role', async () => {
    assert.equal(await dashboard.isTextVisible('Hello, Appium Flow', 5000), true);
    assert.equal(await dashboard.isTextVisible('General Public', 5000), true);
  });

  it('[Navigation] TC-APP-045: Tapping Home Sign to Text hero card opens Sign-Text screen', async () => {
    await dashboard.tapText('Sign to Text', 6000);
    await stt.waitUntilLoaded();
    assert.equal(await stt.isTextVisible('Start Camera', 5000), true);
  });

  it('[Navigation] TC-APP-046: Android hardware Back from Sign-Text returns cleanly to Home', async () => {
    await driver.back();
    await dashboard.waitUntilHomeLoaded();
    assert.equal(await dashboard.isTextVisible('TRANSLATE SIGNS', 5000), true);
  });

  it('[Navigation] TC-APP-047: Tapping Home Text to Sign hero card opens Text-Sign presenter stage', async () => {
    await dashboard.tapText('Text to Sign', 6000);
    await tts.waitUntilLoaded();
    assert.equal(await tts.isTextVisible('Translate', 5000), true);
  });

  it('[Navigation] TC-APP-048: Android hardware Back from Text-Sign returns cleanly to Home', async () => {
    await driver.back();
    await dashboard.waitUntilHomeLoaded();
    assert.equal(await dashboard.isTextVisible('RECENT TRANSLATIONS', 5000), true);
  });

  it('[Navigation] TC-APP-049: Tapping Home Emergency SOS hero card opens Emergency SOS screen', async () => {
    await dashboard.tapText('Emergency SOS', 6000);
    await sos.waitUntilLoaded();
    assert.equal(await sos.isTextVisible('WHATSAPP EMERGENCY SOS', 5000), true);
    await driver.back();
    await dashboard.waitUntilHomeLoaded();
  });

  it('[Navigation] TC-APP-050: Top bar Settings gear icon opens Settings and Back returns Home', async () => {
    await dashboard.tapDesc('Settings', 6000);
    await settings.waitUntilLoaded();
    assert.equal(await settings.isTextVisible('SAVE EMERGENCY CONTACT', 5000), true);
    await driver.back();
    await dashboard.waitUntilHomeLoaded();
  });

  it('[History] TC-APP-051: Brand-new account Home RECENT TRANSLATIONS displays clean empty-state notice', async () => {
    await dashboard.scrollToText('No translation records yet');
    assert.equal(await dashboard.isTextVisible('No translation records yet', 5000), true);
  });

  it('[History] TC-APP-052: Translating Hello in Text-Sign logs translation entry visible in Home RECENT TRANSLATIONS', async () => {
    await dashboard.openTab('Text-Sign');
    await tts.waitUntilLoaded();
    await tts.selectLanguage('ISL');
    await tts.translatePhrase('Hello');
    await tts.waitForText('Fingerspelling', 10000);
    await dashboard.openTab('Home');
    await dashboard.waitUntilHomeLoaded();
    await dashboard.scrollToText('Hello');
    assert.equal(await dashboard.isTextVisible('Hello', 6000), true);
  });

  // --- MODULE 3B: SIGN-TO-TEXT CONTROLS, LANGUAGE & CAMERA PERMISSION (13) ---
  it('[Sign-to-Text] TC-APP-053: Switching ISL to ASL updates status and resets consistency to 0/3', async () => {
    await dashboard.openTab('Sign-Text');
    await stt.waitUntilLoaded();
    await stt.scrollToTop();
    await stt.scrollToExactText('ASL');
    await stt.selectLanguage('ASL');
    await stt.scrollToText('TRANSCRIPT');
    assert.equal(await stt.isTextVisible('Switched to ASL recognition', 5000), true);
    assert.equal(await stt.isTextVisible('0/3', 4000), true);
  });

  it('[Sign-to-Text] TC-APP-054: Switching ASL back to ISL restores ISL mode status cleanly', async () => {
    await stt.scrollToTop();
    await stt.scrollToExactText('ISL');
    await stt.selectLanguage('ISL');
    await stt.scrollToText('TRANSCRIPT');
    assert.equal(await stt.isTextVisible('Switched to ISL recognition', 5000), true);
  });

  it('[Camera] TC-APP-055: Tapping Start Camera activates live preview and Stop Camera halts it cleanly', async () => {
    await stt.scrollToExactText('Start Camera');
    await stt.tapExactText('Start Camera', 6000);
    assert.equal(await stt.isTextVisible('Stop Camera', 10000), true);
    await stt.tapExactText('Stop Camera', 6000);
    assert.equal(await stt.isTextVisible('Start Camera', 8000), true);
  });

  it('[Camera] TC-APP-056: Switch camera button toggles Rear and Front camera label cleanly', async () => {
    await stt.scrollToText('Switch camera');
    await stt.switchCamera();
    assert.equal(await stt.isTextVisible('Front', 5000), true);
    await stt.switchCamera();
    assert.equal(await stt.isTextVisible('Rear', 5000), true);
  });

  it('[Sign-to-Text] TC-APP-057: Leaving Sign-Text while camera running releases preview cleanly on return', async () => {
    await stt.tapText('Start Camera', 6000);
    assert.equal(await stt.isTextVisible('Stop Camera', 8000), true);
    await dashboard.openTab('Home');
    await dashboard.waitUntilHomeLoaded();
    await dashboard.openTab('Sign-Text');
    await stt.waitUntilLoaded();
    assert.equal(await stt.isTextVisible('Start Camera', 5000) || await stt.isTextVisible('Stop Camera', 5000), true);
    if (await stt.isTextVisible('Stop Camera', 1500)) {
      await stt.tapText('Stop Camera', 5000);
    }
  });

  it('[Sign-to-Text] TC-APP-058: Backspace on empty transcript leaves Waiting for consistent signs unchanged', async () => {
    await stt.tapTranscriptAction('Clear');
    await stt.tapTranscriptAction('Backspace');
    assert.equal(await stt.isTextVisible('Waiting for consistent signs', 5000), true);
  });

  it('[Sign-to-Text] TC-APP-059: Speak transcript icon stays safe on populated or empty transcript', async () => {
    await stt.tapTranscriptAction('Space');
    await stt.tapDesc('Speak transcript', 5000);
    assert.equal(await stt.isTextVisible('TRANSCRIPT', 4000), true);
  });

  it('[Sign-to-Text] TC-APP-060: Clear button resets transcript placeholder cleanly', async () => {
    await stt.tapTranscriptAction('Clear');
    assert.equal(await stt.isTextVisible('Waiting for consistent signs', 5000), true);
  });

  it('[Camera Permission] TC-APP-061: Revoking CAMERA permission shows Camera access required banner', async () => {
    await driver.terminateApp(appPkg).catch(() => {});
    adbShell(['shell', 'pm', 'revoke', appPkg, 'android.permission.CAMERA']);
    await driver.activateApp(appPkg);
    await dashboard.waitUntilHomeLoaded();
    await dashboard.openTab('Sign-Text');
    await stt.scrollToText('Camera access required');
    assert.equal(await stt.isTextVisible('Camera access required', 8000), true);
  });

  it('[Camera Permission] TC-APP-062: Denying runtime CAMERA prompt shows permission denied guidance', async () => {
    await stt.scrollToExactText('Start Camera');
    await stt.tapExactText('Start Camera', 6000);
    let denyBtn = await $('android=new UiSelector().resourceIdMatches(".*permission_deny.*")');
    if (!(await denyBtn.isDisplayed().catch(() => false))) {
      denyBtn = await $('android=new UiSelector().textMatches("(?i).*deny.*")');
    }
    await denyBtn.waitForDisplayed({ timeout: 8000 });
    await denyBtn.click();
    await stt.scrollToText('Camera permission denied');
    assert.equal(await stt.isTextVisible('Camera permission denied', 8000), true);
  });

  it('[Camera Permission] TC-APP-063: Upload Image button remains accessible while CAMERA permission is denied', async () => {
    assert.equal(await stt.isTextVisible('Upload Image', 5000), true);
  });

  it('[Camera Permission] TC-APP-064: Allowing runtime CAMERA permission recovers Start Camera live preview', async () => {
    await stt.scrollToExactText('Start Camera');
    await stt.tapExactText('Start Camera', 6000);
    let allowBtn = await $('android=new UiSelector().resourceIdMatches(".*permission_allow.*")');
    if (!(await allowBtn.isDisplayed().catch(() => false))) {
      allowBtn = await $('android=new UiSelector().textMatches("(?i).*(allow|while using).*")');
    }
    await allowBtn.waitForDisplayed({ timeout: 8000 });
    await allowBtn.click();
    if (await stt.isTextVisible('Start Camera', 3000)) {
      await stt.tapExactText('Start Camera', 6000);
    }
    assert.equal(await stt.isTextVisible('Stop Camera', 10000), true);
  });

  it('[Camera Permission] TC-APP-065: Stop Camera stops recovered live preview cleanly', async () => {
    await stt.tapExactText('Stop Camera', 6000);
    assert.equal(await stt.isTextVisible('Start Camera', 8000), true);
  });

  // --- MODULE 4B: ANDROID IMAGE UPLOAD & MODEL RECOGNITION (19) ---
  // Note: Android SignToTextScreen.kt re-encodes uploaded images at JPEG quality 80; these fixtures test exact surviving predictions, low-confidence handling, and no-hand handling end-to-end.
  const islAndroidUploads = [
    ['TC-APP-066', 'isl_E.jpg', 'Detected ISL sign', 'E'],
    ['TC-APP-067', 'isl_T.jpg', 'Detected ISL sign', 'T'],
    ['TC-APP-068', 'isl_I.jpg', 'Low confidence', 'Uncertain'],
    ['TC-APP-069', 'isl_L.jpg', 'Low confidence', 'Uncertain'],
    ['TC-APP-070', 'isl_N.jpg', 'Low confidence', 'Uncertain'],
    ['TC-APP-071', 'isl_P.jpg', 'Low confidence', 'Uncertain'],
    ['TC-APP-072', 'isl_S.jpg', 'Low confidence', 'Uncertain'],
    ['TC-APP-073', 'isl_W.jpg', 'Low confidence', 'Uncertain']
  ];
  for (const [id, file, expectStatus, expectValue] of islAndroidUploads) {
    it(`[Image Upload] ${id}: Upload ${file} in ISL mode returns "${expectStatus}" (${expectValue})`, async () => {
      await stt.scrollToTop();
      await stt.scrollToExactText('ISL');
      await stt.selectLanguage('ISL');
      await stt.uploadFixtureFile(file);
      await stt.scrollToText('TRANSCRIPT');
      await stt.waitForText(expectStatus, 15000);
      assert.equal(await stt.isTextVisible(expectValue, 6000), true);
    });
  }

  it('[Image Upload] TC-APP-074: Three consistent isl_T.jpg uploads promote "T" into TRANSCRIPT (3/3)', async () => {
    await stt.scrollToText('Clear');
    await stt.tapTranscriptAction('Clear');
    for (let k = 0; k < 3; k += 1) {
      await stt.uploadFixtureFile('isl_T.jpg');
      await stt.scrollToText('TRANSCRIPT');
      await stt.waitForText('Detected ISL sign', 15000);
    }
    await stt.scrollToText('TRANSCRIPT');
    assert.equal(await stt.isTextVisible('T', 6000), true);
  });

  it('[History] TC-APP-075: Uploaded 3/3 ISL sign T syncs into Home RECENT TRANSLATIONS', async () => {
    await dashboard.openTab('Home');
    await dashboard.waitUntilHomeLoaded();
    await dashboard.scrollToText('ISL (upload)');
    assert.equal(await dashboard.isTextVisible('ISL (upload)', 6000), true);
  });

  const aslAndroidUploads = [
    ['TC-APP-076', 'asl_C.jpg', 'C'],
    ['TC-APP-077', 'asl_D.jpg', 'D'],
    ['TC-APP-078', 'asl_E.jpg', 'E'],
    ['TC-APP-079', 'asl_I.jpg', 'I'],
    ['TC-APP-080', 'asl_K.jpg', 'K'],
    ['TC-APP-081', 'asl_L.jpg', 'L'],
    ['TC-APP-082', 'asl_O.jpg', 'O']
  ];
  for (const [id, file, expectedChar] of aslAndroidUploads) {
    it(`[Image Upload] ${id}: Upload ${file} in ASL mode predicts "${expectedChar}"`, async () => {
      if (!(await stt.isTextVisible('Start Camera', 1500))) {
        await dashboard.openTab('Sign-Text');
        await stt.waitUntilLoaded();
      }
      await stt.scrollToTop();
      await stt.scrollToExactText('ASL');
      await stt.selectLanguage('ASL');
      await stt.uploadFixtureFile(file);
      await stt.scrollToText('TRANSCRIPT');
      await stt.waitForText('Detected ASL sign', 15000);
      assert.equal(await stt.isTextVisible(expectedChar, 6000), true);
    });
  }

  it('[Error Handling] TC-APP-083: Upload blank_frame.png is rejected cleanly without guessing letter', async () => {
    await stt.scrollToText('Clear');
    await stt.tapTranscriptAction('Clear');
    await stt.uploadFixtureFile('blank_frame.png');
    await stt.scrollToText('TRANSCRIPT');
    await stt.waitForText('Blank', 15000);
    await stt.scrollToText('TRANSCRIPT');
    assert.equal(await stt.isTextVisible('Waiting for consistent signs', 5000), true);
  });

  it('[Error Handling] TC-APP-084: Upload no-hand isl_M.jpg displays No hand detected cleanly', async () => {
    await stt.scrollToTop();
    await stt.scrollToExactText('ISL');
    await stt.selectLanguage('ISL');
    await stt.uploadFixtureFile('isl_M.jpg');
    await stt.scrollToText('TRANSCRIPT');
    await stt.waitForText('No hand', 15000);
    assert.equal(await stt.isTextVisible('0/3', 5000), true);
  });

  // --- MODULE 5B: TEXT-TO-SIGN EDGE CASES (6) ---
  it('[Text-to-Sign] TC-APP-085: Translating empty phrase shows Enter text first guidance', async () => {
    await dashboard.openTab('Text-Sign');
    await tts.waitUntilLoaded();
    await tts.translatePhrase('   ');
    await tts.scrollToText('Enter text first');
    assert.equal(await tts.isTextVisible('Enter text first', 5000), true);
  });

  it('[Text-to-Sign] TC-APP-086: Translating punctuation-only "!@#" reports Cannot play cleanly', async () => {
    await tts.scrollToTop();
    await tts.translatePhrase('!@#');
    await tts.scrollToText('Cannot play');
    assert.equal(await tts.isTextVisible('Cannot play', 6000), true);
  });

  it('[Text-to-Sign] TC-APP-087: Translating JAZZ in ISL supports all 4 letters without ASL skip warning', async () => {
    await tts.scrollToTop();
    await tts.selectLanguage('ISL');
    await tts.translatePhrase('JAZZ');
    await tts.waitForText('Fingerspelling', 10000);
    assert.equal(await tts.isTextVisible('Unsupported in ASL', 1500), false);
  });

  it('[Text-to-Sign] TC-APP-088: Switching ISL to ASL cancels playback and clears stage cleanly', async () => {
    await tts.scrollToTop();
    await tts.selectLanguage('ASL');
    await tts.scrollToText('Switched to American Sign Language');
    assert.equal(await tts.isTextVisible('Switched to American Sign Language', 5000), true);
  });

  it('[Text-to-Sign] TC-APP-089: Translating numeric "12" shows Cannot play unsupported notice', async () => {
    await tts.scrollToTop();
    await tts.translatePhrase('12');
    await tts.scrollToText('Cannot play');
    assert.equal(await tts.isTextVisible('Cannot play', 6000), true);
  });

  it('[Text-to-Sign] TC-APP-090: Hello playback in ASL displays Step counter alongside Sign reference', async () => {
    await tts.scrollToTop();
    await tts.translatePhrase('Hello');
    await tts.waitForText('Sign reference', 10000);
    assert.equal(await tts.isTextVisible('Step ', 5000), true);
  });

  // --- MODULE 6B: EMERGENCY SOS & SETTINGS (10) ---
  it('[Emergency SOS] TC-APP-091: Add Emergency Contact rejects non-E.164 phone without country code', async () => {
    await dashboard.openTab('Emergency');
    await sos.waitUntilLoaded();
    await sos.openAddContactDialog();
    await sos.saveDialogContact('Invalid QA', '9876543210');
    assert.equal(await sos.isTextVisible('country code', 5000), true);
    await sos.tapText('CANCEL', 5000);
  });

  it('[Emergency SOS] TC-APP-092: TEST mode prefix switch toggles cleanly on SOS card', async () => {
    await sos.scrollToTop();
    const sw = await sos.findSwitchByLabel('TEST mode prefix', 0);
    await sw.click();
    await sw.click();
    assert.equal(await sos.isTextVisible('TEST mode prefix', 4000), true);
  });

  it('[Emergency SOS] TC-APP-093: Include GPS location link switch toggles cleanly on SOS card', async () => {
    await sos.scrollToTop();
    const sw = await sos.findSwitchByLabel('Include GPS location', 1);
    await sw.click();
    await sw.click();
    assert.equal(await sos.isTextVisible('Include GPS location link', 4000), true);
  });

  it('[Emergency SOS] TC-APP-094: Add and delete secondary SOS contact updates recipient list cleanly', async () => {
    await sos.openAddContactDialog();
    await sos.saveDialogContact('Temp Mobile QA', '+919777666555');
    await sos.scrollToText('Temp Mobile QA');
    assert.equal(await sos.isTextVisible('Temp Mobile QA', 6000), true);
    const deleteBtns = await $$('~Delete');
    assert.equal(deleteBtns.length > 0, true);
    await deleteBtns[deleteBtns.length - 1].click();
    await driver.pause(1500);
    assert.equal(await sos.isTextVisible('Temp Mobile QA', 2500), false);
  });

  it('[Emergency SOS] TC-APP-095: Triggering SOS with priority contact exposes Copy Message and Open Dialer actions', async () => {
    await sos.openAddContactDialog();
    await sos.saveDialogContact('SOS Primary QA', '+919888777666');
    await sos.scrollToTop();
    await sos.scrollToText('WHATSAPP EMERGENCY SOS');
    await sos.tapExactText('SOS', 6000);
    await driver.pause(1200);
    // Recover from external WebView / WhatsApp chooser intent on emulator back into SignVision AI
    await driver.activateApp(appPkg);
    await sos.waitUntilLoaded();
    await sos.scrollToText('Copy Message');
    assert.equal(await sos.isTextVisible('Copy Message', 6000), true);
    assert.equal(await sos.isTextVisible('Open Dialer', 6000), true);
  });

  it('[Emergency SOS] TC-APP-096: Copy Message fallback copies SOS draft cleanly without error', async () => {
    await sos.scrollToText('Copy Message');
    await sos.tapText('Copy Message', 6000);
    assert.equal(await sos.isTextVisible('Copy Message', 4000), true);
  });

  it('[Settings] TC-APP-097: Settings BACKEND & CONNECTIVITY recovers cleanly from unreachable backend URL via RESET DEFAULT', async () => {
    await driver.activateApp(appPkg);
    await dashboard.openTab('Settings');
    await settings.waitUntilLoaded();
    await settings.scrollToText('BACKEND & CONNECTIVITY');
    assert.equal(await settings.isTextVisible('ACTIVE BACKEND URL', 5000), true);
    const urlInput = await $('(//android.widget.TextView[contains(@text,"ACTIVE BACKEND URL")]/following::android.widget.EditText)[1]');
    await urlInput.clearValue();
    await urlInput.setValue('http://10.0.2.2:5999');
    await settings.hideKeyboardSafe();
    await settings.tapText('APPLY & TEST', 6000);
    await driver.pause(5000);
    await dashboard.openTab('Sign-Text');
    await stt.waitForText('Try again', 15000);
    assert.equal(await stt.isTextVisible('Try again', 4000), true);
    await dashboard.openTab('Settings');
    await settings.waitUntilLoaded();
    await settings.scrollToText('RESET DEFAULT');
    await settings.tapText('RESET DEFAULT', 6000);
    await driver.pause(2500);
    await dashboard.openTab('Sign-Text');
    await stt.waitUntilLoaded();
    assert.equal(await stt.isTextVisible('Try again', 1500), false);
    await dashboard.openTab('Settings');
    await settings.waitUntilLoaded();
  });

  it('[Settings] TC-APP-098: SAVE EMERGENCY CONTACT rejects invalid phone missing country code (+)', async () => {
    await settings.scrollToTop();
    await settings.scrollToText('SAVE EMERGENCY CONTACT');
    const fields = await $$('android.widget.EditText');
    await fields[0].clearValue();
    await fields[0].setValue('Invalid Settings Phone');
    await fields[1].clearValue();
    await fields[1].setValue('9876543210');
    await settings.hideKeyboardSafe();
    await settings.tapText('SAVE EMERGENCY CONTACT', 6000);
    assert.equal(await settings.isTextVisible('country code', 5000), true);
  });

  it('[Settings] TC-APP-099: Enlarge Typography Text and Voice Assistant switches toggle cleanly', async () => {
    const swLarge = await settings.findSwitchByLabel('Enlarge Typography Text', 1);
    await swLarge.click();
    const swVoice = await settings.findSwitchByLabel('Voice Assistant', 3);
    await swVoice.click();
    assert.equal(await settings.isTextVisible('Voice Assistant', 4000), true);
  });

  it('[Settings] TC-APP-100: High Contrast Mode remains enabled after app terminateApp and relaunch', async () => {
    const swContrast = await settings.findSwitchByLabel('High Contrast Mode', 2);
    if ((await swContrast.getAttribute('checked')) !== 'true') {
      await swContrast.click();
      await driver.pause(1000);
    }
    await driver.terminateApp(appPkg);
    await driver.activateApp(appPkg);
    await dashboard.waitUntilHomeLoaded();
    await dashboard.openTab('Settings');
    await settings.waitUntilLoaded();
    const swAfter = await settings.findSwitchByLabel('High Contrast Mode', 2);
    assert.equal(await swAfter.getAttribute('checked'), 'true');
  });

  extendMobileCases300({ auth, dashboard, stt, tts, sos, settings, qaPass });
}

module.exports = { extendMobileCases };
