const fs = require('fs');
const path = require('path');

const REPORTS_DIR = path.resolve(__dirname, '../reports');
const SCREENSHOTS_DIR = path.join(REPORTS_DIR, 'screenshots');
const DATA_DIR = path.join(REPORTS_DIR, 'data');

function ensureDirs() {
  fs.mkdirSync(REPORTS_DIR, { recursive: true });
  fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function saveSuiteResults(suiteKey, suiteTitle, results, meta = {}) {
  ensureDirs();
  const payload = {
    suiteKey,
    suiteTitle,
    generatedAt: new Date().toISOString(),
    meta,
    results
  };
  const outFile = path.join(DATA_DIR, `${suiteKey}.json`);
  fs.writeFileSync(outFile, JSON.stringify(payload, null, 2), 'utf8');
  return outFile;
}

function loadSuiteResults(suiteKey) {
  const filePath = path.join(DATA_DIR, `${suiteKey}.json`);
  if (!fs.existsSync(filePath)) return null;
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function createRecord({
  id,
  module,
  description,
  expectedResult,
  actualResult,
  status,
  executionTimeMs,
  screenshotPath = null
}) {
  return {
    id,
    module,
    description,
    expectedResult,
    actualResult,
    status, // 'Passed' | 'Failed'
    executionTime: `${Math.max(1, Math.round(executionTimeMs || 1))} ms`,
    executionTimeMs: Math.max(1, Math.round(executionTimeMs || 1)),
    screenshotPath
  };
}

module.exports = {
  REPORTS_DIR,
  SCREENSHOTS_DIR,
  DATA_DIR,
  ensureDirs,
  saveSuiteResults,
  loadSuiteResults,
  createRecord
};
