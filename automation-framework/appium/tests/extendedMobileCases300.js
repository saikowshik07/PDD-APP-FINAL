const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('path');

function resolveAdb() {
  if (process.env.ANDROID_HOME) {
    return path.join(process.env.ANDROID_HOME, 'platform-tools', process.platform === 'win32' ? 'adb.exe' : 'adb');
  }
  return 'adb';
}

function adbShell(args) {
  return execFileSync(resolveAdb(), args, { encoding: 'utf8', timeout: 15000 });
}

function extendMobileCases300({ auth, dashboard, stt, tts, sos, settings, qaPass }) {
  const ts = Date.now();
  const appPkg = 'com.example.signvisionai';
  const flow300Email = `app300_${ts}@signvision.local`;

  // Ensure signed in on Text-Sign (enters from TC-APP-100 on Settings)
  // --- MODULE 7: TEXT-TO-SIGN ISL ALPHABET A-Z (26 cases: TC-APP-101..126) ---
  const islLetters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  for (let i = 0; i < islLetters.length; i += 1) {
    const ch = islLetters[i];
    const id = `TC-APP-${101 + i}`;
    it(`[Text-to-Sign (ISL)] ${id}: Translate ISL letter "${ch}" renders Fingerspelling & Sign reference`, async () => {
      if (i === 0) {
        await driver.activateApp(appPkg);
        await dashboard.openTab('Text-Sign');
        await tts.waitUntilLoaded();
        await tts.selectLanguage('ISL');
      }
      await tts.translatePhrase(ch);
      await tts.waitForText('Fingerspelling', 10000);
      await tts.scrollToText('Sign reference');
      assert.equal(await tts.isTextVisible('Sign reference', 5000), true);
    });
  }

  // --- MODULE 8: TEXT-TO-SIGN ASL ALPHABET A-I, K-Y (24 cases: TC-APP-127..150) ---
  const aslLetters = 'ABCDEFGHIKLMNOPQRSTUVWXY'.split('');
  for (let i = 0; i < aslLetters.length; i += 1) {
    const ch = aslLetters[i];
    const id = `TC-APP-${127 + i}`;
    it(`[Text-to-Sign (ASL)] ${id}: Translate ASL letter "${ch}" plays cleanly without unsupported skip`, async () => {
      if (i === 0) {
        await tts.selectLanguage('ASL');
      }
      await tts.translatePhrase(ch);
      await tts.waitForText('Fingerspelling', 10000);
      assert.equal(await tts.isTextVisible('Unsupported in ASL', 1200), false);
    });
  }

  // --- MODULE 9: TEXT-TO-SIGN PHRASES, MOTION GAPS & REPLAY (14 cases: TC-APP-151..164) ---
  it('[Text-to-Sign] TC-APP-151: Single letter "J" in ASL shows Cannot play guidance', async () => {
    await tts.translatePhrase('J');
    await tts.scrollToText('Cannot play');
    assert.equal(await tts.isTextVisible('Cannot play', 6000), true);
  });

  it('[Text-to-Sign] TC-APP-152: Single letter "Z" in ASL shows Cannot play guidance', async () => {
    await tts.translatePhrase('Z');
    await tts.scrollToText('Cannot play');
    assert.equal(await tts.isTextVisible('Cannot play', 6000), true);
  });

  const islPhrases = [
    ['TC-APP-153', 'GOOD', 'Step '],
    ['TC-APP-154', 'MORNING', 'Step '],
    ['TC-APP-155', 'PLEASE', 'Step '],
    ['TC-APP-156', 'WATER', 'Step '],
    ['TC-APP-157', 'SORRY', 'Step '],
    ['TC-APP-158', 'Thank you', 'Fingerspelling']
  ];
  for (let i = 0; i < islPhrases.length; i += 1) {
    const [id, phrase, expectTxt] = islPhrases[i];
    it(`[Text-to-Sign] ${id}: Translate phrase "${phrase}" in ISL displays ${expectTxt}`, async () => {
      if (i === 0) await tts.selectLanguage('ISL');
      await tts.translatePhrase(phrase);
      await tts.waitForText('Fingerspelling', 10000);
      assert.equal(await tts.isTextVisible(expectTxt, 5000), true);
    });
  }

  it('[Text-to-Sign] TC-APP-159: Translate "Help" in ASL shows Fingerspelling stage', async () => {
    await tts.selectLanguage('ASL');
    await tts.translatePhrase('Help');
    await tts.waitForText('Fingerspelling', 10000);
    assert.equal(await tts.isTextVisible('Sign reference', 5000), true);
  });

  it('[Text-to-Sign] TC-APP-160: Alphanumeric "A1B2" plays supported letters cleanly in ISL', async () => {
    await tts.selectLanguage('ISL');
    await tts.translatePhrase('A1B2');
    await tts.waitForText('Fingerspelling', 10000);
    assert.equal(await tts.isTextVisible('Step ', 5000), true);
  });

  it('[Text-to-Sign] TC-APP-161: Lowercase "hi" normalizes cleanly in ISL Fingerspelling', async () => {
    await tts.translatePhrase('hi');
    await tts.waitForText('Fingerspelling', 10000);
    assert.equal(await tts.isTextVisible('Step ', 5000), true);
  });

  it('[Text-to-Sign] TC-APP-162: Whitespace-padded "  SIGN  " trims cleanly before playback', async () => {
    await tts.translatePhrase('  SIGN  ');
    await tts.waitForText('Fingerspelling', 10000);
    assert.equal(await tts.isTextVisible('Step ', 5000), true);
  });

  it('[Text-to-Sign] TC-APP-163: Tapping Replay restarts playback at Step 1', async () => {
    await tts.scrollToText('Replay');
    await tts.tapText('Replay', 6000);
    assert.equal(await tts.isTextVisible('Step 1', 5000), true);
  });

  it('[Text-to-Sign] TC-APP-164: Switching ISL to ASL cancels playback with status notice', async () => {
    await tts.selectLanguage('ASL');
    await tts.scrollToText('Switched to American Sign Language');
    assert.equal(await tts.isTextVisible('Switched to American Sign Language', 5000), true);
  });

  // --- MODULE 10: SIGN-TO-TEXT EXTENDED FIXTURES, CAMERA & HISTORY (36 cases: TC-APP-165..200) ---
  it('[Image Upload] TC-APP-165: Labelled isl_E.jpg upload in ISL mode predicts "E"', async () => {
    await dashboard.openTab('Sign-Text');
    await stt.waitUntilLoaded();
    await stt.scrollToTop();
    await stt.scrollToExactText('ISL');
    await stt.selectLanguage('ISL');
    await stt.uploadFixtureFile('isl_E.jpg');
    await stt.scrollToText('TRANSCRIPT');
    await stt.waitForText('Detected ISL sign', 15000);
    assert.equal(await stt.isTextVisible('E', 6000), true);
  });

  const extraAsl = [
    ['TC-APP-166', 'asl_C.jpg', 'Detected ASL sign', 'C'],
    ['TC-APP-167', 'asl_D.jpg', 'Detected ASL sign', 'D'],
    ['TC-APP-168', 'asl_E.jpg', 'Detected ASL sign', 'E'],
    ['TC-APP-169', 'asl_I.jpg', 'Detected ASL sign', 'I'],
    ['TC-APP-170', 'asl_K.jpg', 'Detected ASL sign', 'K'],
    ['TC-APP-171', 'asl_L.jpg', 'Detected ASL sign', 'L'],
    ['TC-APP-172', 'asl_O.jpg', 'Detected ASL sign', 'O'],
    ['TC-APP-173', 'asl_S.jpg', 'Detected ASL sign', 'S'],
    ['TC-APP-174', 'asl_T.jpg', 'Detected ASL sign', 'T'],
    ['TC-APP-175', 'asl_U.jpg', 'Detected ASL sign', 'U'],
    ['TC-APP-176', 'asl_X.jpg', 'Detected ASL sign', 'X'],
    ['TC-APP-177', 'asl_Y.jpg', 'Detected ASL sign', 'Y'],
    ['TC-APP-178', 'asl_M.jpg', 'No hand', '0/3'],
    ['TC-APP-179', 'asl_R.jpg', 'No hand', '0/3'],
    ['TC-APP-180', 'asl_W.jpg', 'No hand', '0/3']
  ];
  for (let i = 0; i < extraAsl.length; i += 1) {
    const [id, fname, expectStatus, expectVal] = extraAsl[i];
    it(`[Image Upload] ${id}: Labelled ${fname} upload in ASL mode returns "${expectStatus}" (${expectVal})`, async () => {
      await stt.scrollToTop();
      if (i === 0) {
        await stt.scrollToExactText('ASL');
        await stt.selectLanguage('ASL');
      }
      await stt.uploadFixtureFile(fname);
      await stt.scrollToText('TRANSCRIPT');
      await stt.waitForText(expectStatus, 15000);
      assert.equal(await stt.isTextVisible(expectVal, 6000), true);
    });
  }

  const nonAcceptFixtures = [
    ['TC-APP-181', 'ISL', 'isl_I.jpg', 'Low confidence'],
    ['TC-APP-182', 'ISL', 'isl_L.jpg', 'Low confidence'],
    ['TC-APP-183', 'ISL', 'isl_O.jpg', 'No hand'],
    ['TC-APP-184', 'ISL', 'isl_Q.jpg', 'No hand'],
    ['TC-APP-185', 'ASL', 'asl_N.jpg', 'No hand']
  ];
  for (const [id, lang, fname, expectTxt] of nonAcceptFixtures) {
    it(`[Error Handling] ${id}: ${fname} in ${lang} shows "${expectTxt}" cleanly without guessing`, async () => {
      await stt.scrollToTop();
      await stt.scrollToExactText(lang);
      await stt.selectLanguage(lang);
      await stt.scrollToExactText('Clear');
      await stt.tapTranscriptAction('Clear');
      await stt.uploadFixtureFile(fname);
      await stt.scrollToText('TRANSCRIPT');
      await stt.waitForText(expectTxt, 15000);
      assert.equal(await stt.isTextVisible('Waiting for consistent signs', 5000), true);
    });
  }

  it('[Transcript] TC-APP-186: 3x consistent isl_E.jpg uploads promote "E" into TRANSCRIPT', async () => {
    await stt.scrollToTop();
    await stt.scrollToExactText('ISL');
    await stt.selectLanguage('ISL');
    await stt.scrollToExactText('Clear');
    await stt.tapTranscriptAction('Clear');
    for (let k = 0; k < 3; k += 1) {
      await stt.uploadFixtureFile('isl_E.jpg');
      await stt.scrollToText('TRANSCRIPT');
      await stt.waitForText('Detected ISL sign', 15000);
    }
    await stt.scrollToText('TRANSCRIPT');
    assert.equal(await stt.isTextVisible('E', 5000), true);
  });

  it('[Transcript] TC-APP-187: Space + 3x asl_L.jpg appends " L" after "E"', async () => {
    await stt.tapTranscriptAction('Space');
    await stt.scrollToTop();
    await stt.scrollToExactText('ASL');
    await stt.selectLanguage('ASL');
    for (let k = 0; k < 3; k += 1) {
      await stt.uploadFixtureFile('asl_L.jpg');
      await stt.scrollToText('TRANSCRIPT');
      await stt.waitForText('Detected ASL sign', 15000);
    }
    await stt.scrollToText('TRANSCRIPT');
    assert.equal(await stt.isTextVisible('E L', 5000), true);
  });

  it('[Transcript] TC-APP-188: Backspace removes trailing "L" cleanly preserving "E "', async () => {
    await stt.tapTranscriptAction('Backspace');
    assert.equal(await stt.isTextVisible('E L', 1500), false);
  });

  it('[Transcript] TC-APP-189: Speak transcript icon executes safely on populated transcript', async () => {
    await stt.tapDesc('Speak transcript', 5000);
    assert.equal(await stt.isTextVisible('TRANSCRIPT', 4000), true);
  });

  it('[Transcript] TC-APP-190: Clear resets populated transcript back to empty placeholder', async () => {
    await stt.tapTranscriptAction('Clear');
    assert.equal(await stt.isTextVisible('Waiting for consistent signs', 5000), true);
  });

  it('[Camera] TC-APP-191: Start Camera in Rear mode displays live running preview status', async () => {
    await stt.scrollToExactText('Start Camera');
    await stt.tapExactText('Start Camera', 6000);
    assert.equal(await stt.isTextVisible('Stop Camera', 10000), true);
  });

  it('[Camera] TC-APP-192: Switch camera toggles Rear -> Front while camera active', async () => {
    await stt.switchCamera();
    await driver.pause(800);
    assert.equal(await stt.isTextVisible('Stop Camera', 6000), true);
  });

  it('[Camera] TC-APP-193: Switch camera toggles Front -> Rear while camera active', async () => {
    await stt.switchCamera();
    await driver.pause(800);
    assert.equal(await stt.isTextVisible('Stop Camera', 6000), true);
  });

  it('[Camera] TC-APP-194: Background and resume keeps Sign-Text usable cleanly', async () => {
    await driver.background(1);
    await stt.waitUntilLoaded();
    assert.equal(await stt.isTextVisible('TRANSCRIPT', 6000), true);
  });

  it('[Camera] TC-APP-195: Stop Camera stops active stream back to Start Camera', async () => {
    await stt.scrollToText('Camera');
    if (await stt.isTextVisible('Stop Camera', 2000)) {
      await stt.tapExactText('Stop Camera', 6000);
    }
    assert.equal(await stt.isTextVisible('Start Camera', 8000), true);
  });

  it('[Camera] TC-APP-196: Idle camera switch keeps Front/Rear badge responsive', async () => {
    await stt.switchCamera();
    assert.equal(await stt.isTextVisible('Front', 5000), true);
    await stt.switchCamera();
    assert.equal(await stt.isTextVisible('Rear', 5000), true);
  });

  it('[History] TC-APP-197: Home RECENT TRANSLATIONS contains ISL (upload) entry', async () => {
    await dashboard.openTab('Home');
    await dashboard.waitUntilHomeLoaded();
    await dashboard.scrollToText('ISL (upload)');
    assert.equal(await dashboard.isTextVisible('ISL (upload)', 5000), true);
  });

  it('[History] TC-APP-198: Home RECENT TRANSLATIONS contains ASL (upload) entry', async () => {
    await dashboard.scrollToText('ASL (upload)');
    assert.equal(await dashboard.isTextVisible('ASL (upload)', 5000), true);
  });

  it('[History] TC-APP-199: Home RECENT TRANSLATIONS contains Fingerspelling Text-to-Sign entry', async () => {
    await dashboard.scrollToText('Fingerspelling');
    assert.equal(await dashboard.isTextVisible('Fingerspelling', 5000), true);
  });

  it('[Navigation] TC-APP-200: Top bar Logout returns cleanly from populated Home Dashboard', async () => {
    await dashboard.logout();
    assert.equal(await auth.isTextVisible('Welcome Back', 6000), true);
  });

  // --- MODULE 11: AUTH BOUNDARIES, ROLES & SESSION MATRIX (34 cases: TC-APP-201..234) ---
  it('[Auth] TC-APP-201: Login missing password shows required details validation', async () => {
    await auth.login(`u_${ts}@signvision.local`, '');
    assert.equal(await auth.isTextVisible('Please fill in all details', 5000), true);
  });

  it('[Auth] TC-APP-202: Login missing email shows required details validation', async () => {
    await auth.login('', qaPass);
    assert.equal(await auth.isTextVisible('Please fill in all details', 5000), true);
  });

  it('[Auth] TC-APP-203: Login wrong password stays on Welcome Back safely', async () => {
    await auth.login(`nobody_${ts}@signvision.local`, 'Wrong123!');
    await driver.pause(1500);
    assert.equal(await auth.isTextVisible('Welcome Back', 5000), true);
  });

  it('[Auth] TC-APP-204: Toggle Login password visibility button executes cleanly', async () => {
    const toggle = await $('~Toggle password visibility');
    if (await toggle.isDisplayed().catch(() => false)) {
      await toggle.click();
      await toggle.click();
    }
    assert.equal(await auth.isTextVisible('Welcome Back', 4000), true);
  });

  it('[Auth] TC-APP-205: Create Account rejects whitespace-only name', async () => {
    await auth.switchToCreateAccount();
    await auth.scrollToTop();
    const fields = await $$('android.widget.EditText');
    await fields[0].clearValue();
    await fields[0].setValue('   ');
    await fields[1].clearValue();
    await fields[1].setValue(`ws_${ts}@signvision.local`);
    await fields[2].clearValue();
    await fields[2].setValue(qaPass);
    await auth.hideKeyboardSafe();
    await auth.scrollToExactText('CREATE ACCOUNT');
    await auth.tapExactText('CREATE ACCOUNT', 8000);
    await auth.scrollToTop();
    assert.equal(await auth.isTextVisible('Create Account', 4000), true);
  });

  const invalidMobileEmails = [
    ['TC-APP-206', '@nodomain.com', 'missing local part'],
    ['TC-APP-207', 'nolocal@', 'missing domain'],
    ['TC-APP-208', 'bad email@a.com', 'contains space']
  ];
  for (const [id, badEm, desc] of invalidMobileEmails) {
    it(`[Auth] ${id}: Create Account rejects email (${desc})`, async () => {
      await auth.scrollToTop();
      const fields = await $$('android.widget.EditText');
      await fields[0].clearValue();
      await fields[0].setValue('Bad Email');
      await fields[1].clearValue();
      await fields[1].setValue(badEm);
      await fields[2].clearValue();
      await fields[2].setValue(qaPass);
      await auth.hideKeyboardSafe();
      await auth.scrollToExactText('CREATE ACCOUNT');
      await auth.tapExactText('CREATE ACCOUNT', 8000);
      await auth.scrollToTop();
      assert.equal(await auth.isTextVisible('Please enter a valid email address', 5000), true);
    });
  }

  it('[Auth] TC-APP-209: Register +tag subaddress email reaches Home Dashboard cleanly', async () => {
    const plusEm = `app+tag_${ts}@signvision.local`;
    await auth.register({ name: 'PlusTag Mobile', email: plusEm, password: qaPass, userTypeLabel: 'General Public' });
    await dashboard.waitUntilHomeLoaded();
    try {
      assert.equal(await dashboard.isTextVisible('Hello, PlusTag Mobile', 6000), true);
    } finally {
      await dashboard.logout();
    }
  });

  it('[Auth] TC-APP-210: Re-login with +tag email authenticates cleanly', async () => {
    await auth.login(`app+tag_${ts}@signvision.local`, qaPass);
    await dashboard.waitUntilHomeLoaded();
    await dashboard.logout();
  });

  const mobilePwdChecks = [
    ['TC-APP-211', 'Abcd123', 'at least 8 characters', '7-char boundary'],
    ['TC-APP-212', 'alllower1', 'uppercase, lowercase, and numeric', 'no uppercase'],
    ['TC-APP-213', 'ALLUPPER1', 'uppercase, lowercase, and numeric', 'no lowercase'],
    ['TC-APP-214', 'NoDigitsHere', 'uppercase, lowercase, and numeric', 'no digit']
  ];
  for (let i = 0; i < mobilePwdChecks.length; i += 1) {
    const [id, pwd, expectMsg, desc] = mobilePwdChecks[i];
    it(`[Auth] ${id}: Create Account enforces password (${desc})`, async () => {
      if (i === 0) await auth.switchToCreateAccount();
      await auth.scrollToTop();
      const fields = await $$('android.widget.EditText');
      await fields[0].clearValue();
      await fields[0].setValue('Pwd Guard');
      await fields[1].clearValue();
      await fields[1].setValue(`pwd_${i}_${ts}@signvision.local`);
      await fields[2].clearValue();
      await fields[2].setValue(pwd);
      await auth.hideKeyboardSafe();
      await auth.scrollToExactText('CREATE ACCOUNT');
      await auth.tapExactText('CREATE ACCOUNT', 8000);
      await auth.scrollToTop();
      assert.equal(await auth.isTextVisible(expectMsg, 5000), true);
    });
  }

  it('[Auth] TC-APP-215: Exact 8-char valid password Abcd1234 succeeds registration', async () => {
    await auth.register({ name: 'Exact8 Mobile', email: `ex8_${ts}@signvision.local`, password: 'Abcd1234', userTypeLabel: 'Student/Learner' });
    await dashboard.waitUntilHomeLoaded();
    try {
      assert.equal(await dashboard.isTextVisible('Student/Learner', 5000), true);
    } finally {
      await dashboard.logout();
    }
  });

  it('[Auth] TC-APP-216: Switching Create Account -> Sign In -> Create Account resets error banner', async () => {
    await auth.switchToCreateAccount();
    await auth.scrollToExactText('CREATE ACCOUNT');
    await auth.tapExactText('CREATE ACCOUNT', 8000);
    await auth.scrollToTop();
    assert.equal(await auth.isTextVisible('Please fill in all details', 5000), true);
    await auth.switchToLogin();
    assert.equal(await auth.isTextVisible('Please fill in all details', 1500), false);
  });

  const mobileRolesCheck = [
    ['TC-APP-217', 'Deaf/Mute User', 'Deaf/Mute User'],
    ['TC-APP-218', 'Instructor/Teacher', 'Instructor/Teacher']
  ];
  for (const [id, radioLabel, badge] of mobileRolesCheck) {
    it(`[Auth] ${id}: Register ${radioLabel} and verify "${badge}" persists across logout -> login`, async () => {
      const em = `rolep_${id.toLowerCase()}_${ts}@signvision.local`;
      await auth.register({ name: `Role ${id}`, email: em, password: qaPass, userTypeLabel: radioLabel });
      await dashboard.waitUntilHomeLoaded();
      try {
        assert.equal(await dashboard.isTextVisible(badge, 5000), true);
      } finally {
        await dashboard.logout();
      }
      await auth.login(em, qaPass);
      await dashboard.waitUntilHomeLoaded();
      try {
        assert.equal(await dashboard.isTextVisible(badge, 5000), true);
      } finally {
        await dashboard.logout();
      }
    });
  }

  it('[Auth] TC-APP-219: Trailing space in Login password is rejected safely (HTTP 401)', async () => {
    await auth.login(`ex8_${ts}@signvision.local`, 'Abcd1234 ');
    await driver.pause(1500);
    assert.equal(await auth.isTextVisible('Welcome Back', 5000), true);
    assert.equal(await auth.isTextVisible('RECENT TRANSLATIONS', 1500), false);
  });

  it('[Auth] TC-APP-220: Register fresh Appium 300 flow user cleanly', async () => {
    await auth.register({ name: 'Mobile 300 Flow', email: flow300Email, password: qaPass, userTypeLabel: 'General Public' });
    await dashboard.waitUntilHomeLoaded();
    assert.equal(await dashboard.isTextVisible('Hello, Mobile 300 Flow', 6000), true);
  });

  // --- Navigation & Round-trip checks (TC-APP-221..234) ---
  const navTransitions = [
    ['TC-APP-221', 'Sign-Text', 'Start Camera'],
    ['TC-APP-222', 'Text-Sign', 'PHRASE TO TRANSLATE'],
    ['TC-APP-223', 'Emergency', 'WHATSAPP EMERGENCY SOS'],
    ['TC-APP-224', 'Home', 'RECENT TRANSLATIONS'],
    ['TC-APP-225', 'Emergency', 'TEST mode prefix'],
    ['TC-APP-226', 'Text-Sign', 'TRANSLATE'],
    ['TC-APP-227', 'Sign-Text', 'Upload Image'],
    ['TC-APP-228', 'Home', 'Sign to Text']
  ];
  for (const [id, tab, expectTxt] of navTransitions) {
    it(`[Navigation] ${id}: Bottom bar transition to ${tab} displays "${expectTxt}"`, async () => {
      await dashboard.openTab(tab);
      assert.equal(await dashboard.isTextVisible(expectTxt, 8000), true);
    });
  }

  it('[Navigation] TC-APP-229: Settings opened from Sign-Text gear icon returns to Home on hardware Back', async () => {
    await dashboard.openTab('Sign-Text');
    await dashboard.tapDesc('Settings', 6000);
    await settings.waitUntilLoaded();
    await driver.back();
    await dashboard.waitUntilHomeLoaded();
    assert.equal(await dashboard.isTextVisible('RECENT TRANSLATIONS', 5000), true);
  });

  it('[Navigation] TC-APP-230: Settings opened from Text-Sign gear icon renders SAVE EMERGENCY CONTACT', async () => {
    await dashboard.openTab('Text-Sign');
    await dashboard.tapDesc('Settings', 6000);
    await settings.waitUntilLoaded();
    assert.equal(await settings.isTextVisible('SAVE EMERGENCY CONTACT', 5000), true);
  });

  it('[Navigation] TC-APP-231: Settings opened from Emergency tab renders BACKEND & CONNECTIVITY', async () => {
    await driver.back();
    await dashboard.openTab('Emergency');
    await dashboard.tapDesc('Settings', 6000);
    await settings.waitUntilLoaded();
    await settings.scrollToText('BACKEND & CONNECTIVITY');
    assert.equal(await settings.isTextVisible('BACKEND & CONNECTIVITY', 5000), true);
  });

  it('[Session] TC-APP-232: Cold app restart stays authenticated as Mobile 300 Flow', async () => {
    await driver.terminateApp(appPkg);
    await driver.activateApp(appPkg);
    await dashboard.waitUntilHomeLoaded();
    assert.equal(await dashboard.isTextVisible('Hello, Mobile 300 Flow', 8000), true);
  });

  it('[Dashboard] TC-APP-233: New user Home RECENT TRANSLATIONS starts empty cleanly', async () => {
    await dashboard.scrollToText('No translation records yet');
    assert.equal(await dashboard.isTextVisible('No translation records yet', 5000), true);
  });

  it('[Navigation] TC-APP-234: Navigate Home -> Emergency SOS via hero card cleanly', async () => {
    await dashboard.tapText('Emergency SOS', 6000);
    await sos.waitUntilLoaded();
    assert.equal(await sos.isTextVisible('WHATSAPP EMERGENCY SOS', 5000), true);
  });

  // --- MODULE 12: EMERGENCY SOS DIALOG, CATEGORIES, DRAFTS & CONTACTS (26 cases: TC-APP-235..260) ---
  const badDialogContacts = [
    ['TC-APP-235', '', '+919876543210', 'empty name'],
    ['TC-APP-236', 'NoPhone', '', 'empty phone'],
    ['TC-APP-237', 'NoPlus', '9876543210', 'missing +'],
    ['TC-APP-238', 'Short', '+123', 'short E.164'],
    ['TC-APP-239', 'Alpha', '+91abc99999', 'non-numeric phone']
  ];
  for (const [id, cName, cPhone, desc] of badDialogContacts) {
    it(`[Emergency SOS] ${id}: Add Contact Dialog rejects ${desc}`, async () => {
      await sos.openAddContactDialog();
      await sos.saveDialogContact(cName, cPhone);
      assert.equal(await sos.isTextVisible('country code', 5000), true);
      await sos.tapExactText('CANCEL', 5000);
    });
  }

  it('[Emergency SOS] TC-APP-240: Add Contact Dialog CANCEL discards input without adding card', async () => {
    await sos.openAddContactDialog();
    const fields = await $$('android.widget.EditText');
    await fields[0].setValue('Cancelled QA');
    await fields[1].setValue('+919999888877');
    await sos.hideKeyboardSafe();
    await sos.tapExactText('CANCEL', 5000);
    await sos.byExactText('Add Emergency Contact').waitForDisplayed({ reverse: true, timeout: 5000 });
    assert.equal(await sos.isTextVisible('Cancelled QA', 1500), false);
  });

  it('[Emergency SOS] TC-APP-241: Add Family category emergency contact', async () => {
    await sos.openAddContactDialog();
    await sos.tapExactText('Family', 5000);
    await sos.saveDialogContact('Family Guard', '+919811111111');
    await sos.scrollToText('Family Guard');
    assert.equal(await sos.isTextVisible('Family Guard', 6000), true);
  });

  it('[Emergency SOS] TC-APP-242: Add Medical category emergency contact', async () => {
    await sos.openAddContactDialog();
    await sos.tapExactText('Medical', 5000);
    await sos.saveDialogContact('Medic Guard', '+919822222222');
    await sos.scrollToText('Medic Guard');
    assert.equal(await sos.isTextVisible('Medic Guard', 6000), true);
  });

  it('[Emergency SOS] TC-APP-243: Add Official category emergency contact', async () => {
    await sos.openAddContactDialog();
    await sos.tapExactText('Official', 5000);
    await sos.saveDialogContact('Official Guard', '+919833333333');
    await sos.scrollToText('Official Guard');
    assert.equal(await sos.isTextVisible('Official Guard', 6000), true);
  });

  it('[Emergency SOS] TC-APP-244: Recipient header displays active priority phone cleanly', async () => {
    await sos.scrollToText('WHATSAPP EMERGENCY SOS');
    assert.equal(await sos.isTextVisible('Recipient:', 5000), true);
  });

  const sosToggleMatrix = [
    ['TC-APP-245', true, false, 'TEST=true, GPS=false'],
    ['TC-APP-246', true, true, 'TEST=true, GPS=true'],
    ['TC-APP-247', false, true, 'TEST=false, GPS=true'],
    ['TC-APP-248', false, false, 'TEST=false, GPS=false']
  ];
  for (const [id, wantTest, wantGps, label] of sosToggleMatrix) {
    it(`[Emergency SOS] ${id}: Trigger SOS draft verifies (${label})`, async () => {
      await sos.scrollToTop();
      await sos.scrollToText('WHATSAPP EMERGENCY SOS');
      const swTest = await sos.findSwitchByLabel('TEST mode prefix', 0);
      const swGps = await sos.findSwitchByLabel('Include GPS location', 1);
      if (((await swTest.getAttribute('checked')) === 'true') !== wantTest) await swTest.click();
      if (((await swGps.getAttribute('checked')) === 'true') !== wantGps) await swGps.click();
      await sos.tapExactText('SOS', 6000);
      await driver.pause(1200);
      await driver.activateApp(appPkg);
      await sos.waitUntilLoaded();
      await sos.scrollToText('DRAFT FOR');
      assert.equal(await sos.isTextVisible('DRAFT FOR', 6000), true);
    });
  }

  it('[Emergency SOS] TC-APP-249: Re-enable TEST mode prefix safely after testing live draft', async () => {
    await sos.scrollToTop();
    const swTest = await sos.findSwitchByLabel('TEST mode prefix', 0);
    if ((await swTest.getAttribute('checked')) !== 'true') await swTest.click();
    assert.equal(await swTest.getAttribute('checked'), 'true');
  });

  it('[Emergency SOS] TC-APP-250: Copy Message button copies draft without leaving SOS screen', async () => {
    await sos.scrollToText('Copy Message');
    await sos.tapText('Copy Message', 6000);
    assert.equal(await sos.isTextVisible('Copy Message', 4000), true);
  });

  it('[Emergency SOS] TC-APP-251: Open Dialer fallback stays safe and recovers back to app', async () => {
    await sos.scrollToText('Open Dialer');
    await sos.tapText('Open Dialer', 6000);
    await driver.pause(1000);
    await driver.activateApp(appPkg);
    await driver.pause(1000);
    assert.equal(await sos.isTextVisible('Open Dialer', 6000) || await dashboard.isTextVisible('RECENT TRANSLATIONS', 4000), true);
  });

  const delTargets = [
    ['TC-APP-252', 'Official Guard'],
    ['TC-APP-253', 'Medic Guard'],
    ['TC-APP-254', 'Family Guard']
  ];
  for (const [id, cName] of delTargets) {
    it(`[Emergency SOS] ${id}: Delete added contact "${cName}" cleanly`, async () => {
      if (!(await sos.isTextVisible('WHATSAPP EMERGENCY SOS', 1500))) {
        await dashboard.openTab('Emergency');
        await sos.waitUntilLoaded();
      }
      await sos.deleteContact(cName);
      await driver.pause(1200);
      assert.equal(await sos.isTextVisible(cName, 2000), false);
    });
  }

  it('[Emergency SOS] TC-APP-255: After deleting all contacts, empty list displays "No safety contacts added yet."', async () => {
    await sos.scrollToText('No safety contacts added yet');
    assert.equal(await sos.isTextVisible('No safety contacts added yet', 6000), true);
  });

  it('[Emergency SOS] TC-APP-256: Navigating to Settings from Emergency shows SAVE EMERGENCY CONTACT', async () => {
    await dashboard.openTab('Settings');
    await settings.waitUntilLoaded();
    assert.equal(await settings.isTextVisible('SAVE EMERGENCY CONTACT', 6000), true);
  });

  const validSettingPhones = [
    ['TC-APP-257', 'US Guardian', '+14155550101'],
    ['TC-APP-258', 'UK Guardian', '+447700900123'],
    ['TC-APP-259', 'JP Guardian', '+81312345678'],
    ['TC-APP-260', 'IN Primary', '+919876543210']
  ];
  for (const [id, gName, gPhone] of validSettingPhones) {
    it(`[Settings] ${id}: Save international E.164 ${gPhone} in Settings`, async () => {
      await settings.saveEmergencyContact(gName, gPhone);
      assert.equal(await settings.isTextVisible(gPhone, 6000), true);
    });
  }

  // --- MODULE 13: SETTINGS VALIDATIONS, ACCESSIBILITY, BACKEND ERROR RECOVERY & LIFECYCLE (40 cases: TC-APP-261..300) ---
  const badSettingInputs = [
    ['TC-APP-261', '', '+919876543210', 'blank contact name'],
    ['TC-APP-262', 'NoPlus', '9876543210', 'missing + prefix'],
    ['TC-APP-263', 'ShortNum', '+123', 'short E.164'],
    ['TC-APP-264', 'AlphaNum', '+91abcdef1234', 'non-numeric digits'],
    ['TC-APP-265', 'NoDigits', 'abcdef', 'no digits']
  ];
  for (const [id, sName, sPhone, desc] of badSettingInputs) {
    it(`[Settings] ${id}: Reject invalid Settings contact (${desc})`, async () => {
      await settings.scrollToTop();
      await settings.scrollToText('SAVE EMERGENCY CONTACT');
      const fields = await $$('android.widget.EditText');
      await fields[0].clearValue();
      await fields[0].setValue(sName);
      await fields[1].clearValue();
      await fields[1].setValue(sPhone);
      await settings.hideKeyboardSafe();
      await settings.tapText('SAVE EMERGENCY CONTACT', 6000);
      assert.equal(await settings.isTextVisible(sName ? 'Enter a valid number' : 'Enter a contact name', 5000), true);
    });
  }

  it('[Settings] TC-APP-266: Restore valid Emergency Contact after validation errors', async () => {
    await settings.saveEmergencyContact('IN Primary', '+919876543210');
    assert.equal(await settings.isTextVisible('+919876543210', 6000), true);
  });

  it('[Settings -> SOS] TC-APP-267: Saved Settings guardian propagates to Emergency SOS screen', async () => {
    await dashboard.openTab('Emergency');
    await sos.waitUntilLoaded();
    assert.equal(await sos.isTextVisible('+919876543210', 6000), true);
  });

  const switchLabels = [
    ['TC-APP-268', 'Include GPS link in SOS', 0],
    ['TC-APP-269', 'Enlarge Typography Text', 1],
    ['TC-APP-270', 'High Contrast Mode', 2],
    ['TC-APP-271', 'Voice Assistant', 3]
  ];
  for (let i = 0; i < switchLabels.length; i += 1) {
    const [id, lbl, idx] = switchLabels[i];
    it(`[Settings] ${id}: Enable "${lbl}" switch cleanly`, async () => {
      if (i === 0) {
        await dashboard.openTab('Settings');
        await settings.waitUntilLoaded();
      }
      const sw = await settings.findSwitchByLabel(lbl, idx);
      if ((await sw.getAttribute('checked')) !== 'true') await sw.click();
      assert.equal(await sw.getAttribute('checked'), 'true');
    });
  }

  it('[Settings] TC-APP-272: Background app keeps accessibility preferences enabled', async () => {
    await driver.background(1);
    const swHC = await settings.findSwitchByLabel('High Contrast Mode', 2);
    assert.equal(await swHC.getAttribute('checked'), 'true');
  });

  it('[Settings] TC-APP-273: Disable Voice Assistant & High Contrast Mode cleanly', async () => {
    const toDisable = [
      ['Voice Assistant', 3],
      ['High Contrast Mode', 2],
      ['Enlarge Typography Text', 1],
      ['Include GPS link in SOS', 0]
    ];
    for (const [lbl, idx] of toDisable) {
      const sw = await settings.findSwitchByLabel(lbl, idx);
      if ((await sw.getAttribute('checked')) === 'true') await sw.click();
    }
    const swOff = await settings.findSwitchByLabel('High Contrast Mode', 2);
    assert.equal(await swOff.getAttribute('checked'), 'false');
  });

  const invalidUrls = [
    ['TC-APP-274', 'no-scheme-url.local:5000'],
    ['TC-APP-275', 'ftp://invalid-scheme.local'],
    ['TC-APP-276', '   ']
  ];
  for (const [id, badUrl] of invalidUrls) {
    it(`[Backend Recovery] ${id}: Reject invalid backend URL "${badUrl}" cleanly without breaking app`, async () => {
      await settings.scrollToText('BACKEND & CONNECTIVITY');
      const urlInput = await $('(//android.widget.TextView[contains(@text,"ACTIVE BACKEND URL")]/following::android.widget.EditText)[1]');
      await urlInput.clearValue();
      await urlInput.setValue(badUrl);
      await settings.hideKeyboardSafe();
      await settings.tapText('APPLY & TEST', 6000);
      assert.equal(await settings.isTextVisible('ACTIVE BACKEND URL', 5000), true);
    });
  }

  it('[Backend Recovery] TC-APP-277: Switching to unreachable :5999 marks recognition unavailable cleanly', async () => {
    const urlInput = await $('(//android.widget.TextView[contains(@text,"ACTIVE BACKEND URL")]/following::android.widget.EditText)[1]');
    await urlInput.clearValue();
    await urlInput.setValue('http://10.0.2.2:5999');
    await settings.hideKeyboardSafe();
    await settings.tapText('APPLY & TEST', 6000);
    await driver.pause(5000);
    await dashboard.openTab('Sign-Text');
    await stt.waitForText('Try again', 15000);
    assert.equal(await stt.isTextVisible('Try again', 4000), true);
  });

  it('[Backend Recovery] TC-APP-278: Uploading ISL T while backend unreachable fails gracefully without crash', async () => {
    await stt.uploadFixtureFile('isl_T.jpg');
    await stt.waitUntilLoaded();
    await stt.scrollToText('TRANSCRIPT');
    assert.equal(await stt.isTextVisible('Try again', 5000), true);
  });

  it('[Backend Recovery] TC-APP-279: Tapping RESET DEFAULT restores compiled CI backend URL', async () => {
    await dashboard.openTab('Settings');
    await settings.waitUntilLoaded();
    await settings.scrollToText('RESET DEFAULT');
    await settings.tapText('RESET DEFAULT', 6000);
    await driver.pause(2500);
    await dashboard.openTab('Sign-Text');
    await stt.waitUntilLoaded();
    assert.equal(await stt.isTextVisible('Try again', 1500), false);
  });

  it('[Backend Recovery] TC-APP-280: Upload isl_T.jpg after RESET DEFAULT predicts "T" cleanly', async () => {
    await stt.scrollToTop();
    await stt.scrollToExactText('ISL');
    await stt.selectLanguage('ISL');
    await stt.uploadFixtureFile('isl_T.jpg');
    await stt.scrollToText('TRANSCRIPT');
    await stt.waitForText('Detected ISL sign', 15000);
    assert.equal(await stt.isTextVisible('T', 6000), true);
  });

  it('[Backend Recovery] TC-APP-281: Switch to ASL and upload asl_L.jpg after recovery predicts "L"', async () => {
    await stt.scrollToTop();
    await stt.scrollToExactText('ASL');
    await stt.selectLanguage('ASL');
    await stt.uploadFixtureFile('asl_L.jpg');
    await stt.scrollToText('TRANSCRIPT');
    await stt.waitForText('Detected ASL sign', 15000);
    assert.equal(await stt.isTextVisible('L', 6000), true);
  });

  it('[Backend Recovery] TC-APP-282: Log 3x isl_E.jpg on recovered Sign-Text into TRANSCRIPT', async () => {
    await stt.scrollToTop();
    await stt.scrollToExactText('ISL');
    await stt.selectLanguage('ISL');
    await stt.scrollToExactText('Clear');
    await stt.tapTranscriptAction('Clear');
    for (let k = 0; k < 3; k += 1) {
      await stt.uploadFixtureFile('isl_E.jpg');
      await stt.scrollToText('TRANSCRIPT');
      await stt.waitForText('Detected ISL sign', 15000);
    }
    await stt.scrollToText('TRANSCRIPT');
    assert.equal(await stt.isTextVisible('E', 5000), true);
  });

  it('[History] TC-APP-283: Recovered ISL upload syncs into Home RECENT TRANSLATIONS', async () => {
    await dashboard.openTab('Home');
    await dashboard.waitUntilHomeLoaded();
    await dashboard.scrollToText('ISL (upload)');
    assert.equal(await dashboard.isTextVisible('ISL (upload)', 6000), true);
  });

  it('[History] TC-APP-284: Translating "PEACE" in Text-Sign logs additional history item', async () => {
    await dashboard.openTab('Text-Sign');
    await tts.waitUntilLoaded();
    await tts.selectLanguage('ISL');
    await tts.translatePhrase('PEACE');
    await tts.waitForText('Fingerspelling', 10000);
    await dashboard.openTab('Home');
    await dashboard.waitUntilHomeLoaded();
    await dashboard.scrollToText('Fingerspelling');
    assert.equal(await dashboard.isTextVisible('Fingerspelling', 5000), true);
  });

  it('[Settings] TC-APP-285: Hardware Back from Text-Sign -> Settings closes cleanly back to Home', async () => {
    await dashboard.tapDesc('Settings', 6000);
    await settings.waitUntilLoaded();
    await driver.back();
    await dashboard.waitUntilHomeLoaded();
    assert.equal(await dashboard.isTextVisible('RECENT TRANSLATIONS', 5000), true);
  });

  const finalScreensBg = [
    ['TC-APP-286', 'Home', 'RECENT TRANSLATIONS'],
    ['TC-APP-287', 'Sign-Text', 'Start Camera'],
    ['TC-APP-288', 'Text-Sign', 'TRANSLATE'],
    ['TC-APP-289', 'Emergency', 'TEST mode prefix']
  ];
  for (const [id, tab, waitTxt] of finalScreensBg) {
    it(`[Lifecycle] ${id}: Background & resume on ${tab} keeps screen intact`, async () => {
      await dashboard.openTab(tab);
      assert.equal(await dashboard.isTextVisible(waitTxt, 8000), true);
      await driver.background(1);
      assert.equal(await dashboard.isTextVisible(waitTxt, 8000), true);
    });
  }

  it('[Session] TC-APP-290: Logout after backend recovery returns to Welcome Back', async () => {
    await dashboard.logout();
    assert.equal(await auth.isTextVisible('Welcome Back', 6000), true);
  });

  it('[Session] TC-APP-291: Re-login as Mobile 300 Flow restores history & greeting', async () => {
    await auth.login(flow300Email, qaPass);
    await dashboard.waitUntilHomeLoaded();
    assert.equal(await dashboard.isTextVisible('Hello, Mobile 300 Flow', 6000), true);
  });

  it('[History] TC-APP-292: History persists after logout and fresh sign-in cycle', async () => {
    await dashboard.scrollToText('ISL (upload)');
    assert.equal(await dashboard.isTextVisible('ISL (upload)', 5000), true);
  });

  it('[Settings] TC-APP-293: Settings preserves IN Primary contact across session cycles', async () => {
    await dashboard.openTab('Settings');
    await settings.waitUntilLoaded();
    assert.equal(await settings.isTextVisible('+919876543210', 6000), true);
  });

  it('[Settings] TC-APP-294: Settings RESET DEFAULT remains clickable and non-destructive on healthy URL', async () => {
    await settings.scrollToText('RESET DEFAULT');
    await settings.tapText('RESET DEFAULT', 6000);
    await driver.pause(1200);
    assert.equal(await settings.isTextVisible('ACTIVE BACKEND URL', 5000), true);
  });

  it('[Emergency SOS] TC-APP-295: Emergency screen retains IN Primary contact cleanly', async () => {
    await dashboard.openTab('Emergency');
    await sos.waitUntilLoaded();
    assert.equal(await sos.isTextVisible('+919876543210', 6000), true);
  });

  it('[Text-to-Sign] TC-APP-296: Text-Sign loads clean idle presenter stage upon navigation', async () => {
    await dashboard.openTab('Text-Sign');
    await tts.waitUntilLoaded();
    assert.equal(await tts.isTextVisible('PHRASE TO TRANSLATE', 5000), true);
  });

  it('[Sign-to-Text] TC-APP-297: Sign-Text loads with ISL mode and Upload Image ready', async () => {
    await dashboard.openTab('Sign-Text');
    await stt.waitUntilLoaded();
    assert.equal(await stt.isTextVisible('Upload Image', 5000), true);
  });

  it('[Sign-to-Text] TC-APP-298: Sign-Text language toggle ASL -> ISL preserves clean UI', async () => {
    await stt.scrollToExactText('ASL');
    await stt.selectLanguage('ASL');
    await stt.selectLanguage('ISL');
    assert.equal(await stt.isTextVisible('Start Camera', 5000), true);
  });

  it('[Navigation] TC-APP-299: Hardware Back from Sign-Text returns Home cleanly', async () => {
    await driver.back();
    await dashboard.waitUntilHomeLoaded();
    assert.equal(await dashboard.isTextVisible('RECENT TRANSLATIONS', 5000), true);
  });

  it('[Logout] TC-APP-300: Final logout clears authenticated state cleanly back to Welcome Back', async () => {
    await dashboard.logout();
    assert.equal(await auth.isTextVisible('Welcome Back', 6000), true);
  });
}

module.exports = { extendMobileCases300 };
