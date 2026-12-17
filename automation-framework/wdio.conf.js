const fs = require('fs');
const path = require('path');
const { createRecord, saveSuiteResults, SCREENSHOTS_DIR, ensureDirs } = require('./utils/resultStore');
const { writeSuiteWorkbook } = require('./reporters/excelReporter');
const { writeHtmlReport } = require('./reporters/htmlReporter');

const APK_PATH =
  process.env.APK_PATH ||
  path.resolve(__dirname, '../mobile/app/build/outputs/apk/debug/app-debug.apk');

const recorded = [];

exports.config = {
  runner: 'local',
  autoCompileOpts: {
    autoCompile: false
  },
  specs: ['./appium/tests/signvision.mobile.spec.js'],
  maxInstances: 1,
  capabilities: [
    {
      platformName: 'Android',
      'appium:deviceName': process.env.ANDROID_DEVICE_NAME || 'Android Emulator',
      ...(process.env.ANDROID_PLATFORM_VERSION
        ? { 'appium:platformVersion': process.env.ANDROID_PLATFORM_VERSION }
        : {}),
      'appium:automationName': 'UiAutomator2',
      // Use Android's XPath 1 engine for following:: selectors (XPath 2 throws ListItr casts).
      'appium:settings[enforceXPath1]': true,
      'appium:app': APK_PATH,
      'appium:appPackage': 'com.example.signvisionai',
      'appium:appActivity': 'com.example.signvisionai.MainActivity',
      'appium:autoGrantPermissions': true,
      'appium:noReset': false,
      'appium:disableWindowAnimation': true,
      'appium:adbExecTimeout': 90000,
      'appium:uiautomator2ServerLaunchTimeout': 90000,
      'appium:uiautomator2ServerInstallTimeout': 90000,
      'appium:newCommandTimeout': 240
    }
  ],
  logLevel: 'warn',
  bail: 0,
  port: Number(process.env.APPIUM_PORT || 4723),
  path: '/',
  framework: 'mocha',
  reporters: ['spec'],
  mochaOpts: {
    ui: 'bdd',
    timeout: 900000
  },

  onPrepare: () => {
    ensureDirs();
    recorded.length = 0;
    const rawFile = path.join(__dirname, 'reports/data/_wdio_appium.jsonl');
    if (fs.existsSync(rawFile)) fs.unlinkSync(rawFile);
  },

  afterTest: async (test, context, { error, duration, passed }) => {
    const match = test.title.match(/^\[(.*?)\]\s+(TC-APP-\d+):\s+(.*)$/);
    const mod = match ? match[1] : 'Mobile';
    const id = match ? match[2] : `TC-APP-${String(recorded.length + 1).padStart(3, '0')}`;
    const desc = match ? match[3] : test.title;

    let screenshotPath = null;
    if (!passed) {
      try {
        screenshotPath = path.join(SCREENSHOTS_DIR, `${id}.png`);
        await browser.saveScreenshot(screenshotPath);
      } catch {
        screenshotPath = null;
      }
    }

    const rec = createRecord({
      id,
      module: mod,
      description: desc,
      expectedResult: `${desc} succeeds on Android`,
      actualResult: passed ? `${desc} verified on Android` : error?.message || 'Test failed',
      status: passed ? 'Passed' : 'Failed',
      executionTimeMs: duration || 10,
      screenshotPath
    });

    recorded.push(rec);
    const rawFile = path.join(__dirname, 'reports/data/_wdio_appium.jsonl');
    fs.appendFileSync(rawFile, JSON.stringify(rec) + '\n');
  },

  onComplete: async () => {
    const rawFile = path.join(__dirname, 'reports/data/_wdio_appium.jsonl');
    const results = fs.existsSync(rawFile)
      ? fs
          .readFileSync(rawFile, 'utf8')
          .trim()
          .split(/\r?\n/)
          .filter(Boolean)
          .map((line) => JSON.parse(line))
      : recorded;

    saveSuiteResults('appium', 'Appium Android E2E (SignVision AI Vi v3)', results);
    await writeSuiteWorkbook(
      'Appium_Report.xlsx',
      'SignVision AI Vi v3 — Appium Android E2E Report (30 Tests)',
      'Appium Android E2E',
      results
    );
    writeHtmlReport('Appium_Report.html', 'SignVision AI Vi v3 — Appium Android E2E Report', [
      { label: 'Appium Android E2E', results }
    ]);
  }
};
