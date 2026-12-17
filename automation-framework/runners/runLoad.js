const { spawnSync } = require('node:child_process');
const fs = require('fs');
const path = require('path');

const SCENARIOS = require('../load/scenariosMeta.json');
const { createRecord, saveSuiteResults, DATA_DIR, ensureDirs } = require('../utils/resultStore');
const { writeSuiteWorkbook } = require('../reporters/excelReporter');
const { writeHtmlReport } = require('../reporters/htmlReporter');
const { writeGithubStepSummary, formatStandardSuiteSummary } = require('../reporters/stepSummary');

const BASE_URL = (process.env.SIGNVISION_BASE_URL || 'http://127.0.0.1:5000').replace(/\/+$/, '');
const PROFILE = (process.env.K6_PROFILE || 'ci_baseline').trim();
const K6_BIN = (process.env.K6_BIN || 'k6').trim();
const QA_ROOT = path.resolve(__dirname, '..');

async function runLoadSuite() {
  ensureDirs();
  const startedAt = Date.now();
  const summaryPath = path.join(DATA_DIR, 'k6-summary.json');
  if (fs.existsSync(summaryPath)) fs.unlinkSync(summaryPath);

  const k6Script = path.join(QA_ROOT, 'load', 'signvision.k6.js');
  const k6Args = [
    'run',
    '--summary-export',
    summaryPath,
    '--summary-trend-stats',
    'avg,min,med,max,p(90),p(95)',
    k6Script
  ];

  console.log(`Running k6 profile="${PROFILE}" against ${BASE_URL} (40 scenarios)...`);
  const execRes = spawnSync(K6_BIN, k6Args, {
    cwd: QA_ROOT,
    env: {
      ...process.env,
      SIGNVISION_BASE_URL: BASE_URL,
      K6_PROFILE: PROFILE
    },
    stdio: 'inherit'
  });

  if (execRes.error) {
    throw new Error(`Failed to invoke k6 ("${K6_BIN}"): ${execRes.error.message}`);
  }
  if (!fs.existsSync(summaryPath)) {
    throw new Error(`k6 exited with code ${execRes.status} without producing ${summaryPath}`);
  }

  const k6Summary = JSON.parse(fs.readFileSync(summaryPath, 'utf8'));
  const metrics = k6Summary.metrics || {};
  const totalRunSec = Math.max(0.001, (Date.now() - startedAt) / 1000);
  const suiteDurMs = Date.now() - startedAt;

  const results = [];
  const loadRows = [];

  for (const s of SCENARIOS) {
    const reqM = metrics[`reqs_${s.key}`];
    const durM = metrics[`dur_${s.key}`];
    const failM = metrics[`fail_${s.key}`];
    const chkM = metrics[`chk_${s.key}`];

    const reqCount = Number(reqM?.count ?? reqM?.values?.count ?? 0);
    const p95Ms = Number(durM?.['p(95)'] ?? durM?.values?.['p(95)'] ?? 0);
    const avgMs = Number(durM?.avg ?? durM?.values?.avg ?? 0);
    const failRate = Number(failM?.value ?? failM?.values?.rate ?? 1);
    const rps = Number(reqM?.rate ?? reqM?.values?.rate ?? reqCount / totalRunSec);

    // Note: in k6 --summary-export, metric.thresholds[expr] is boolean `ok` (or `isBreached` in some versions? Wait: verify via passes/fails OR breached boolean):
    // Wait: in k6 v0.55 summary-export, threshold entries are { ok } OR boolean `breached` where false = NOT breached (passed)!
    const thresholdNotBreached = (m) => {
      if (!m?.thresholds) return false;
      return Object.values(m.thresholds).every((v) => (typeof v === 'boolean' ? v === false : v?.ok === true));
    };

    const durOk = thresholdNotBreached(durM);
    const failOk = thresholdNotBreached(failM);
    const chkOk = thresholdNotBreached(chkM);
    const raceExtraOk =
      s.key === 'tc_load_014' && metrics.race201_tc_load_014?.thresholds
        ? thresholdNotBreached(metrics.race201_tc_load_014)
        : true;

    const passed = reqCount > 0 && durOk && failOk && chkOk && raceExtraOk;
    const statusLabel = passed ? 'PASS' : 'FAIL';
    const failPct = (failRate * 100).toFixed(1);
    const workloadDesc =
      PROFILE === 'stress_100vu_1m'
        ? `100 VU / 60s mix`
        : `${s.vus} VU x ${s.iters} req`;
    const thresholdText = `p95<=${s.p95Ms}ms & fail<=${s.maxFail * 100}% & checks=100%`;

    const summaryStr = `profile=${workloadDesc} | reqs=${reqCount} | thr=${rps.toFixed(2)} req/s | p95=${p95Ms.toFixed(1)}ms | fail=${failPct}% | threshold=${statusLabel}`;
    const measuredScenarioMs = Math.round(avgMs * reqCount);

    results.push(
      createRecord({
        id: s.id,
        module: s.module,
        description: `${s.op} [${workloadDesc}]`,
        expectedResult: thresholdText,
        actualResult: summaryStr,
        status: passed ? 'Passed' : 'Failed',
        executionTimeMs: measuredScenarioMs
      })
    );

    loadRows.push({
      id: s.id,
      module: s.module,
      op: s.op,
      workload: workloadDesc,
      reqCount,
      rps: rps.toFixed(2),
      p95Ms: p95Ms.toFixed(1),
      failPct,
      thresholdStatus: statusLabel,
      durationMs: measuredScenarioMs
    });

    console.log(`  [${statusLabel}] ${s.id} (${s.module}) - ${summaryStr}`);
  }

  const metricsOutPath = path.join(DATA_DIR, 'load-metrics.json');
  fs.writeFileSync(
    metricsOutPath,
    JSON.stringify({ profile: PROFILE, baseUrl: BASE_URL, k6ExitCode: execRes.status, durationMs: suiteDurMs, scenarios: loadRows }, null, 2)
  );

  saveSuiteResults('load', 'Baseline Load Testing (k6 — 40 Scenarios)', results, { baseUrl: BASE_URL, profile: PROFILE, durationMs: suiteDurMs });
  const xlsxPath = await writeSuiteWorkbook(
    'Load_Report.xlsx',
    `SignVision AI Vi v3 — k6 Baseline Load Report (40 Scenarios, profile=${PROFILE})`,
    'Load & Performance',
    results
  );
  const htmlPath = writeHtmlReport('Load_Report.html', 'SignVision AI Vi v3 — k6 Baseline Load Report', [
    { label: 'Load & Performance (k6)', results }
  ]);

  const metricsTableLines = [
    '### Per-Scenario k6 Telemetry',
    '',
    '| ID | Operation | Profile | Reqs | Throughput (req/s) | p95 (ms) | Failure Rate | Duration (ms) | Threshold |',
    '|---|---|---|---:|---:|---:|---:|---:|---|',
    ...loadRows.map(
      (r) =>
        `| \`${r.id}\` | ${r.op} | ${r.workload} | ${r.reqCount} | ${r.rps} | ${r.p95Ms} | ${r.failPct}% | ${r.durationMs} | ${r.thresholdStatus} |`
    )
  ];

  writeGithubStepSummary(
    formatStandardSuiteSummary({
      title: `Baseline Load Testing — 40 Cases (k6 profile: ${PROFILE})`,
      results,
      durationMs: suiteDurMs,
      extraSections: [metricsTableLines.join('\n')]
    })
  );

  const passedCount = results.filter((r) => r.status === 'Passed').length;
  const failedCount = results.length - passedCount;
  console.log(`\nk6 Load Suite Complete: ${results.length} Total | ${passedCount} Passed | ${failedCount} Failed (k6 exit=${execRes.status}, ${suiteDurMs} ms)`);
  console.log(`Excel: ${xlsxPath}`);
  console.log(`HTML : ${htmlPath}`);

  if (failedCount > 0 || execRes.status !== 0) {
    process.exitCode = 1;
  }
  return results;
}

if (require.main === module) {
  runLoadSuite().catch((err) => {
    console.error('Load runner fatal error:', err);
    process.exit(1);
  });
}

module.exports = { runLoadSuite };
