const { execFileSync } = require('node:child_process');
const fs = require('fs');
const path = require('path');

const REPORTS_DIR = path.resolve(__dirname, '../reports');
const SCREENSHOTS_DIR = path.join(REPORTS_DIR, 'screenshots');
const DATA_DIR = path.join(REPORTS_DIR, 'data');

let cachedCommitSha = null;
function resolveCommitSha() {
  if (cachedCommitSha) return cachedCommitSha;
  const fromEnv = (process.env.GITHUB_SHA || process.env.COMMIT_SHA || '').trim();
  if (fromEnv) {
    cachedCommitSha = fromEnv;
    return cachedCommitSha;
  }
  try {
    cachedCommitSha = execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: path.resolve(__dirname, '../..'),
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore']
    }).trim();
  } catch {
    cachedCommitSha = 'unknown';
  }
  return cachedCommitSha;
}

function ensureDirs() {
  fs.mkdirSync(REPORTS_DIR, { recursive: true });
  fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function saveSuiteResults(suiteKey, suiteTitle, results, meta = {}) {
  ensureDirs();
  const commitSha = resolveCommitSha();
  const payload = {
    commitSha,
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
  const rawNum = Number(executionTimeMs);
  const exactMs = Number.isFinite(rawNum) ? Math.max(0, Math.round(rawNum)) : 0;
  return {
    id,
    module,
    description,
    expectedResult,
    actualResult,
    status, // 'Passed' | 'Failed' | 'Skipped'
    executionTime: `${exactMs} ms`,
    executionTimeMs: exactMs,
    screenshotPath
  };
}

module.exports = {
  REPORTS_DIR,
  SCREENSHOTS_DIR,
  DATA_DIR,
  resolveCommitSha,
  ensureDirs,
  saveSuiteResults,
  loadSuiteResults,
  createRecord
};
