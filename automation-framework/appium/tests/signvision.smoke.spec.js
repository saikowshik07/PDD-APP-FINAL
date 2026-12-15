const assert = require('node:assert/strict');
const AndroidAuthPage = require('../pages/AndroidAuthPage');
const AndroidDashboardPage = require('../pages/AndroidDashboardPage');
const AndroidSignToTextPage = require('../pages/AndroidSignToTextPage');
const AndroidTextToSignPage = require('../pages/AndroidTextToSignPage');

describe('SignVision AI — Android Appium Core Smoke Suite', function () {
  this.timeout(300000);

  const auth = new AndroidAuthPage();
  const dashboard = new AndroidDashboardPage();
  const stt = new AndroidSignToTextPage();
  const tts = new AndroidTextToSignPage();

  const qaEmail = `app_smoke_${Date.now()}@signvision.local`;
  const qaPass = 'MobileSmoke123!';

  it('[Login] TC-APP-SMK-01: Cold launch reaches Welcome Back without legacy status banner', async () => {
    await auth.waitUntilLoaded();
    assert.equal(await auth.isTextVisible('Welcome Back', 5000), true);
    assert.equal(await auth.isTextVisible('Backend & models ready', 1500), false);
  });

  it('[Dashboard] TC-APP-SMK-02: Fresh signup opens Home Dashboard without Universal Study Hub', async () => {
    await auth.register({
      name: 'Appium Smoke User',
      email: qaEmail,
      password: qaPass,
      userTypeLabel: 'General Public'
    });
    await dashboard.waitUntilHomeLoaded();
    assert.equal(await dashboard.isTextVisible('Sign to Text', 5000), true);
    assert.equal(await dashboard.isTextVisible('Text to Sign', 5000), true);
    assert.equal(await dashboard.isTextVisible('Universal Study Hub', 1500), false);
  });

  it('[Features] TC-APP-SMK-03: Sign-to-Text and Text-to-Sign core screens render and translate Hello', async () => {
    await dashboard.openTab('Sign-Text');
    await stt.waitUntilLoaded();
    assert.equal(await stt.isTextVisible('Start Camera', 5000), true);

    await dashboard.openTab('Text-Sign');
    await tts.waitUntilLoaded();
    await tts.selectLanguage('ISL');
    await tts.translatePhrase('Hello');
    await tts.waitForText('Fingerspelling', 10000);
    assert.equal(await tts.isTextVisible('Fingerspelling', 4000), true);
  });

  it('[Logout] TC-APP-SMK-04: Logout clears session and returns to Welcome Back', async () => {
    await dashboard.openTab('Settings');
    await dashboard.tapText('LOGOUT', 6000);
    await auth.waitUntilLoaded();
    assert.equal(await auth.isTextVisible('Welcome Back', 5000), true);
  });
});
