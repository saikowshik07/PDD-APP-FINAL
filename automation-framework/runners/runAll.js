const { runSeleniumSuite } = require('./runSelenium');
const { runSecuritySuite } = require('./runSecurity');
const { runAppiumSuite, hasConnectedAndroidDevice } = require('./runAppium');
const { generateMasterReport } = require('../reporters/generateMasterReport');

async function runAll() {
  console.log('=== 1/3 Running Selenium E2E Suite (30 Tests) ===');
  await runSeleniumSuite();

  console.log('\n=== 2/3 Running Security & Vulnerability Suite (30 Tests) ===');
  await runSecuritySuite();

  if (process.argv.includes('--include-appium') || hasConnectedAndroidDevice()) {
    console.log('\n=== 3/3 Running Appium Android E2E Suite (30 Tests) ===');
    await runAppiumSuite();
  } else {
    console.log('\n=== 3/3 Skipping Appium locally (no booted Android device; CI workflow runs Appium on API 29 emulator) ===');
  }

  console.log('\n=== Compiling Master Report (Excel + HTML) ===');
  await generateMasterReport();
}

runAll().catch((err) => {
  console.error(err);
  process.exit(1);
});
