const { execFileSync, spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const Mocha = require('mocha');
const { remote } = require('webdriverio');
const { createRecord, saveSuiteResults, SCREENSHOTS_DIR, ensureDirs } = require('../utils/resultStore');
const { writeSuiteWorkbook } = require('../reporters/excelReporter');
const { writeHtmlReport } = require('../reporters/htmlReporter');
const { writeGithubStepSummary, formatStandardSuiteSummary } = require('../reporters/stepSummary');

const APK_PATH =
  process.env.APK_PATH ||
  path.resolve(__dirname, '../../mobile/app/build/outputs/apk/debug/app-debug.apk');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function resolveAdbPath() {
  if (process.env.ANDROID_HOME) {
    return path.join(process.env.ANDROID_HOME, 'platform-tools', process.platform === 'win32' ? 'adb.exe' : 'adb');
  }
  if (process.platform === 'win32' && process.env.LOCALAPPDATA) {
    return path.join(process.env.LOCALAPPDATA, 'Android', 'Sdk', 'platform-tools', 'adb.exe');
  }
  return 'adb';
}

function hasConnectedAndroidDevice() {
  try {
    const out = execFileSync(resolveAdbPath(), ['devices'], { encoding: 'utf8' });
    return out
      .split(/\r?\n/)
      .slice(1)
      .some((line) => /\bdevice\b/.test(line));
  } catch {
    return false;
  }
}

async function isAppiumListening(port = 4723) {
  try {
    const res = await fetch(`http://127.0.0.1:${port}/status`);
    return res.ok;
  } catch {
    return false;
  }
}

async function runAppiumSuite() {
  const suiteStartedAt = Date.now();
  if (!process.env.ANDROID_HOME && process.platform === 'win32' && process.platform === 'win32' && process.env.LOCALAPPDATA) {
    const sdk = path.join(process.env.LOCALAPPDATA, 'Android', 'Sdk');
    process.env.ANDROID_HOME = sdk;
    process.env.ANDROID_SDK_ROOT = sdk;
    process.env.PATH = `${path.join(sdk, 'platform-tools')};${process.env.PATH || ''}`;
  }

  const port = Number(process.env.APPIUM_PORT || 4723);
  if (!hasConnectedAndroidDevice()) {
    console.error('No booted Android emulator or USB device found (`adb devices` empty).');
    process.exitCode = 2;
    return false;
  }

  let appiumProc = null;
  if (!(await isAppiumListening(port))) {
    const appiumJs = path.resolve(__dirname, '../node_modules/appium/index.js');
    appiumProc = spawn(process.execPath, [appiumJs, '--port', String(port)], {
      cwd: path.resolve(__dirname, '..'),
      stdio: 'inherit'
    });
    for (let i = 0; i < 40; i += 1) {
      if (await isAppiumListening(port)) break;
      await sleep(500);
    }
  }

  let client = null;
  const results = [];
  ensureDirs();

  try {
    client = await remote({
      hostname: '127.0.0.1',
      port,
      path: '/',
      logLevel: 'error',
      connectionRetryTimeout: 120000,
      connectionRetryCount: 2,
      capabilities: {
        platformName: 'Android',
        'appium:deviceName': process.env.ANDROID_DEVICE_NAME || 'Android Emulator',
        ...(process.env.ANDROID_PLATFORM_VERSION
          ? { 'appium:platformVersion': process.env.ANDROID_PLATFORM_VERSION }
          : {}),
        'appium:automationName': 'UiAutomator2',
        // Use Android's XPath 1 engine for following:: selectors (XPath 2 throws ListItr casts).
        'appium:settings[enforceXPath1]': true,
        // Preview and animation frames keep Compose busy. Use explicit element waits.
        'appium:settings[waitForIdleTimeout]': 500,
        'appium:settings[waitForSelectorTimeout]': 1000,
        'appium:app': APK_PATH,
        'appium:appPackage': 'com.example.signvisionai',
        'appium:appActivity': 'com.example.signvisionai.MainActivity',
        'appium:autoGrantPermissions': true,
        'appium:noReset': false,
        'appium:disableWindowAnimation': true,
        'appium:adbExecTimeout': 90000,
        'appium:uiautomator2ServerLaunchTimeout': 90000,
        'appium:uiautomator2ServerInstallTimeout': 90000,
        'appium:newCommandTimeout': 300
      }
    });

    global.driver = client;
    global.browser = client;
    global.$ = (selector) => client.$(selector);
    global.$$ = (selector) => client.$$(selector);

    const isSmoke = process.env.APPIUM_SMOKE === 'true';
    const specFile = isSmoke
      ? path.resolve(__dirname, '../appium/tests/signvision.smoke.spec.js')
      : path.resolve(__dirname, '../appium/tests/signvision.mobile.spec.js');
    const mocha = new Mocha({ ui: 'bdd', timeout: 120000, reporter: 'spec' });
    mocha.addFile(specFile);

    const pendingShots = [];
    await new Promise((resolve) => {
      const runner = mocha.run(() => resolve());
      runner.on('pass', (test) => {
        const m = test.title.match(/^\[(.*?)\]\s+(TC-APP-(?:SMK-)?\d+):\s+(.*)$/);
        results.push(
          createRecord({
            id: m ? m[2] : `TC-APP-${String(results.length + 1).padStart(3, '0')}`,
            module: m ? m[1] : 'Mobile',
            description: m ? m[3] : test.title,
            expectedResult: `${m ? m[3] : test.title} succeeds on Android`,
            actualResult: `${m ? m[3] : test.title} verified on Android`,
            status: 'Passed',
            executionTimeMs: typeof test.duration === 'number' ? test.duration : 0
          })
        );
      });
      runner.on('fail', (test, err) => {
        const m = test.title.match(/^\[(.*?)\]\s+(TC-APP-(?:SMK-)?\d+):\s+(.*)$/);
        const id = m ? m[2] : `TC-APP-${String(results.length + 1).padStart(3, '0')}`;
        console.error(id, err.message?.split('\n')[0]?.slice(0, 300));
        const shotPath = path.join(SCREENSHOTS_DIR, `${id}.png`);
        const rec = createRecord({
          id,
          module: m ? m[1] : 'Mobile',
          description: m ? m[3] : test.title,
          expectedResult: `${m ? m[3] : test.title} succeeds on Android`,
          actualResult: err?.message || 'Test failed',
          status: 'Failed',
          executionTimeMs: typeof test.duration === 'number' ? test.duration : 0,
          screenshotPath: null
        });
        results.push(rec);
        pendingShots.push(
          client
            .saveScreenshot(shotPath)
            .then(() => {
              if (fs.existsSync(shotPath)) rec.screenshotPath = shotPath;
            })
            .catch(() => {})
        );
      });
    });
    await Promise.all(pendingShots);

    if (isSmoke) {
      const htmlPath = writeHtmlReport('Appium_Smoke_Report.html', 'SignVision AI — Appium Core Smoke Report', [
        { label: 'Appium Core Smoke', results }
      ]);
      const passed = results.filter((r) => r.status === 'Passed').length;
      const failed = results.length - passed;
      console.log(`\nAppium Smoke Complete: ${results.length} Total | ${passed} Passed | ${failed} Failed`);
      console.log(`HTML : ${htmlPath}`);
      if (failed > 0) {
        process.exitCode = 1;
      }
      return failed === 0;
    }

    saveSuiteResults('appium', 'Appium Android E2E (SignVision AI Vi v3)', results);
    const xlsxPath = await writeSuiteWorkbook(
      'Appium_Report.xlsx',
      `SignVision AI Vi v3 — Appium Android E2E Report (${results.length} Tests)`,
      'Appium Android E2E',
      results
    );
    const htmlPath = writeHtmlReport('Appium_Report.html', 'SignVision AI Vi v3 — Appium Android E2E Report', [
      { label: 'Appium Android E2E', results }
    ]);
    const passed = results.filter((r) => r.status === 'Passed').length;
    const failed = results.length - passed;
    const suiteDurationMs = Date.now() - suiteStartedAt;
    writeGithubStepSummary(
      formatStandardSuiteSummary({
        title: 'Android Appium E2E Automation — 300 Cases',
        results,
        durationMs: suiteDurationMs
      })
    );
    console.log(`\nAppium Suite Complete: ${results.length} Total | ${passed} Passed | ${failed} Failed (${suiteDurationMs} ms)`);
    console.log(`Excel: ${xlsxPath}`);
    console.log(`HTML : ${htmlPath}`);
    if (failed > 0) process.exitCode = 1;
    return failed === 0;
  } finally {
    if (client) {
      await client.deleteSession().catch(() => {});
    }
    try {
      const envPath = path.resolve(__dirname, '../../.env');
      if (fs.existsSync(envPath)) {
        const env = {};
        for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
          const t = line.trim();
          if (!t || t.startsWith('#') || !t.includes('=')) continue;
          const idx = t.indexOf('=');
          env[t.slice(0, idx).trim()] = t.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
        }
        if (env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY) {
          await fetch(`${env.SUPABASE_URL}/rest/v1/users?email=like.app_qa_*`, {
            method: 'DELETE',
            headers: {
              apikey: env.SUPABASE_SERVICE_ROLE_KEY,
              Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`
            }
          });
        }
      }
    } catch {
      // Ignore cleanup error
    }
    if (appiumProc) {
      try {
        appiumProc.kill('SIGTERM');
      } catch {
        // Ignore
      }
    }
  }
}

if (require.main === module) {
  runAppiumSuite().catch((err) => {
    console.error('Appium runner error:', err);
    process.exit(1);
  });
}

module.exports = { runAppiumSuite, hasConnectedAndroidDevice };
