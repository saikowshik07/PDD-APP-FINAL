const fs = require('fs');
const path = require('path');
const { loadSuiteResults } = require('../utils/resultStore');

const INVENTORY_PATH = path.resolve(__dirname, '../inventory/testInventory.json');

function verifyInventory({ strict = false, suiteFilter = null } = {}) {
  if (!fs.existsSync(INVENTORY_PATH)) {
    throw new Error(`Missing test inventory at ${INVENTORY_PATH}`);
  }
  const inventory = JSON.parse(fs.readFileSync(INVENTORY_PATH, 'utf8'));
  const targetEntries = suiteFilter
    ? [[suiteFilter, inventory.suites[suiteFilter]]]
    : Object.entries(inventory.suites);

  if (suiteFilter && !inventory.suites[suiteFilter]) {
    throw new Error(`Unknown suite filter "${suiteFilter}"`);
  }

  const expectedTotal = suiteFilter
    ? inventory.suites[suiteFilter].expectedCount
    : inventory.expectedTotal;

  const report = {
    expectedTotal,
    suiteFilter: suiteFilter || 'all',
    suites: {},
    totalExecuted: 0,
    totalPassed: 0,
    totalFailed: 0,
    totalSkipped: 0,
    missingIds: [],
    unexpectedIds: [],
    duplicateIds: []
  };

  for (const [suiteKey, spec] of targetEntries) {
    const data = loadSuiteResults(suiteKey);
    const results = data?.results || [];
    const seen = new Set();
    const dups = [];
    for (const r of results) {
      if (seen.has(r.id)) dups.push(r.id);
      seen.add(r.id);
    }

    const expectedSet = new Set(spec.ids);
    const missing = spec.ids.filter((id) => !seen.has(id));
    const unexpected = [...seen].filter((id) => !expectedSet.has(id));

    const passed = results.filter((r) => r.status === 'Passed').length;
    const skipped = results.filter((r) => r.status === 'Skipped').length;
    const failed = results.filter((r) => r.status !== 'Passed' && r.status !== 'Skipped').length;
    const failedIds = results.filter((r) => r.status !== 'Passed').map((r) => `${r.id}: ${r.actualResult}`);

    report.suites[suiteKey] = {
      expectedCount: spec.expectedCount,
      executedCount: results.length,
      passed,
      failed,
      skipped,
      missingCount: missing.length,
      unexpectedCount: unexpected.length,
      duplicateCount: dups.length,
      failedCases: failedIds
    };
    report.totalExecuted += results.length;
    report.totalPassed += passed;
    report.totalFailed += failed;
    report.totalSkipped += skipped;
    report.missingIds.push(...missing);
    report.unexpectedIds.push(...unexpected);
    report.duplicateIds.push(...dups);
  }

  console.log('Inventory Verification:', JSON.stringify(report, null, 2));

  const structureOk =
    report.totalExecuted === report.expectedTotal &&
    report.missingIds.length === 0 &&
    report.unexpectedIds.length === 0 &&
    report.duplicateIds.length === 0;

  if (!structureOk) {
    console.error('Inventory mismatch detected!');
    process.exitCode = 1;
    return false;
  }

  if (strict && (report.totalFailed > 0 || report.totalSkipped > 0)) {
    console.error(`Strict QA gate failed: ${report.totalFailed} failed, ${report.totalSkipped} skipped.`);
    process.exitCode = 1;
    return false;
  }

  return true;
}

if (require.main === module) {
  const strict = process.argv.includes('--strict');
  const suiteArg = process.argv.find((a) => a.startsWith('--suite='));
  const suiteFilter = suiteArg ? suiteArg.split('=')[1].trim() : null;
  verifyInventory({ strict, suiteFilter });
}

module.exports = { verifyInventory };
