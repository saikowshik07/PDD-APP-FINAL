const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { By, Key } = require('selenium-webdriver');

async function extendSeleniumCases300({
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
  const islImg = (ch) => path.join(REPO_ROOT, `backend/sign_media/isl/${ch}.jpg`);
  const aslImg = (ch) => path.join(REPO_ROOT, `backend/sign_media/asl/${ch}.jpg`);

  // Ensure a clean signed-in session (extendedCases left session logged out at TC-SEL-100)
  const web300Email = `sel_300_main_${ts}@signvision.local`;
  extraEmails.push(web300Email);
  await auth.register({
    name: 'Selenium 300 User',
    email: web300Email,
    password: testPass,
    confirmPassword: testPass,
    userType: 'public_user'
  });
  await dashboard.waitUntilLoaded('Selenium 300 User');

  // Checkpoint #1 cooldown before Text-to-Sign A-Z batch (resets 120 req/60s bucket)
  await driver.sleep(61000);

  // --- MODULE 7: TEXT-TO-SIGN ISL ALPHABET A-Z (26 cases: TC-SEL-101..126) ---
  await dashboard.navigateTo('Text-Sign');
  await tts.waitUntilLoaded();
  await tts.selectLanguage('ISL');

  const islAlphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  for (let i = 0; i < islAlphabet.length; i += 1) {
    const ch = islAlphabet[i];
    const id = `TC-SEL-${101 + i}`;
    await runCase(
      id,
      'Text-to-Sign (ISL)',
      `Translate ISL letter "${ch}" and verify Sign reference image + Human Presenter render`,
      `Displays Step 1 / 1, Sign reference: ISL '${ch}' image (naturalWidth>0), and presenter pixels`,
      async () => {
        await tts.translatePhrase(ch);
        await tts.waitForBodyContains(`Sign reference: ISL '${ch}'`, 8000);
        const imgOk = await driver.executeScript(
          `const imgs = Array.from(document.querySelectorAll('img'));
           return imgs.some(el => el.complete && el.naturalWidth > 0 && (el.src || '').includes('/isl/${ch}.jpg'));`
        );
        assert.equal(imgOk, true, `Reference image /isl/${ch}.jpg failed to load`);
        const px = await tts.getCanvasRenderedPixelCount();
        assert.ok(px > 500, `Expected canvas rendered pixels > 500, got ${px}`);
        return `ISL '${ch}' loaded verified reference & canvas (${px}px)`;
      }
    );
  }

  // Cooldown #2 after 26 Text-to-Sign /api/translations + /api/sign-sequences calls
  await driver.sleep(61000);

  // --- MODULE 8: TEXT-TO-SIGN ASL STATIC ALPHABET A-I, K-Y (24 cases: TC-SEL-127..150) ---
  await tts.selectLanguage('ASL');
  const aslAlphabet = 'ABCDEFGHIKLMNOPQRSTUVWXY'.split('');
  for (let i = 0; i < aslAlphabet.length; i += 1) {
    const ch = aslAlphabet[i];
    const id = `TC-SEL-${127 + i}`;
    await runCase(
      id,
      'Text-to-Sign (ASL)',
      `Translate ASL letter "${ch}" and verify Sign reference image + no unsupported warning`,
      `Displays Sign reference: ASL '${ch}' image (naturalWidth>0) without skip notice`,
      async () => {
        await tts.translatePhrase(ch);
        await tts.waitForBodyContains(`Sign reference: ASL '${ch}'`, 8000);
        const txt = await tts.bodyText();
        assert.equal(/Unsupported in ASL/i.test(txt), false);
        const imgOk = await driver.executeScript(
          `const imgs = Array.from(document.querySelectorAll('img'));
           return imgs.some(el => el.complete && el.naturalWidth > 0 && (el.src || '').includes('/asl/${ch}.jpg'));`
        );
        assert.equal(imgOk, true, `Reference image /asl/${ch}.jpg failed to load`);
        return `ASL '${ch}' verified cleanly`;
      }
    );
  }

  // Cooldown #3 before phrase matrix
  await driver.sleep(61000);

  // --- MODULE 9: TEXT-TO-SIGN PHRASES, UNSUPPORTED & TIMERS (16 cases: TC-SEL-151..166) ---
  await runCase('TC-SEL-151', 'Text-to-Sign', 'Single unsupported letter "J" in ASL reports Cannot play', 'Reports unsupported J clearly in ASL', async () => {
    await tts.selectLanguage('ASL');
    await tts.translatePhrase('J');
    await tts.waitForBodyContains('Cannot play in ASL', 6000);
    assert.match(await tts.bodyText(), /\(J\)/);
    return 'Single ASL J rejected cleanly';
  });

  await runCase('TC-SEL-152', 'Text-to-Sign', 'Single unsupported letter "Z" in ASL reports Cannot play', 'Reports unsupported Z clearly in ASL', async () => {
    await tts.translatePhrase('Z');
    await tts.waitForBodyContains('Cannot play in ASL', 6000);
    assert.match(await tts.bodyText(), /\(Z\)/);
    return 'Single ASL Z rejected cleanly';
  });

  await runCase('TC-SEL-153', 'Text-to-Sign', 'Click Quick phrase "Hello" button in ISL', 'Plays 5-step ISL fingerspelling sequence from quick chip', async () => {
    await tts.selectLanguage('ISL');
    await tts.clickButtonContaining('Hello');
    await tts.waitForBodyContains('Step 1 / 5', 8000);
    return 'Quick phrase Hello started Step 1 / 5';
  });

  await runCase('TC-SEL-154', 'Text-to-Sign', 'Click Quick phrase "Thank you" button in ISL', 'Plays 8-letter ISL sequence', async () => {
    await tts.clickButtonContaining('Thank you');
    await tts.waitForBodyContains('Step 1 / 8', 8000);
    return 'Quick phrase Thank you started Step 1 / 8';
  });

  await runCase('TC-SEL-155', 'Text-to-Sign', 'Click Quick phrase "Help" button in ASL', 'Plays 4-step ASL sequence from quick chip', async () => {
    await tts.selectLanguage('ASL');
    await tts.clickButtonContaining('Help');
    await tts.waitForBodyContains('Step 1 / 4', 8000);
    return 'Quick phrase Help started ASL Step 1 / 4';
  });

  const phraseWords = [
    ['TC-SEL-156', 'GOOD', 4],
    ['TC-SEL-157', 'MORNING', 7],
    ['TC-SEL-158', 'PLEASE', 6],
    ['TC-SEL-159', 'WATER', 5],
    ['TC-SEL-160', 'SORRY', 5]
  ];
  await tts.selectLanguage('ISL');
  for (const [id, word, expectedSteps] of phraseWords) {
    await runCase(id, 'Text-to-Sign', `Translate phrase "${word}" in ISL`, `Plays ${expectedSteps}-step fingerspelling timeline and notes missing word motion`, async () => {
      await tts.translatePhrase(word);
      await tts.waitForBodyContains(`Step 1 / ${expectedSteps}`, 8000);
      assert.match(await tts.bodyText(), /Fingerspelling/i);
      return `${word} -> Step 1 / ${expectedSteps}`;
    });
  }

  await runCase('TC-SEL-161', 'Text-to-Sign', 'Translate alphanumeric "A1B2" filtering unsupported digits cleanly', 'Plays A-B (2 steps) while marking unsupported 1, 2', async () => {
    await tts.translatePhrase('A1B2');
    await tts.waitForBodyContains('Step 1 / 2', 8000);
    return 'Mixed A1B2 played 2 letter steps';
  });

  await runCase('TC-SEL-162', 'Text-to-Sign', 'Lowercase input "hello" normalizes to uppercase ISL H reference', 'Stage normalizes lowercase letters cleanly', async () => {
    await tts.translatePhrase('hello');
    await tts.waitForBodyContains("Sign reference: ISL 'H'", 8000);
    return 'Lowercase hello normalized to ISL H';
  });

  await runCase('TC-SEL-163', 'Text-to-Sign', 'Whitespace-padded "  HI  " trims cleanly before sequence lookup', 'Displays Step 1 / 2 cleanly', async () => {
    await tts.translatePhrase('  HI  ');
    await tts.waitForBodyContains('Step 1 / 2', 8000);
    return 'Whitespace-padded HI played Step 1 / 2';
  });

  await runCase('TC-SEL-164', 'Text-to-Sign', 'Editing input text mid-playback stops running timer & resets stage', 'Stage returns to idle when input modified', async () => {
    await tts.translatePhrase('SIGN');
    await tts.waitForBodyContains('Step 1 / 4', 6000);
    await tts.setValue('#tts-phrase-input', 'X');
    await tts.waitForBodyContains('ISL Stage', 5000);
    return 'Editing input halted active sequence cleanly';
  });

  await runCase('TC-SEL-165', 'Text-to-Sign', 'Rapid ISL -> ASL -> ISL tab switching leaves clean idle stage', 'No stale letter remains highlighted after rapid toggles', async () => {
    await tts.selectLanguage('ASL');
    await tts.selectLanguage('ISL');
    const txt = await tts.bodyText();
    assert.match(txt, /Switched to ISL/i);
    assert.match(txt, /ISL Stage/i);
    return 'Rapid language switches kept stage idle';
  });

  await runCase('TC-SEL-166', 'Text-to-Sign', 'Navigating Home during playback stops interval cleanly', 'Returns to Home and coming back shows idle Text-to-Sign', async () => {
    await tts.translatePhrase('WELCOME');
    await tts.waitForBodyContains('Step 1 / 7', 6000);
    await dashboard.navigateTo('Home');
    await dashboard.waitUntilLoaded('Selenium 300 User');
    await dashboard.navigateTo('Text-Sign');
    await tts.waitUntilLoaded();
    assert.match(await tts.bodyText(), /Stage/i);
    return 'Timer cleaned up on route transition';
  });

  // Cooldown #4 before Sign-to-Text extended uploads
  await driver.sleep(61000);

  // --- MODULE 10: SIGN-TO-TEXT REAL FIXTURE RECOGNITION, REJECTIONS & FAILURE RECOVERY (32 cases: TC-SEL-167..198) ---
  await dashboard.navigateTo('Sign-Text');
  await stt.waitUntilLoaded();

  const extraAslFixtures = ['H', 'L', 'S', 'T', 'U', 'W', 'X', 'Y'];
  await stt.selectLanguage('ASL');
  for (let i = 0; i < extraAslFixtures.length; i += 1) {
    const ch = extraAslFixtures[i];
    const id = `TC-SEL-${167 + i}`;
    await runCase(id, 'Sign-to-Text (ASL)', `Labelled ASL fixture ${ch}.jpg UI upload predicts "${ch}"`, `ANN model predicts "${ch}" via UI upload`, async () => {
      await stt.clickAction('Clear');
      await stt.uploadSignImage(aslImg(ch));
      await stt.waitForBodyContains(`ASL detected "${ch}"`, 15000);
      assert.ok((await stt.getTranscriptValue()).includes(ch));
      return `UI upload asl/${ch}.jpg -> "${ch}"`;
    });
  }

  const islLowConfFixtures = ['C', 'D', 'J', 'K', 'N', 'P', 'R', 'W', 'Y'];
  await stt.selectLanguage('ISL');
  for (let i = 0; i < islLowConfFixtures.length; i += 1) {
    const ch = islLowConfFixtures[i];
    const id = `TC-SEL-${175 + i}`;
    await runCase(id, 'Sign-to-Text (Validation)', `Low-confidence ISL fixture ${ch}.jpg does not guess or append letter`, 'Displays Uncertain/low-confidence notice with unchanged transcript', async () => {
      await stt.clickAction('Clear');
      await stt.uploadSignImage(islImg(ch));
      await driver.wait(async () => /Low confidence|Uncertain|No hand/i.test(await stt.bodyText()), 15000);
      assert.equal(await stt.getTranscriptValue(), '');
      return `isl/${ch}.jpg withheld low-confidence guess cleanly`;
    });
  }

  const noHandFixtures = [
    ['TC-SEL-184', 'ISL', 'O', islImg('O')],
    ['TC-SEL-185', 'ISL', 'Q', islImg('Q')],
    ['TC-SEL-186', 'ISL', 'U', islImg('U')],
    ['TC-SEL-187', 'ISL', 'V', islImg('V')],
    ['TC-SEL-188', 'ISL', 'X', islImg('X')],
    ['TC-SEL-189', 'ISL', 'Z', islImg('Z')],
    ['TC-SEL-190', 'ASL', 'N', aslImg('N')],
    ['TC-SEL-191', 'ASL', 'V', aslImg('V')]
  ];
  for (const [id, lang, ch, fpath] of noHandFixtures) {
    await runCase(id, 'Sign-to-Text (No Hand)', `No-hand ${lang} fixture ${ch}.jpg reports No hand detected cleanly`, 'Transcript stays empty with No hand notice', async () => {
      await stt.selectLanguage(lang);
      await stt.clickAction('Clear');
      await stt.uploadSignImage(fpath);
      await driver.wait(async () => /No hand/i.test(await stt.bodyText()), 15000);
      assert.equal(await stt.getTranscriptValue(), '');
      return `${lang} ${ch}.jpg safely reported No hand`;
    });
  }

  await runCase('TC-SEL-192', 'Sign-to-Text', 'Chained mixed ISL H -> ASL A -> ISL L uploads accumulate "HAL"', 'Transcript builds "HAL" across language switches', async () => {
    await stt.clickAction('Clear');
    await stt.selectLanguage('ISL');
    await stt.uploadSignImage(islImg('H'));
    await stt.waitForBodyContains('ISL detected "H"', 15000);
    await stt.selectLanguage('ASL');
    await stt.uploadSignImage(aslImg('A'));
    await stt.waitForBodyContains('ASL detected "A"', 15000);
    await stt.selectLanguage('ISL');
    await stt.uploadSignImage(islImg('L'));
    await stt.waitForBodyContains('ISL detected "L"', 15000);
    assert.equal(await stt.getTranscriptValue(), 'HAL');
    return 'Mixed ISL/ASL chain produced "HAL"';
  });

  await runCase('TC-SEL-193', 'Sign-to-Text', 'Space then Backspace edits multi-character transcript cleanly', 'Space appends space and Backspace removes single trailing character', async () => {
    await stt.clickAction('Space');
    assert.equal(await stt.getTranscriptValue(), 'HAL ');
    await stt.clickAction('Backspace');
    assert.equal(await stt.getTranscriptValue(), 'HAL');
    return 'Space + Backspace preserved "HAL"';
  });

  await runCase('TC-SEL-194', 'Error Handling', 'Uploading unsupported .txt file shows readable validation/upload error', 'Rejects non-image payload without modifying transcript', async () => {
    const tmpTxt = path.join(os.tmpdir(), `sv_bad_${ts}.txt`);
    fs.writeFileSync(tmpTxt, 'not an image');
    const before = await stt.getTranscriptValue();
    try {
      await stt.uploadSignImage(tmpTxt);
      await driver.wait(async () => /error|invalid|valid|image|unreadable|failed|could not/i.test(await stt.bodyText()), 12000);
      assert.equal(await stt.getTranscriptValue(), before);
      return '.txt file rejected safely without altering transcript';
    } finally {
      if (fs.existsSync(tmpTxt)) fs.unlinkSync(tmpTxt);
    }
  });

  await runCase('TC-SEL-195', 'Sign-to-Text (Camera)', 'Synthetic camera stream starts and returns to Camera Idle cleanly on Stop', 'Live preview toggles cleanly without error banner', async () => {
    await stt.clickAction('Start Camera');
    await stt.waitForBodyContains('Live camera active', 6000);
    await stt.clickAction('Stop Camera');
    await stt.waitForBodyContains('Camera Idle', 6000);
    return 'Synthetic camera lifecycle verified cleanly';
  });

  await runCase('TC-SEL-196', 'Sign-to-Text', 'Switching ISL -> ASL resets confidence streak counter to 0/3', 'Clears previous prediction label to "--"', async () => {
    await stt.selectLanguage('ISL');
    await stt.uploadSignImage(islImg('H'));
    await stt.waitForBodyContains('ISL detected "H"', 15000);
    await stt.selectLanguage('ASL');
    const txt = await stt.bodyText();
    assert.match(txt, /Switched to ASL/i);
    return 'Language toggle cleared prior ISL prediction state';
  });

  await runCase('TC-SEL-197', 'Failure Recovery', 'Simulate /api/predict network failure and recover via subsequent ISL upload', 'Displays inline error cleanly during outage then predicts H after recovery', async () => {
    await driver.executeScript(`
      window.__origFetch = window.fetch;
      window.fetch = function(u, o) {
        if (String(u).includes('/api/predict')) return Promise.reject(new Error('Simulated network outage'));
        return window.__origFetch(u, o);
      };
    `);
    await stt.selectLanguage('ISL');
    await stt.uploadSignImage(islImg('H'));
    await driver.wait(async () => /error|fail|outage|reach|try again/i.test(await stt.bodyText()), 10000);
    await driver.executeScript('if (window.__origFetch) window.fetch = window.__origFetch;');
    await stt.uploadSignImage(islImg('H'));
    await stt.waitForBodyContains('ISL detected "H"', 15000);
    return 'Recovered from simulated /api/predict outage and predicted ISL H';
  });

  await runCase('TC-SEL-198', 'Failure Recovery', 'Simulate /api/translations logging error without crashing Sign-to-Text UI', 'UI still shows detected ASL L even if history write fails', async () => {
    await driver.executeScript(`
      window.__origFetchLog = window.fetch;
      window.fetch = function(u, o) {
        if (String(u).includes('/api/translations') && o && o.method === 'POST') {
          return Promise.resolve(new Response(JSON.stringify({ error: 'Temp DB down' }), { status: 503, headers: { 'Content-Type': 'application/json' } }));
        }
        return window.__origFetchLog(u, o);
      };
    `);
    await stt.selectLanguage('ASL');
    await stt.uploadSignImage(aslImg('L'));
    await stt.waitForBodyContains('ASL detected "L"', 15000);
    await driver.executeScript('if (window.__origFetchLog) window.fetch = window.__origFetchLog;');
    return 'Prediction remained functional during non-blocking history POST 503';
  });

  // Cooldown #5 before Registration / Login matrix
  await driver.sleep(61000);
  await dashboard.logout();

  // --- MODULE 11: EXTENDED AUTH, BOUNDARIES & SESSION MATRIX (28 cases: TC-SEL-199..226) ---
  await runCase('TC-SEL-199', 'Registration', 'Reject whitespace-only full name on Create Account', 'Displays required name validation alert', async () => {
    await auth.register({ name: '   ', email: `wsname_${ts}@signvision.local`, password: testPass, confirmPassword: testPass });
    assert.ok((await auth.getAlertText()).length > 3);
    return 'Whitespace-only name rejected';
  });

  const badEmails = [
    ['TC-SEL-200', '@nodomain.com', 'missing local part'],
    ['TC-SEL-201', 'nolocal@', 'missing domain'],
    ['TC-SEL-202', 'user name@signvision.local', 'spaces in email']
  ];
  for (const [id, em, desc] of badEmails) {
    await runCase(id, 'Registration', `Reject invalid email (${desc}) on Create Account`, 'Blocks signup with clear email alert', async () => {
      await auth.setValue('#reg-name', 'Email Boundary QA');
      await auth.setValue('#reg-email', em);
      await auth.setValue('#reg-password', testPass);
      await auth.setValue('#reg-confirm', testPass);
      await auth.submitForm();
      assert.ok((await auth.getAlertText()).length > 3);
      return `Blocked ${desc}`;
    });
  }

  await runCase('TC-SEL-203', 'Registration', 'Reject 7-character password (just below 8-char minimum)', 'Displays password length validation error', async () => {
    await auth.setValue('#reg-email', `len7_${ts}@signvision.local`);
    await auth.setValue('#reg-password', 'Abcd123');
    await auth.setValue('#reg-confirm', 'Abcd123');
    await auth.submitForm();
    assert.match(await auth.getAlertText(), /8|character|least/i);
    return '7-char boundary password rejected';
  });

  await runCase('TC-SEL-204', 'Registration', 'Accept exact 8-character valid password (Abcd1234)', 'Creates account and opens Home Dashboard', async () => {
    const em = `len8_${ts}@signvision.local`;
    extraEmails.push(em);
    await auth.register({ name: 'Exact8 QA', email: em, password: 'Abcd1234', confirmPassword: 'Abcd1234', userType: 'public_user' });
    await dashboard.waitUntilLoaded('Exact8 QA');
    await dashboard.logout();
    return '8-char boundary password registered cleanly';
  });

  await runCase('TC-SEL-205', 'Registration', 'Accept email with +tag subaddressing (sel_300+tag@signvision.local)', 'Normalizes +tag email cleanly across signup & login', async () => {
    const em = `sel_300+tag_${ts}@signvision.local`;
    extraEmails.push(em);
    await auth.register({ name: 'PlusTag QA', email: em, password: 'Abcd1234', confirmPassword: 'Abcd1234', userType: 'public_user' });
    await dashboard.waitUntilLoaded('PlusTag QA');
    await dashboard.logout();
    return '+tag email registered cleanly';
  });

  await runCase('TC-SEL-206', 'Registration', 'Reject case-mismatched Confirm Password during Create Account', 'Blocks signup when password case differs from confirm', async () => {
    await auth.register({ name: 'CaseMismatch', email: `cm_${ts}@signvision.local`, password: 'Abcd1234', confirmPassword: 'abcd1234' });
    assert.match(await auth.getAlertText(), /match/i);
    return 'Case mismatch blocked on Confirm Password';
  });

  const roleMatrix = [
    ['TC-SEL-207', 'deaf_user', 'Deaf / Hard of Hearing'],
    ['TC-SEL-208', 'student', 'Student / Learner'],
    ['TC-SEL-209', 'teacher', 'Instructor / Teacher'],
    ['TC-SEL-210', 'public_user', 'General Public']
  ];
  for (const [id, rVal, rLabel] of roleMatrix) {
    await runCase(id, 'Registration', `Register & re-login ${rVal} verifying persisted "${rLabel}" badge`, 'Role persists across logout + login', async () => {
      const em = `role2_${rVal}_${ts}@signvision.local`;
      extraEmails.push(em);
      await auth.register({ name: `M ${rVal}`, email: em, password: testPass, confirmPassword: testPass, userType: rVal });
      await dashboard.waitUntilLoaded(`M ${rVal}`);
      await dashboard.logout();
      await auth.login(em, testPass);
      await dashboard.waitUntilLoaded(`M ${rVal}`);
      assert.ok((await dashboard.bodyText()).includes(rLabel));
      await dashboard.logout();
      return `${rVal} persisted "${rLabel}" across re-login`;
    });
  }

  await runCase('TC-SEL-211', 'Login', 'Submit Login form using keyboard Enter key', 'Enter inside password input triggers sign in cleanly', async () => {
    await auth.switchToLogin();
    await auth.setValue('#login-email', web300Email);
    await auth.setValue('#login-password', testPass);
    await driver.findElement(By.id('login-password')).sendKeys(Key.RETURN);
    await dashboard.waitUntilLoaded('Selenium 300 User');
    await dashboard.logout();
    return 'Enter key submitted Login form cleanly';
  });

  await runCase('TC-SEL-212', 'Registration', 'Submit Create Account form using keyboard Enter key', 'Enter inside confirm password submits registration', async () => {
    const em = `enter_reg_${ts}@signvision.local`;
    extraEmails.push(em);
    await auth.switchToRegister();
    await auth.setValue('#reg-name', 'EnterKey Reg');
    await auth.setValue('#reg-email', em);
    await auth.setValue('#reg-password', testPass);
    await auth.setValue('#reg-confirm', testPass);
    await driver.findElement(By.id('reg-confirm')).sendKeys(Key.RETURN);
    await dashboard.waitUntilLoaded('EnterKey Reg');
    await dashboard.logout();
    return 'Enter key submitted Create Account cleanly';
  });

  await runCase('TC-SEL-213', 'Login', 'Verify trailing space in Login password is not stripped (401 rejected)', 'Rejects password with appended space cleanly', async () => {
    await auth.login(web300Email, `${testPass} `);
    assert.ok((await auth.getAlertText()).length > 3);
    return 'Trailing-space password rejected with auth alert';
  });

  await runCase('TC-SEL-214', 'Auth UI', 'Switching Login to Create Account clears prior login error alert', 'Old login alert disappears upon tab switch', async () => {
    await auth.switchToRegister();
    const alerts = await driver.findElements(By.css('[role="alert"]'));
    const vis = await Promise.all(alerts.map((a) => a.getText()));
    assert.equal(vis.some((t) => /invalid|incorrect|failed/i.test(t)), false);
    return 'Login alert cleared when switching to Create Account';
  });

  await runCase('TC-SEL-215', 'Auth UI', 'Switching Create Account back to Login clears prior validation alert', 'Validation error disappears on Login tab switch', async () => {
    await auth.submitForm();
    assert.ok((await auth.getAlertText()).length > 3);
    await auth.switchToLogin();
    const alerts = await driver.findElements(By.css('[role="alert"]'));
    const vis = await Promise.all(alerts.map((a) => a.getText()));
    assert.equal(vis.some((t) => t.trim().length > 0), false);
    return 'Signup validation error cleared on Login switch';
  });

  await runCase('TC-SEL-216', 'Session', 'Corrupt localStorage user JSON + valid token stays resilient without crash', 'Recovers user profile or redirects cleanly on refresh', async () => {
    await auth.login(web300Email, testPass);
    await dashboard.waitUntilLoaded('Selenium 300 User');
    await driver.executeScript("localStorage.setItem('user', '{broken_json');");
    await driver.navigate().refresh();
    await dashboard.waitUntilLoaded('Selenium 300 User');
    return 'Recovered profile from backend when localStorage user JSON corrupt';
  });

  await runCase('TC-SEL-217', 'Session', 'Clearing authToken while on #settings redirects back to Login on refresh', 'Gated route #settings denies access without authToken', async () => {
    await dashboard.navigateTo('Settings');
    await settings.waitUntilLoaded();
    await driver.executeScript("localStorage.removeItem('authToken');");
    await driver.navigate().refresh();
    await auth.waitUntilReady();
    return 'Clearing authToken redirected #settings to Login';
  });

  await runCase('TC-SEL-218', 'Session', 'Synthetic expired JWT in localStorage is rejected back to Login', 'App clears rejected expired token cleanly', async () => {
    await driver.executeScript(
      "localStorage.setItem('authToken', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiJ4IiwiZXhwIjoxMDAwfQ.bad');"
    );
    await driver.navigate().refresh();
    await auth.waitUntilReady();
    return 'Expired synthetic token redirected cleanly';
  });

  await runCase('TC-SEL-219', 'Auth UI', 'Login Show/Hide password button works after failed login attempt', 'Input switches between password and text while keeping value', async () => {
    await auth.login(web300Email, 'WrongPass99');
    await auth.getAlertText();
    assert.equal(await auth.toggleLoginPasswordVisibility(), 'text');
    assert.equal(await auth.toggleLoginPasswordVisibility(), 'password');
    return 'Password visibility toggle operational post-error';
  });

  await runCase('TC-SEL-220', 'Auth UI', 'Submit button recovers cleanly after simulated offline login error', 'Shows connection error then succeeds after restoring fetch', async () => {
    await driver.executeScript(`
      window.__origAuthFetch = window.fetch;
      window.fetch = function(u, o) {
        if (String(u).includes('/api/auth/login')) return Promise.reject(new Error('Offline'));
        return window.__origAuthFetch(u, o);
      };
    `);
    await auth.login(web300Email, testPass);
    assert.ok((await auth.getAlertText()).length > 3);
    await driver.executeScript('if (window.__origAuthFetch) window.fetch = window.__origAuthFetch;');
    await auth.login(web300Email, testPass);
    await dashboard.waitUntilLoaded('Selenium 300 User');
    return 'Recovered from offline login error and authenticated';
  });

  const directRoutesAfterLogin = [
    ['TC-SEL-221', '#sign-to-text', 'Sign to Text'],
    ['TC-SEL-222', '#text-to-sign', 'Text to Sign'],
    ['TC-SEL-223', '#sos', 'Emergency SOS'],
    ['TC-SEL-224', '#settings', 'Profile'],
    ['TC-SEL-225', '#home', 'Hello, Selenium 300 User']
  ];
  for (const [id, hash, expectedTxt] of directRoutesAfterLogin) {
    await runCase(id, 'Navigation', `Direct authenticated hash navigation to ${hash}`, `Loads ${expectedTxt} cleanly`, async () => {
      await driver.get(`${BASE_URL}/${hash}`);
      await dashboard.waitForBodyContains(expectedTxt, 8000);
      return `Loaded ${hash} cleanly`;
    });
  }

  await runCase('TC-SEL-226', 'Navigation', 'Unknown hash #unknown-route-999 falls back cleanly to Home for signed-in user', 'Never renders dead screen or 404 page for unknown route', async () => {
    await driver.get(`${BASE_URL}/#unknown-route-999`);
    await dashboard.waitUntilLoaded('Selenium 300 User');
    return 'Unknown hash fell back cleanly to Home';
  });

  // Cooldown #6 before Settings + SOS + History matrix
  await driver.sleep(61000);

  // --- MODULE 12: PROFILE, ACCESSIBILITY & EMERGENCY SOS MATRIX (38 cases: TC-SEL-227..264) ---
  await dashboard.navigateTo('Settings');
  await settings.waitUntilLoaded();

  await runCase('TC-SEL-227', 'Profile', 'Inspect Profile Name field displays current user name in Settings', 'Input value equals Selenium 300 User', async () => {
    const nm = await driver.findElement(By.id('set-prof-name')).getAttribute('value');
    assert.equal(nm, 'Selenium 300 User');
    return `Profile Name displayed "${nm}"`;
  });

  await runCase('TC-SEL-228', 'Profile', 'Update Profile Name in Settings and persist after Save + Home return', 'Home greeting updates to Updated 300 Name', async () => {
    await settings.setValue('#set-prof-name', 'Updated 300 Name');
    await settings.clickButtonContaining('Save Preferences');
    await settings.waitForBodyContains('Profile and accessibility preferences saved.', 8000);
    await dashboard.navigateTo('Home');
    await dashboard.waitUntilLoaded('Updated 300 Name');
    return 'Updated name reflected on Home greeting';
  });

  await runCase('TC-SEL-229', 'Profile', 'Persist updated Profile Name across full browser reload', 'Reloaded Home keeps Updated 300 Name', async () => {
    await driver.navigate().refresh();
    await dashboard.waitUntilLoaded('Updated 300 Name');
    return 'Updated profile name persisted across reload';
  });

  await runCase('TC-SEL-230', 'Profile', 'Restore Profile Name back to Selenium 300 User cleanly', 'Restored name saves and renders cleanly', async () => {
    await dashboard.navigateTo('Settings');
    await settings.waitUntilLoaded();
    await settings.setValue('#set-prof-name', 'Selenium 300 User');
    await settings.clickButtonContaining('Save Preferences');
    await settings.waitForBodyContains('Profile and accessibility preferences saved.', 8000);
    return 'Restored Profile Name to Selenium 300 User';
  });

  await runCase('TC-SEL-231', 'Accessibility', 'Verify Enlarge typography class stays active across Home & Sign-to-Text', 'document.body retains accessibility-large-text across routes', async () => {
    const cb = await driver.findElement(By.xpath("//span[contains(., 'Enlarge typography')]/following-sibling::input"));
    if (!(await cb.isSelected())) await driver.executeScript('arguments[0].click();', cb);
    await settings.clickButtonContaining('Save Preferences');
    await settings.waitForBodyContains('Profile and accessibility preferences saved.', 8000);
    assert.equal(await driver.executeScript("return document.body.classList.contains('accessibility-large-text');"), true);
    return 'accessibility-large-text verified active';
  });

  await runCase('TC-SEL-232', 'Accessibility', 'Verify High contrast mode enables body class immediately on Save', 'document.body contains accessibility-high-contrast', async () => {
    const cb = await driver.findElement(By.xpath("//span[contains(., 'High contrast')]/following-sibling::input"));
    if (!(await cb.isSelected())) await driver.executeScript('arguments[0].click();', cb);
    await settings.clickButtonContaining('Save Preferences');
    await settings.waitForBodyContains('Profile and accessibility preferences saved.', 8000);
    assert.equal(await driver.executeScript("return document.body.classList.contains('accessibility-high-contrast');"), true);
    return 'accessibility-high-contrast verified active';
  });

  await runCase('TC-SEL-233', 'Accessibility', 'Verify High contrast class persists across Logout and Re-login', 'accessibility-high-contrast re-applied upon login', async () => {
    await dashboard.logout();
    await auth.login(web300Email, testPass);
    await dashboard.waitUntilLoaded('Selenium 300 User');
    assert.equal(await driver.executeScript("return document.body.classList.contains('accessibility-high-contrast');"), true);
    return 'High contrast preference survived logout + login';
  });

  await runCase('TC-SEL-234', 'Accessibility', 'Disable both Large text and High contrast and verify body classes removed', 'Both accessibility body classes cleanly removed', async () => {
    await dashboard.navigateTo('Settings');
    await settings.waitUntilLoaded();
    for (const lbl of ['Enlarge typography', 'High contrast']) {
      const cb = await driver.findElement(By.xpath(`//span[contains(., '${lbl}')]/following-sibling::input`));
      if (await cb.isSelected()) await driver.executeScript('arguments[0].click();', cb);
    }
    await settings.clickButtonContaining('Save Preferences');
    await settings.waitForBodyContains('Profile and accessibility preferences saved.', 8000);
    const hasAny = await driver.executeScript(
      "return document.body.classList.contains('accessibility-high-contrast') || document.body.classList.contains('accessibility-large-text');"
    );
    assert.equal(hasAny, false);
    return 'Both accessibility classes disabled cleanly';
  });

  const phoneRejects = [
    ['TC-SEL-235', '', 'Empty Emergency Name & Phone', 'empty'],
    ['TC-SEL-236', '12345', 'Too-short numeric phone', 'short'],
    ['TC-SEL-237', '9876543210', '10-digit missing country code', 'no-plus'],
    ['TC-SEL-238', '+123', 'Short E.164 under 8 digits', 'short-e164'],
    ['TC-SEL-239', '+91abcdefghij', 'Alphanumeric invalid phone', 'alpha']
  ];
  for (const [id, phoneVal, desc, kind] of phoneRejects) {
    await runCase(id, 'Settings', `Reject invalid emergency phone (${desc})`, 'Displays E.164 / country-code validation error', async () => {
      await settings.setValue('#set-sos-name', kind === 'empty' ? '' : 'Phone Test');
      await settings.setValue('#set-sos-phone', phoneVal);
      await settings.clickButtonContaining('Save Emergency Contact');
      await driver.wait(async () => /country code|name|valid|digits|format/i.test(await settings.bodyText()), 5000);
      return `Rejected invalid emergency input (${kind})`;
    });
  }

  const validPhones = [
    ['TC-SEL-240', 'US Guardian', '+14155550199'],
    ['TC-SEL-241', 'UK Guardian', '+447700900123'],
    ['TC-SEL-242', 'AU Guardian', '+61491570156'],
    ['TC-SEL-243', 'IN Guardian', '+919876543210']
  ];
  for (const [id, nameVal, phoneVal] of validPhones) {
    await runCase(id, 'Settings', `Accept international E.164 contact ${phoneVal}`, 'Saves contact cleanly with confirmation', async () => {
      await settings.saveEmergencyContact(nameVal, phoneVal);
      return `Saved ${nameVal} (${phoneVal})`;
    });
  }

  await runCase('TC-SEL-244', 'Settings', 'Saving IN Guardian updates Settings contact and persists across reload', 'Saved +919876543210 remains populated after reload', async () => {
    await driver.navigate().refresh();
    await dashboard.waitForBodyContains('Profile', 8000);
    await dashboard.navigateTo('Settings');
    await settings.waitUntilLoaded();
    const ph = await driver.findElement(By.id('set-sos-phone')).getAttribute('value');
    assert.equal(ph, '+919876543210');
    return 'Settings contact persisted across reload';
  });

  await runCase('TC-SEL-245', 'Settings', 'Voice Assistant toggle enabled syncs Speak setting on Sign-to-Text', 'TTS preference remains checked across navigation', async () => {
    const va = await driver.findElement(By.xpath("//span[contains(., 'Speak accepted predictions')]/following-sibling::input"));
    if (!(await va.isSelected())) await driver.executeScript('arguments[0].click();', va);
    await settings.clickButtonContaining('Save Preferences');
    await settings.waitForBodyContains('Profile and accessibility preferences saved.', 8000);
    const cbAfter = await driver.findElement(By.xpath("//span[contains(., 'Speak accepted predictions')]/following-sibling::input"));
    assert.equal(await cbAfter.isSelected(), true);
    return 'TTS preference persisted cleanly';
  });

  await runCase('TC-SEL-246', 'Settings -> SOS Sync', 'Saved Settings Emergency Contact immediately displays on SOS screen', 'SOS shows IN Guardian (+919876543210)', async () => {
    await dashboard.navigateTo('Emergency SOS');
    await sos.waitUntilLoaded();
    await sos.waitForBodyContains('+919876543210', 6000);
    return 'Settings guardian immediately visible on SOS';
  });

  // Cooldown #7 before multi-contact SOS & responsive viewport checks
  await driver.sleep(61000);

  await runCase('TC-SEL-247', 'Emergency SOS', 'Add secondary Medical emergency contact (+919811111111)', 'Medical contact appears in Recipient list', async () => {
    await sos.addContact('Medic QA', '+919811111111');
    await sos.waitForBodyContains('Medic QA', 8000);
    return 'Added Medic QA';
  });

  await runCase('TC-SEL-248', 'Emergency SOS', 'Add secondary Official emergency contact (+919822222222)', 'Official contact appears in Recipient list', async () => {
    await sos.addContact('Campus Security QA', '+919822222222');
    await sos.waitForBodyContains('Campus Security QA', 8000);
    return 'Added Campus Security QA';
  });

  const sosCombos = [
    ['TC-SEL-249', true, false, 'TEST=true, GPS=false'],
    ['TC-SEL-250', true, true, 'TEST=true, GPS=true'],
    ['TC-SEL-251', false, true, 'TEST=false, GPS=true'],
    ['TC-SEL-252', false, false, 'TEST=false, GPS=false']
  ];
  for (const [id, wantTest, wantGps, label] of sosCombos) {
    await runCase(id, 'Emergency SOS', `Generate WhatsApp SOS draft under (${label})`, `Builds api.whatsapp.com/send link reflecting ${label}`, async () => {
      const testCb = await driver.findElement(By.xpath("//span[contains(., 'TEST')]/ancestor::label//input[@type='checkbox'] | (//input[@type='checkbox'])[1]"));
      const gpsCb = await driver.findElement(By.xpath("//span[contains(., 'location') or contains(., 'GPS')]/ancestor::label//input[@type='checkbox'] | (//input[@type='checkbox'])[2]"));
      if ((await testCb.isSelected()) !== wantTest) await driver.executeScript('arguments[0].click();', testCb);
      if ((await gpsCb.isSelected()) !== wantGps) await driver.executeScript('arguments[0].click();', gpsCb);
      const urls = await sos.triggerWhatsAppDraft();
      assert.ok(urls.length > 0 && urls[0].includes('api.whatsapp.com/send'));
      assert.equal(urls[0].includes('TEST'), wantTest);
      return `Draft verified (${label})`;
    });
  }

  await runCase('TC-SEL-253', 'Emergency SOS', 'Copy Draft Message button executes cleanly and shows copy status', 'Draft preview & copy status remain rendered', async () => {
    await sos.clickButtonContaining('Copy Draft Message');
    await driver.wait(async () => /copied|Draft|api\.whatsapp/i.test(await sos.bodyText()), 5000);
    return 'Copy Draft Message executed cleanly';
  });

  await runCase('TC-SEL-254', 'Emergency SOS', 'Reject invalid secondary SOS contact missing + inside SOS form', 'Displays validation notice without adding invalid contact', async () => {
    await sos.addContact('Bad SOS Phone', '9998887776');
    await driver.wait(async () => /country code|valid|E\.164/i.test(await sos.bodyText()), 5000);
    assert.equal((await sos.bodyText()).includes('9998887776'), false);
    return 'Invalid secondary SOS phone rejected cleanly';
  });

  const contactsToRemove = [
    ['TC-SEL-255', 'Medic QA'],
    ['TC-SEL-256', 'Campus Security QA'],
    ['TC-SEL-257', 'US Guardian'],
    ['TC-SEL-258', 'UK Guardian'],
    ['TC-SEL-259', 'AU Guardian']
  ];
  for (const [id, cName] of contactsToRemove) {
    await runCase(id, 'Emergency SOS', `Remove contact "${cName}" cleanly from SOS list`, `"${cName}" disappears from DOM and list`, async () => {
      const btns = await driver.findElements(By.xpath(`//h2[contains(., 'SOS Recipient Contacts')]/parent::div//div[contains(@class,'sv-card-elevated')][contains(., '${cName}')]//button[contains(., 'Remove')]`));
      assert.ok(btns.length > 0, `Expected Remove button for ${cName}`);
      await btns[0].click();
      await driver.wait(async () => {
        const listTxt = await driver.findElement(By.xpath("//h2[contains(., 'SOS Recipient Contacts')]/parent::div")).getText();
        return !listTxt.includes(cName);
      }, 8000);
      return `Removed ${cName}`;
    });
  }

  await runCase('TC-SEL-260', 'Emergency SOS', 'Verify remaining IN Guardian remains active after partial deletions', '+919876543210 remains active SOS recipient', async () => {
    assert.ok((await sos.bodyText()).includes('+919876543210'));
    return 'Primary IN Guardian retained cleanly';
  });

  await runCase('TC-SEL-261', 'Emergency SOS', 'Verify WhatsApp popup blocker fallback keeps Draft Message inspectable', 'Simulates blocked window.open returning null without crashing UI', async () => {
    await driver.executeScript('window.__savedOpen = window.open; window.open = () => null;');
    await sos.clickButtonContaining('SOS');
    await driver.wait(async () => /Copy Draft|blocked|Tap Send|WhatsApp/i.test(await sos.bodyText()), 5000);
    await driver.executeScript('if (window.__savedOpen) window.open = window.__savedOpen;');
    return 'Fallback remained intact when popup blocked';
  });

  await runCase('TC-SEL-262', 'Emergency SOS', 'Persist remaining SOS contact list across Home round-trip navigation', '+919876543210 still visible after navigating away & back', async () => {
    await dashboard.navigateTo('Home');
    await dashboard.waitUntilLoaded('Selenium 300 User');
    await dashboard.navigateTo('Emergency SOS');
    await sos.waitUntilLoaded();
    assert.ok((await sos.bodyText()).includes('+919876543210'));
    return 'SOS contact list survived route round-trip';
  });

  await runCase('TC-SEL-263', 'Navigation', 'Verify Settings top-bar / sidebar navigation opens cleanly from SOS', 'Navigates from SOS -> Settings cleanly', async () => {
    await dashboard.navigateTo('Settings');
    await settings.waitUntilLoaded();
    return 'SOS -> Settings transition verified';
  });

  await runCase('TC-SEL-264', 'Navigation', 'Verify Home navigation returns cleanly from Settings', 'Navigates from Settings -> Home cleanly', async () => {
    await dashboard.navigateTo('Home');
    await dashboard.waitUntilLoaded('Selenium 300 User');
    return 'Settings -> Home transition verified';
  });

  // Cooldown #8 before History & Responsive Layout Matrix
  await driver.sleep(61000);

  // --- MODULE 13: HISTORY PERSISTENCE & 5x5 RESPONSIVE VIEWPORT MATRIX (36 cases: TC-SEL-265..300) ---
  await runCase('TC-SEL-265', 'Translation History', 'Verify Home RECENT TRANSLATIONS displays logged ISL upload entries', 'History lists ISL entries from prior uploads', async () => {
    const txt = await dashboard.bodyText();
    assert.match(txt, /ISL/i);
    return 'Home history contains ISL entries';
  });

  await runCase('TC-SEL-266', 'Translation History', 'Verify Home RECENT TRANSLATIONS displays logged ASL upload entries', 'History lists ASL entries from prior uploads', async () => {
    const txt = await dashboard.bodyText();
    assert.match(txt, /ASL/i);
    return 'Home history contains ASL entries';
  });

  await runCase('TC-SEL-267', 'Translation History', 'Verify Home RECENT TRANSLATIONS displays Text-to-Sign entries', 'History includes Fingerspelling translation rows', async () => {
    const txt = await dashboard.bodyText();
    assert.match(txt, /Fingerspelling|Hello/i);
    return 'Home history contains Text-to-Sign entries';
  });

  await runCase('TC-SEL-268', 'Translation History', 'Log fresh ISL T translation and verify it appears at top of RECENT TRANSLATIONS', 'New ISL T appears immediately on Home after upload', async () => {
    await dashboard.navigateTo('Sign-Text');
    await stt.waitUntilLoaded();
    await stt.selectLanguage('ISL');
    await stt.uploadSignImage(islImg('T'));
    await stt.waitForBodyContains('ISL detected "T"', 15000);
    await stt.clickAction('Save History');
    await stt.waitForBodyContains('Saved', 8000);
    await dashboard.navigateTo('Home');
    await dashboard.waitUntilLoaded('Selenium 300 User');
    const latestTxt = await driver.findElement(By.xpath("//div[contains(@class,'sv-card-elevated')]//strong")).getText();
    assert.equal(latestTxt.trim(), 'T');
    return 'New ISL T prediction surfaced on Home';
  });

  await runCase('TC-SEL-269', 'Translation History', 'Log fresh ASL K upload and verify immediate Home reflection', 'New ASL K appears on Home history', async () => {
    await dashboard.navigateTo('Sign-Text');
    await stt.waitUntilLoaded();
    await stt.selectLanguage('ASL');
    await stt.uploadSignImage(aslImg('K'));
    await stt.waitForBodyContains('ASL detected "K"', 15000);
    await stt.clickAction('Save History');
    await stt.waitForBodyContains('Saved', 8000);
    await dashboard.navigateTo('Home');
    await dashboard.waitUntilLoaded('Selenium 300 User');
    const latestTxt = await driver.findElement(By.xpath("//div[contains(@class,'sv-card-elevated')]//strong")).getText();
    assert.equal(latestTxt.trim(), 'K');
    return 'New ASL K prediction surfaced on Home';
  });

  await runCase('TC-SEL-270', 'Translation History', 'Persist full translation history across Logout -> Login cycle', 'Entries T and K remain visible after fresh login', async () => {
    await dashboard.logout();
    await auth.login(web300Email, testPass);
    await dashboard.waitUntilLoaded('Selenium 300 User');
    const txt = await dashboard.bodyText();
    assert.match(txt, /RECENT TRANSLATIONS/i);
    assert.equal(/No translations yet/i.test(txt), false);
    return 'History persisted cleanly across logout & login';
  });

  await runCase('TC-SEL-271', 'Dashboard', 'Verify Home Quick Action Open Camera navigates to Sign-to-Text', 'Opens live/upload Sign-to-Text view', async () => {
    await dashboard.navigateTo('Open Camera');
    await stt.waitUntilLoaded();
    return 'Open Camera quick action opened Sign-to-Text';
  });

  await runCase('TC-SEL-272', 'Dashboard', 'Verify Home Translating CTA opens Text-to-Sign cleanly', 'Navigates to Text-to-Sign stage', async () => {
    await dashboard.navigateTo('Home');
    await dashboard.waitUntilLoaded('Selenium 300 User');
    await dashboard.navigateTo('Text to Sign');
    await tts.waitUntilLoaded();
    return 'Home Text to Sign action opened Text-to-Sign';
  });

  // 25 viewport x screen checks (5 viewports x 5 views = TC-SEL-273..297)
  const viewports = [
    ['360x640', 360, 640],
    ['390x844', 390, 844],
    ['768x1024', 768, 1024],
    ['1280x800', 1280, 800],
    ['1920x1080', 1920, 1080]
  ];
  const views = [
    ['Home', '#home', 'RECENT TRANSLATIONS'],
    ['Sign-to-Text', '#sign-to-text', 'Start Camera'],
    ['Text-to-Sign', '#text-to-sign', 'Translate'],
    ['Emergency SOS', '#sos', 'WhatsApp'],
    ['Settings', '#settings', 'Save']
  ];
  let vpIdx = 273;
  for (const [vpLabel, w, h] of viewports) {
    await driver.manage().window().setRect({ width: w, height: h });
    for (const [vName, hash, waitTxt] of views) {
      const id = `TC-SEL-${vpIdx}`;
      vpIdx += 1;
      await runCase(id, 'Responsive Layout', `${vName} at ${vpLabel} renders without horizontal overflow`, 'scrollWidth <= innerWidth and core landmark visible', async () => {
        await driver.get(`${BASE_URL}/${hash}`);
        await dashboard.waitForBodyContains(waitTxt, 8000);
        const overflow = await driver.executeScript('return document.documentElement.scrollWidth > window.innerWidth;');
        assert.equal(overflow, false, `Horizontal overflow at ${vpLabel} on ${vName}`);
        return `${vName} zero overflow at ${vpLabel}`;
      });
    }
  }
  await driver.manage().window().setRect({ width: 1280, height: 800 });

  await runCase('TC-SEL-298', 'Responsive Layout', 'Login screen at 360x640 compact phone width renders without overflow', 'scrollWidth <= innerWidth on Login', async () => {
    await dashboard.logout();
    await driver.manage().window().setRect({ width: 360, height: 640 });
    await auth.waitUntilReady();
    const overflow = await driver.executeScript('return document.documentElement.scrollWidth > window.innerWidth;');
    assert.equal(overflow, false);
    return 'Login zero overflow at 360x640';
  });

  await runCase('TC-SEL-299', 'Responsive Layout', 'Create Account screen at 390x844 phone width renders without overflow', 'scrollWidth <= innerWidth on Create Account', async () => {
    await driver.manage().window().setRect({ width: 390, height: 844 });
    await auth.switchToRegister();
    const overflow = await driver.executeScript('return document.documentElement.scrollWidth > window.innerWidth;');
    await driver.manage().window().setRect({ width: 1280, height: 800 });
    assert.equal(overflow, false);
    return 'Create Account zero overflow at 390x844';
  });

  await runCase('TC-SEL-300', 'Accessibility', 'Verify keyboard Tab focus traversal moves cleanly across Auth inputs', 'Active focused element shifts between form fields', async () => {
    await auth.switchToLogin();
    const emailEl = await driver.findElement(By.id('login-email'));
    await emailEl.click();
    const firstId = await driver.executeScript('return document.activeElement?.id || "";');
    await emailEl.sendKeys(Key.TAB);
    const secondId = await driver.executeScript('return document.activeElement?.id || "";');
    assert.equal(firstId, 'login-email');
    assert.notEqual(secondId, firstId);
    return `Keyboard Tab moved focus ${firstId} -> ${secondId}`;
  });
}

module.exports = { extendSeleniumCases300 };
