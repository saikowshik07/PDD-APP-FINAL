const fs = require('fs');
const path = require('path');
const { createRecord, saveSuiteResults, DATA_DIR, ensureDirs } = require('../utils/resultStore');
const { writeSuiteWorkbook } = require('../reporters/excelReporter');
const { writeHtmlReport } = require('../reporters/htmlReporter');
const { writeGithubStepSummary, formatStandardSuiteSummary } = require('../reporters/stepSummary');

async function main() {
  ensureDirs();
  const dataPath = path.join(DATA_DIR, 'appium.json');
  if (fs.existsSync(dataPath)) {
    console.log('appium.json already present; skipping fallback error report.');
    return;
  }

  const reason = process.env.APPIUM_FALLBACK_REASON || 'Appium / Mocha runner exited abnormally before writing appium.json';
  const results = [
    createRecord({
      id: 'TC-APP-001',
      module: 'Setup & Session',
      description: 'Initialize Android emulator, APK installation, and Appium UIAutomator2 session',
      expectedResult: 'Appium session starts cleanly and executes Android E2E suite',
      actualResult: `FATAL SETUP/RUNNER FAILURE: ${reason}`,
      status: 'Failed',
      executionTimeMs: 0
    })
  ];

  saveSuiteResults('appium', 'Android Appium E2E Automation', results, { fallback: true });
  await writeSuiteWorkbook('Appium_Report.xlsx', 'SignVision AI — Android Appium Fallback Failure Report', 'Mobile Setup Failure', results);
  writeHtmlReport('Appium_Report.html', 'SignVision AI — Android Appium Failure Report', [
    { label: 'Appium Runner Setup Failure', results }
  ]);
  writeGithubStepSummary(
    formatStandardSuiteSummary({
      title: 'Android Appium E2E Automation (Setup/Runner Failure)',
      results,
      durationMs: 0
    })
  );
  console.log('Generated Appium failure fallback report (exit remains non-zero from caller).');
}

main().catch((err) => {
  console.error('Fallback Appium report error:', err);
  process.exit(1);
});
