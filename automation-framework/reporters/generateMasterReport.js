const { loadSuiteResults } = require('../utils/resultStore');
const { writeMasterWorkbook, computeStats } = require('./excelReporter');
const { writeHtmlReport } = require('./htmlReporter');

async function generateMasterReport() {
  const suites = [
    { key: 'selenium', label: 'Selenium E2E', sheetTab: 'Selenium' },
    { key: 'security', label: 'Vulnerability & Security', sheetTab: 'Security' },
    { key: 'load', label: 'Load & Performance', sheetTab: 'Load' },
    { key: 'appium', label: 'Appium Android E2E', sheetTab: 'Appium' }
  ];

  const entries = [];
  for (const s of suites) {
    const data = loadSuiteResults(s.key);
    if (data && Array.isArray(data.results)) {
      entries.push({
        label: s.label,
        sheetTab: `${s.sheetTab} (${data.results.length})`,
        results: data.results
      });
    }
  }

  if (entries.length === 0) {
    throw new Error('No suite result JSON files found in reports/data/. Run suites first.');
  }

  const xlsxPath = await writeMasterWorkbook(entries);
  const htmlPath = writeHtmlReport('Master_Report.html', 'SignVision AI Vi v3 — Master Test Execution Report', entries);

  const summary = entries.map((e) => ({ suite: e.label, ...computeStats(e.results) }));
  const totalAll = computeStats(entries.flatMap((e) => e.results));
  console.log('Master Summary:', JSON.stringify({ suites: summary, overall: totalAll }, null, 2));
  console.log('Master Excel:', xlsxPath);
  console.log('Master HTML:', htmlPath);
  return { xlsxPath, htmlPath, summary, overall: totalAll };
}

if (require.main === module) {
  generateMasterReport().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = { generateMasterReport };
