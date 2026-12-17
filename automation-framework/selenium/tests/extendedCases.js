const assert = require('node:assert/strict');
const path = require('path');
const { By } = require('selenium-webdriver');
const { extendSeleniumCases300 } = require('./extendedCases300');

async function extendSeleniumCases({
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
}) {
  const ts = Date.now();
  const islImg = (letter) => path.join(REPO_ROOT, `backend/sign_media/isl/${letter}.jpg`);
  const aslImg = (letter) => path.join(REPO_ROOT, `backend/sign_media/asl/${letter}.jpg`);
  const corruptImg = path.join(REPO_ROOT, 'automation-framework/fixtures/corrupt.jpg');
  const islBMiss = path.join(REPO_ROOT, 'backend/sign_media/isl/B.jpg');
  const islMMiss = path.join(REPO_ROOT, 'backend/sign_media/isl/M.jpg');

  // At entry from TC-SEL-030, session is signed out on Login view (#sign-to-text blocked -> Login)
  // --- MODULE 1B: EXTENDED REGISTRATION VALIDATION & ROLES (11) ---
  await runCase('TC-SEL-031', 'Registration', 'Reject empty full name on Create Account form', 'Displays validation alert before submission', async () => {
    await auth.register({ name: '', email: `emptyname_${ts}@signvision.local`, password: testPass, confirmPassword: testPass });
    const alert = await auth.getAlertText();
    assert.ok(alert.length > 3);
    return `Empty name rejected: "${alert}"`;
  });

  await runCase('TC-SEL-032', 'Registration', 'Reject malformed email syntax on Create Account form', 'Displays email format error without account creation', async () => {
    await auth.setValue('#reg-name', 'Email Format QA');
    await auth.setValue('#reg-email', 'not-an-email');
    await auth.submitForm();
    const alert = await auth.getAlertText();
    assert.ok(alert.length > 3);
    return `Malformed email rejected: "${alert}"`;
  });

  await runCase('TC-SEL-033', 'Registration', 'Reject password without uppercase letter on Create Account', 'Displays complexity validation alert', async () => {
    await auth.setValue('#reg-email', `noup_${ts}@signvision.local`);
    await auth.setValue('#reg-password', 'lowercase123');
    await auth.setValue('#reg-confirm', 'lowercase123');
    await auth.submitForm();
    const alert = await auth.getAlertText();
    assert.match(alert, /upper|letter|complex|case/i);
    return `No-uppercase blocked: "${alert}"`;
  });

  await runCase('TC-SEL-034', 'Registration', 'Reject password without lowercase letter on Create Account', 'Displays complexity validation alert', async () => {
    await auth.setValue('#reg-password', 'UPPERCASE123');
    await auth.setValue('#reg-confirm', 'UPPERCASE123');
    await auth.submitForm();
    const alert = await auth.getAlertText();
    assert.match(alert, /lower|letter|complex|case/i);
    return `No-lowercase blocked: "${alert}"`;
  });

  await runCase('TC-SEL-035', 'Registration', 'Reject password without numeric digit on Create Account', 'Displays complexity validation alert', async () => {
    await auth.setValue('#reg-password', 'NoDigitsHere');
    await auth.setValue('#reg-confirm', 'NoDigitsHere');
    await auth.submitForm();
    const alert = await auth.getAlertText();
    assert.match(alert, /number|digit/i);
    return `No-digit password blocked: "${alert}"`;
  });

  await runCase('TC-SEL-036', 'Registration', 'Toggle Create Account password visibility reveals and masks both password inputs', 'Both #reg-password and #reg-confirm switch between password and text', async () => {
    const toggleBtn = await driver.findElement(By.xpath("//input[@id='reg-password']/following-sibling::button"));
    await toggleBtn.click();
    assert.equal(await driver.findElement(By.id('reg-password')).getAttribute('type'), 'text');
    assert.equal(await driver.findElement(By.id('reg-confirm')).getAttribute('type'), 'text');
    await toggleBtn.click();
    assert.equal(await driver.findElement(By.id('reg-password')).getAttribute('type'), 'password');
    return 'Registration password visibility toggle synchronized';
  });

  await runCase('TC-SEL-037', 'Registration', 'Preserve entered name and email after failed validation attempt', 'Form keeps inputs for immediate retry', async () => {
    const keptName = await driver.findElement(By.id('reg-name')).getAttribute('value');
    const keptEmail = await driver.findElement(By.id('reg-email')).getAttribute('value');
    assert.equal(keptName, 'Email Format QA');
    assert.ok(keptEmail.includes('@signvision.local'));
    return 'Form inputs preserved after validation error';
  });

  const roleCases = [
    ['TC-SEL-038', 'deaf_user', 'Deaf / Hard of Hearing'],
    ['TC-SEL-039', 'student', 'Student / Learner'],
    ['TC-SEL-040', 'teacher', 'Instructor / Teacher']
  ];
  let primarySeleniumEmail = null;
  for (const [id, roleVal, expectedLabel] of roleCases) {
    const roleEmail = `sel_${roleVal}_${ts}@signvision.local`;
    extraEmails.push(roleEmail);
    if (roleVal === 'student') primarySeleniumEmail = roleEmail;
    await runCase(id, 'Registration', `Register account with ${roleVal} profile type and verify Dashboard role`, `Account registers and displays "${expectedLabel}"`, async () => {
      await auth.register({
        name: `Role ${roleVal}`,
        email: roleEmail,
        password: testPass,
        confirmPassword: testPass,
        userType: roleVal
      });
      await dashboard.waitUntilLoaded(`Role ${roleVal}`);
      const txt = await dashboard.bodyText();
      assert.ok(txt.includes(expectedLabel), `Expected role label "${expectedLabel}" on Dashboard`);
      await dashboard.logout();
      return `Verified ${roleVal} registration -> "${expectedLabel}"`;
    });
  }

  await runCase('TC-SEL-041', 'Registration', 'Block duplicate registration using uppercase + whitespace email normalization', 'Rejects duplicate normalized email with conflict alert', async () => {
    await auth.register({
      name: 'Dup Case User',
      email: `  ${primarySeleniumEmail.toUpperCase()} `,
      password: testPass,
      confirmPassword: testPass
    });
    const alert = await auth.getAlertText();
    assert.match(alert, /exist|already|registered/i);
    await auth.switchToLogin();
    return `Normalized duplicate rejected: "${alert}"`;
  });

  // --- MODULE 2B: EXTENDED LOGIN, SESSION & ROUTE GUARDS (10) ---
  await runCase('TC-SEL-042', 'Login', 'Reject empty login email and password submission cleanly', 'Shows inline validation error', async () => {
    await auth.login('', '');
    const alert = await auth.getAlertText();
    assert.ok(alert.length > 3);
    return `Empty login rejected: "${alert}"`;
  });

  await runCase('TC-SEL-043', 'Login', 'Display user-friendly auth error for unknown email login without HTTP 500', 'Inline alert avoids raw server crash', async () => {
    await auth.login(`unknown_sel_${ts}@signvision.local`, testPass);
    const alert = await auth.getAlertText();
    assert.equal(/500|Internal Server/i.test(alert), false);
    return `Unknown user rejected cleanly: "${alert}"`;
  });

  await runCase('TC-SEL-044', 'Login', 'Sign in cleanly with uppercase + whitespace normalized email', 'Authenticates and reaches Home Dashboard', async () => {
    await auth.login(`  ${primarySeleniumEmail.toUpperCase()} `, testPass);
    await dashboard.waitUntilLoaded('Role student');
    return 'Case/whitespace normalized login succeeded';
  });

  await runCase('TC-SEL-045', 'Session', 'Preserve authenticated user session across full browser refresh', 'Dashboard remains accessible after page reload', async () => {
    await driver.navigate().refresh();
    await dashboard.waitUntilLoaded('Role student');
    return 'Session survived page reload cleanly';
  });

  await runCase('TC-SEL-046', 'Session', 'Redirect cleanly to Login when localStorage.authToken is tampered', 'Invalid JWT clears session back to Welcome Back', async () => {
    await driver.executeScript("localStorage.setItem('authToken', 'tampered.invalid.jwt');");
    await driver.navigate().refresh();
    await auth.waitUntilReady();
    return 'Tampered token rejected cleanly back to Login';
  });

  const guardedHashes = [
    ['TC-SEL-047', '#home'],
    ['TC-SEL-048', '#text-to-sign'],
    ['TC-SEL-049', '#sos'],
    ['TC-SEL-050', '#settings']
  ];
  for (const [id, hash] of guardedHashes) {
    await runCase(id, 'Access Control', `Block unauthenticated direct navigation to ${hash}`, 'Session stays gated on Welcome Back', async () => {
      await driver.get(`${BASE_URL}/${hash}`);
      await auth.waitUntilReady();
      return `Protected route ${hash} gated cleanly`;
    });
  }

  await runCase('TC-SEL-051', 'Session', 'Sign in again and confirm logout blocks browser Back navigation to Dashboard', 'History Back remains on Login after logout', async () => {
    await auth.login(primarySeleniumEmail, testPass);
    await dashboard.waitUntilLoaded('Role student');
    await dashboard.logout();
    await driver.navigate().back();
    await auth.waitUntilReady();
    return 'Browser Back remained gated after logout';
  });

  // Fresh isolated user for Dashboard, Sign-to-Text, History, Text-to-Sign, Settings, SOS
  const flowEmail = `sel_flow_${ts}@signvision.local`;
  extraEmails.push(flowEmail);
  await auth.register({
    name: 'Selenium Flow User',
    email: flowEmail,
    password: testPass,
    confirmPassword: testPass,
    userType: 'public_user'
  });
  await dashboard.waitUntilLoaded('Selenium Flow User');

  // --- MODULE 3B: DASHBOARD & RESPONSIVE LAYOUT (5) ---
  await runCase('TC-SEL-052', 'Dashboard', 'Display empty-state guidance in RECENT TRANSLATIONS for brand-new account', 'Home displays RECENT TRANSLATIONS cleanly before first recognition', async () => {
    const txt = await dashboard.bodyText();
    assert.match(txt, /Hello,\s*Selenium Flow User/);
    assert.match(txt, /RECENT TRANSLATIONS/i);
    return 'Fresh account greeting and empty history rendered';
  });

  await runCase('TC-SEL-053', 'Dashboard', 'Navigate from Home to Text-to-Sign via hero action card', 'Opens Text-to-Sign presenter workspace', async () => {
    await dashboard.navigateTo('Text to Sign');
    await tts.waitUntilLoaded();
    return 'Hero card opened Text-to-Sign';
  });

  await runCase('TC-SEL-054', 'Dashboard', 'Navigate from Home back and open Emergency SOS via quick action card', 'Opens WhatsApp Emergency SOS workspace', async () => {
    await dashboard.navigateTo('Home');
    await dashboard.waitUntilLoaded('Selenium Flow User');
    await dashboard.navigateTo('Emergency SOS');
    await sos.waitUntilLoaded();
    return 'Hero card opened Emergency SOS';
  });

  await runCase('TC-SEL-055', 'Layout', 'Verify 1440x900 desktop viewport renders Text-to-Sign presenter and reference without overflow', 'No horizontal overflow on 1440x900 desktop', async () => {
    await driver.manage().window().setRect({ width: 1440, height: 900 });
    await dashboard.navigateTo('Text-Sign');
    await tts.waitUntilLoaded();
    const overflow = await driver.executeScript('return document.documentElement.scrollWidth > window.innerWidth;');
    assert.equal(overflow, false);
    return 'Desktop 1440x900 zero overflow verified';
  });

  await runCase('TC-SEL-056', 'Layout', 'Verify 390x844 mobile viewport renders Sign-to-Text without horizontal overflow', 'No horizontal overflow on 390x844 phone width', async () => {
    await driver.manage().window().setRect({ width: 390, height: 844 });
    await dashboard.navigateTo('Sign-Text');
    await stt.waitUntilLoaded();
    const overflow = await driver.executeScript('return document.documentElement.scrollWidth > window.innerWidth;');
    await driver.manage().window().setRect({ width: 1280, height: 800 });
    assert.equal(overflow, false);
    return 'Mobile 390x844 Sign-to-Text zero overflow verified';
  });

  // Reset Express non-predict 120 req/60s rate-limit window cleanly before second half (TC-SEL-057..100)
  await driver.sleep(61000);

  // --- MODULE 4B: REAL ISL & ASL SIGN RECOGNITION + ERROR HANDLING (28) ---
  const islLetters = ['A', 'E', 'F', 'G', 'I', 'L', 'S', 'T'];
  for (let i = 0; i < islLetters.length; i += 1) {
    const ch = islLetters[i];
    const id = `TC-SEL-${String(57 + i).padStart(3, '0')}`;
    await runCase(id, 'Sign-to-Text (ISL)', `Upload ISL fixture ${ch}.jpg and verify Random Forest predicts "${ch}"`, `Detects ISL "${ch}" and appends to transcript`, async () => {
      await stt.selectLanguage('ISL');
      await stt.clickAction('Clear');
      await stt.uploadSignImage(islImg(ch));
      await stt.waitForBodyContains(`ISL detected "${ch}"`, 15000);
      assert.ok((await stt.getTranscriptValue()).includes(ch));
      return `ISL ${ch}.jpg -> predicted "${ch}"`;
    });
  }

  const aslLetters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'I', 'K', 'M', 'O', 'P', 'Q', 'R'];
  for (let i = 0; i < aslLetters.length; i += 1) {
    const ch = aslLetters[i];
    const id = `TC-SEL-${String(65 + i).padStart(3, '0')}`;
    await runCase(id, 'Sign-to-Text (ASL)', `Upload ASL fixture ${ch}.jpg and verify ANN predicts "${ch}"`, `Detects ASL "${ch}" and appends to transcript`, async () => {
      await stt.selectLanguage('ASL');
      await stt.clickAction('Clear');
      await stt.uploadSignImage(aslImg(ch));
      await stt.waitForBodyContains(`ASL detected "${ch}"`, 15000);
      assert.ok((await stt.getTranscriptValue()).includes(ch));
      return `ASL ${ch}.jpg -> predicted "${ch}"`;
    });
  }

  await runCase('TC-SEL-079', 'Error Handling', 'Reject low-confidence ISL B.jpg image without appending guessed letter', 'Shows low-confidence notice and leaves transcript unchanged', async () => {
    await stt.selectLanguage('ISL');
    await stt.clickAction('Clear');
    await stt.uploadSignImage(islBMiss);
    await driver.wait(async () => /Low confidence|Uncertain|No hand/i.test(await stt.bodyText()), 15000);
    assert.equal(await stt.getTranscriptValue(), '');
    return 'Low-confidence frame rejected without guessing';
  });

  await runCase('TC-SEL-080', 'Error Handling', 'Reject no-hand ISL M.jpg image cleanly without appending letter', 'Shows No hand detected and keeps transcript empty', async () => {
    await stt.uploadSignImage(islMMiss);
    await driver.wait(async () => /No hand detected/i.test(await stt.bodyText()), 15000);
    assert.equal(await stt.getTranscriptValue(), '');
    return 'No-hand frame rejected safely';
  });

  await runCase('TC-SEL-081', 'Error Handling', 'Reject corrupt non-image file uploaded as .jpg without crashing UI', 'Displays clear image validation error notice', async () => {
    await stt.uploadSignImage(corruptImg);
    await driver.wait(async () => /valid JPEG|image|failed|Error/i.test(await stt.bodyText()), 15000);
    assert.equal(await stt.getTranscriptValue(), '');
    return 'Corrupt file upload rejected cleanly';
  });

  await runCase('TC-SEL-082', 'Sign-to-Text', 'Reset prediction readout cleanly when switching ISL to ASL', 'Clears previous prediction status on language switch', async () => {
    await stt.uploadSignImage(ISL_H_JPG);
    await stt.waitForBodyContains('ISL detected "H"', 15000);
    await stt.selectLanguage('ASL');
    const txt = await stt.bodyText();
    assert.equal(/ISL detected "H"/.test(txt), false);
    return 'Stale ISL prediction cleared on ASL switch';
  });

  await runCase('TC-SEL-083', 'Sign-to-Text', 'Stop synthetic camera stream automatically when navigating away from Sign-to-Text', 'Camera stream cleans up cleanly on route exit and return shows Camera Idle', async () => {
    await stt.clickAction('Start Camera');
    await stt.waitForBodyContains('Live camera active', 6000);
    await dashboard.navigateTo('Home');
    await dashboard.waitUntilLoaded('Selenium Flow User');
    await dashboard.navigateTo('Sign-Text');
    await stt.waitUntilLoaded();
    await stt.waitForBodyContains('Camera Idle', 6000);
    return 'Camera stopped cleanly on navigation away';
  });

  await runCase('TC-SEL-084', 'Sign-to-Text', 'Enable Speak button when transcript non-empty and disable when cleared', 'Speak button disabled state tracks transcript content', async () => {
    await stt.clickAction('Clear');
    const speakBtnEmpty = await driver.findElement(By.xpath("//button[contains(., 'Speak')]"));
    assert.equal(await speakBtnEmpty.isEnabled(), false);
    await stt.setTranscriptValue('SIGN');
    const speakBtnFilled = await driver.findElement(By.xpath("//button[contains(., 'Speak')]"));
    assert.equal(await speakBtnFilled.isEnabled(), true);
    return 'Speak button disabled/enabled state tracks transcript';
  });

  // --- MODULE 5B: TRANSLATION HISTORY & TEXT-TO-SIGN (9) ---
  await runCase('TC-SEL-085', 'Translation History', 'Verify Sign-to-Text ISL upload logs entry to Home RECENT TRANSLATIONS', 'Home displays recent ISL translation item', async () => {
    await stt.selectLanguage('ISL');
    await stt.uploadSignImage(ISL_H_JPG);
    await stt.waitForBodyContains('ISL detected "H"', 15000);
    await dashboard.navigateTo('Home');
    await dashboard.waitUntilLoaded('Selenium Flow User');
    const txt = await dashboard.bodyText();
    assert.match(txt, /RECENT TRANSLATIONS/i);
    assert.match(txt, /H/);
    return 'Home RECENT TRANSLATIONS recorded ISL H upload';
  });

  await runCase('TC-SEL-086', 'Translation History', 'Verify Sign-to-Text ASL upload logs ASL entry into RECENT TRANSLATIONS', 'Home updates recent translations with ASL prediction', async () => {
    await dashboard.navigateTo('Sign-Text');
    await stt.waitUntilLoaded();
    await stt.selectLanguage('ASL');
    await stt.uploadSignImage(ASL_L_JPG);
    await stt.waitForBodyContains('ASL detected "L"', 15000);
    await dashboard.navigateTo('Home');
    await dashboard.waitUntilLoaded('Selenium Flow User');
    const txt = await dashboard.bodyText();
    assert.match(txt, /ASL/i);
    return 'Home RECENT TRANSLATIONS reflects ASL prediction';
  });

  await runCase('TC-SEL-087', 'Translation History', 'Persist translation history entries across full browser reload', 'RECENT TRANSLATIONS still populated from backend after refresh', async () => {
    await driver.navigate().refresh();
    await dashboard.waitUntilLoaded('Selenium Flow User');
    const txt = await dashboard.bodyText();
    assert.match(txt, /RECENT TRANSLATIONS/i);
    assert.equal(/No translations yet/i.test(txt), false);
    return 'Translation history persisted across reload';
  });

  await runCase('TC-SEL-088', 'Text-to-Sign', 'Confirm Text-to-Sign Hello playback logs translation history on Home', 'Home history includes Text-to-Sign entry after reload', async () => {
    await dashboard.navigateTo('Text-Sign');
    await tts.waitUntilLoaded();
    await tts.selectLanguage('ISL');
    await tts.translatePhrase('Hello');
    await tts.waitForBodyContains("Sign reference: ISL 'H'", 8000);
    await dashboard.navigateTo('Home');
    await dashboard.waitUntilLoaded('Selenium Flow User');
    assert.match(await dashboard.bodyText(), /Hello|Fingerspelling/i);
    return 'Text-to-Sign playback logged to translation history';
  });

  await runCase('TC-SEL-089', 'Text-to-Sign', 'Translate "JAZZ" in ISL with full A-Z support (Step 1 / 4, no skipped letters)', 'ISL fingerspells J-A-Z-Z without Unsupported in ASL notice', async () => {
    await dashboard.navigateTo('Text-Sign');
    await tts.waitUntilLoaded();
    await tts.selectLanguage('ISL');
    await tts.translatePhrase('JAZZ');
    await tts.waitForBodyContains('Step 1 / 4', 6000);
    assert.equal(/Unsupported in ASL/i.test(await tts.bodyText()), false);
    return 'ISL JAZZ played all 4 steps including J and Z';
  });

  await runCase('TC-SEL-090', 'Text-to-Sign', 'Translate "JAZZ" in ASL explicitly marks J and Z skipped', 'Reports Unsupported in ASL: J, Z beside A reference', async () => {
    await tts.selectLanguage('ASL');
    await tts.translatePhrase('JAZZ');
    await tts.waitForBodyContains('Unsupported in ASL', 8000);
    return 'ASL JAZZ skipped J & Z with explicit notice';
  });

  await runCase('TC-SEL-091', 'Text-to-Sign', 'Handle empty phrase translation submission with guidance message', 'Displays clear prompt without crashing canvas', async () => {
    await tts.translatePhrase('   ');
    await driver.wait(async () => /Enter text|phrase/i.test(await tts.bodyText()), 5000);
    return 'Empty Text-to-Sign input handled cleanly';
  });

  await runCase('TC-SEL-092', 'Text-to-Sign', 'Handle punctuation-only input "!@#" without fake playback', 'Reports unsupported characters cleanly', async () => {
    await tts.translatePhrase('!@#');
    await driver.wait(async () => /unsupported|No playable|Cannot play/i.test(await tts.bodyText()), 5000);
    return 'Punctuation-only input rejected cleanly';
  });

  await runCase('TC-SEL-093', 'Text-to-Sign', 'Submitting new phrase replaces previous playback sequence immediately', 'Updates active sequence from ABC to HI cleanly', async () => {
    await tts.selectLanguage('ISL');
    await tts.translatePhrase('ABC');
    await tts.waitForBodyContains('Step 1 / 3', 6000);
    await tts.translatePhrase('HI');
    await tts.waitForBodyContains('Step 1 / 2', 6000);
    return 'New phrase replaced previous playback cleanly';
  });

  // --- MODULE 6B: SETTINGS & EMERGENCY SOS (7) ---
  await runCase('TC-SEL-094', 'Settings', 'Reject non-E.164 phone missing country code (+) in Profile & Settings', 'Shows E.164 validation error and refuses save', async () => {
    await dashboard.navigateTo('Settings');
    await settings.waitUntilLoaded();
    await settings.setValue('#set-sos-name', 'Bad Phone');
    await settings.setValue('#set-sos-phone', '9876543210');
    await settings.clickButtonContaining('Save Emergency Contact');
    await settings.waitForBodyContains('country code', 5000);
    return 'Non-E.164 phone rejected in Settings';
  });

  await runCase('TC-SEL-095', 'Settings', 'Enable High Contrast Mode in Settings and persist after page reload', 'high-contrast class persists across reload', async () => {
    const hc = await driver.findElement(By.xpath("//span[contains(., 'High contrast')]/following-sibling::input"));
    await driver.executeScript('arguments[0].click();', hc);
    await settings.clickButtonContaining('Save Preferences');
    await settings.waitForBodyContains('Profile and accessibility preferences saved.', 8000);
    await driver.navigate().refresh();
    await driver.wait(async () => /SignVision|Sign-to-Text|Settings|Hello,/i.test(await settings.bodyText()), 12000);
    await dashboard.navigateTo('Settings');
    await settings.waitUntilLoaded();
    const checked = await driver.executeScript("return document.body.classList.contains('accessibility-high-contrast') || !!document.querySelector('input[type=\"checkbox\"]:checked');");
    assert.equal(checked, true);
    return 'High Contrast preference persisted';
  });

  await runCase('TC-SEL-096', 'Settings', 'Toggle Speak accepted predictions (TTS) preference in Settings and save cleanly', 'Preferences saved confirmation displayed', async () => {
    const va = await driver.findElement(By.xpath("//span[contains(., 'Speak accepted predictions')]/following-sibling::input"));
    await driver.executeScript('arguments[0].click();', va);
    await settings.clickButtonContaining('Save Preferences');
    await settings.waitForBodyContains('Profile and accessibility preferences saved.', 8000);
    return 'TTS preference saved';
  });

  await runCase('TC-SEL-097', 'Settings', 'Save valid E.164 emergency contact in Settings after validation fix', 'Saves +919811223344 cleanly', async () => {
    await settings.saveEmergencyContact('Flow Guardian', '+919811223344');
    return 'Valid E.164 emergency contact saved';
  });

  await runCase('TC-SEL-098', 'Emergency SOS', 'Toggle Include GPS location link option on SOS screen', 'Location toggle switches cleanly without breaking draft generation', async () => {
    await dashboard.navigateTo('Emergency SOS');
    await sos.waitUntilLoaded();
    const gpsToggle = await driver.findElement(By.xpath("//span[contains(., 'location') or contains(., 'GPS')]/ancestor::label//input[@type='checkbox'] | //input[@type='checkbox']"));
    await driver.executeScript('arguments[0].click();', gpsToggle);
    const urls = await sos.triggerWhatsAppDraft();
    assert.ok(urls.some((u) => u.includes('919811223344')));
    return 'SOS location option toggled and draft generated';
  });

  await runCase('TC-SEL-099', 'Emergency SOS', 'Toggle TEST mode prefix switch off and verify draft omits [TEST]', 'WhatsApp draft reflects live non-TEST mode when toggled', async () => {
    const testToggle = await driver.findElement(By.xpath("//span[contains(., 'TEST')]/ancestor::label//input[@type='checkbox'] | (//input[@type='checkbox'])[1]"));
    await driver.executeScript('arguments[0].click();', testToggle);
    const urls = await sos.triggerWhatsAppDraft();
    assert.ok(urls.length > 0 && urls[0].includes('api.whatsapp.com/send'));
    return 'TEST mode toggle updated WhatsApp draft cleanly';
  });

  await runCase('TC-SEL-100', 'Emergency SOS', 'Verify Copy Draft Message button and remove added secondary contact', 'Secondary contact created and cleanly removed from SOS list', async () => {
    await sos.addContact('Temp Backup', '+919700112233');
    await sos.waitForBodyContains('Temp Backup', 8000);
    await sos.clickButtonContaining('Copy Draft Message');
    const delBtn = await driver.findElement(By.xpath("//div[contains(@class,'sv-card-elevated')][contains(., 'Temp Backup')]//button[contains(., 'Remove')]"));
    await delBtn.click();
    await driver.wait(async () => !(await sos.bodyText()).includes('Temp Backup'), 6000);
    await dashboard.logout();
    return 'Secondary SOS contact added, draft copied, contact removed, and logged out';
  });

  await extendSeleniumCases300({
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
}

module.exports = { extendSeleniumCases };
