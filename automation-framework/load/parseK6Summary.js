const fs = require('fs');
const path = require('path');
const { REPORTS_DIR, DATA_DIR, createRecord, saveSuiteResults, ensureDirs, resolveCommitSha } = require('../utils/resultStore');
const { writeSuiteWorkbook } = require('../reporters/excelReporter');
const { writeHtmlReport } = require('../reporters/htmlReporter');
const { writeGithubStepSummary } = require('../reporters/stepSummary');

/**
 * Defensive metric value extractor handling both k6 nested schema (`metric.values[key]`)
 * and flat schema (`metric[key]`) across k6 versions and failure states.
 */
function getMetricValue(metricObj, key, fallback = 0) {
  if (!metricObj || typeof metricObj !== 'object') return fallback;
  if (metricObj.values && typeof metricObj.values === 'object' && metricObj.values[key] !== undefined && metricObj.values[key] !== null) {
    const n = Number(metricObj.values[key]);
    return Number.isFinite(n) ? n : fallback;
  }
  if (metricObj[key] !== undefined && metricObj[key] !== null) {
    const n = Number(metricObj[key]);
    return Number.isFinite(n) ? n : fallback;
  }
  return fallback;
}

function getChecksRate(checksMetric, rawSummary) {
  if (!checksMetric || typeof checksMetric !== 'object') return 0;
  const directRate = getMetricValue(checksMetric, 'rate', NaN);
  if (Number.isFinite(directRate)) return directRate;
  const directValue = getMetricValue(checksMetric, 'value', NaN);
  if (Number.isFinite(directValue)) return directValue;
  const passes = getMetricValue(checksMetric, 'passes', 0);
  const fails = getMetricValue(checksMetric, 'fails', 0);
  const total = passes + fails;
  if (total > 0) return passes / total;
  const rootGroup = rawSummary?.root_group;
  if (Array.isArray(rootGroup?.checks) && rootGroup.checks.length > 0) {
    let p = 0;
    let f = 0;
    for (const c of rootGroup.checks) {
      p += Number(c.passes || 0);
      f += Number(c.fails || 0);
    }
    if (p + f > 0) return p / (p + f);
  }
  return 0;
}

function isThresholdOk(metricObj, exprKey) {
  const th = metricObj?.thresholds?.[exprKey];
  if (th === undefined || th === null) return null;
  if (typeof th === 'boolean') return th === false;
  if (typeof th === 'object' && 'ok' in th) return th.ok === true;
  if (typeof th === 'object' && 'breached' in th) return th.breached === false;
  return null;
}

async function parseK6Summary(summaryFileArg) {
  ensureDirs();
  const commitSha = resolveCommitSha();
  const candidate =
    summaryFileArg ||
    process.env.K6_SUMMARY_PATH ||
    path.join(DATA_DIR, 'k6-summary.json');

  if (!fs.existsSync(candidate)) {
    throw new Error(`k6 summary file not found: ${candidate}`);
  }

  const raw = JSON.parse(fs.readFileSync(candidate, 'utf8'));
  const metrics = raw.metrics || {};

  const reqsMetric = metrics.http_reqs || {};
  const durMetric = metrics.http_req_duration || {};
  const failMetric = metrics.http_req_failed || {};
  const checksMetric = metrics.checks || {};

  const totalReqs = getMetricValue(reqsMetric, 'count', 0);
  const rps = getMetricValue(reqsMetric, 'rate', 0);
  const avgMs = getMetricValue(durMetric, 'avg', 0);
  const minMs = getMetricValue(durMetric, 'min', 0);
  const maxMs = getMetricValue(durMetric, 'max', 0);
  const p95Ms = getMetricValue(durMetric, 'p(95)', 0);

  let failRate = getMetricValue(failMetric, 'rate', NaN);
  if (!Number.isFinite(failRate)) failRate = getMetricValue(failMetric, 'value', 0);
  const checkRate = getChecksRate(checksMetric, raw);

  const count200 = getMetricValue(metrics.http_status_200, 'count', 0);
  const count429 = getMetricValue(metrics.http_status_429, 'count', 0);
  const countOther = getMetricValue(metrics.http_status_other_non200, 'count', 0);

  const failRateThreshOk = isThresholdOk(failMetric, 'rate<0.05');
  const p95ThreshOk = isThresholdOk(durMetric, 'p(95)<1500');
  const failPass = failRateThreshOk !== null ? failRateThreshOk : failRate < 0.05;
  const p95Pass = p95ThreshOk !== null ? p95ThreshOk : p95Ms < 1500;

  const execSummary = {
    commitSha,
    targetUrl: process.env.BACKEND_URL || process.env.SIGNVISION_BASE_URL || 'http://127.0.0.1:5000',
    vus: Number(process.env.K6_VUS || 100),
    duration: process.env.K6_DURATION || '1m',
    totalRequests: totalReqs,
    throughputRps: Number(rps.toFixed(2)),
    avgMs: Number(avgMs.toFixed(2)),
    minMs: Number(minMs.toFixed(2)),
    maxMs: Number(maxMs.toFixed(2)),
    p95Ms: Number(p95Ms.toFixed(2)),
    failureRatePct: Number((failRate * 100).toFixed(2)),
    checksPassRatePct: Number((checkRate * 100).toFixed(2)),
    statusBreakdown: { http200: count200, http429: count429, otherNon200: countOther },
    thresholds: {
      'http_req_failed rate<0.05': failPass ? 'PASS' : 'FAIL',
      'http_req_duration p(95)<1500': p95Pass ? 'PASS' : 'FAIL'
    }
  };

  fs.writeFileSync(path.join(DATA_DIR, 'load-100vu-metrics.json'), JSON.stringify(execSummary, null, 2), 'utf8');

  const records = [
    createRecord({
      id: 'LOAD-100VU-001',
      module: 'Throughput & Concurrency',
      description: `Execute ${execSummary.vus} continuous VUs for ${execSummary.duration} against ${execSummary.targetUrl}/api/health`,
      expectedResult: 'Non-zero requests completed across 1m window',
      actualResult: `Total Requests=${totalReqs}, Throughput=${execSummary.throughputRps} req/s (HTTP 200=${count200}, HTTP 429=${count429}, Other=${countOther})`,
      status: totalReqs > 0 ? 'Passed' : 'Failed',
      executionTimeMs: Math.round(avgMs)
    }),
    createRecord({
      id: 'LOAD-100VU-002',
      module: 'Latency Threshold',
      description: 'Assert p95 HTTP request duration < 1500ms under 100 VUs',
      expectedResult: 'p(95) < 1500ms',
      actualResult: `avg=${execSummary.avgMs}ms, min=${execSummary.minMs}ms, max=${execSummary.maxMs}ms, p95=${execSummary.p95Ms}ms`,
      status: p95Pass ? 'Passed' : 'Failed',
      executionTimeMs: Math.round(p95Ms)
    }),
    createRecord({
      id: 'LOAD-100VU-003',
      module: 'Error Rate Threshold',
      description: 'Assert HTTP request failure rate < 5% (real backend enforces 120 req/min IP limit -> HTTP 429 expected if exceeded)',
      expectedResult: 'http_req_failed rate < 5.00%',
      actualResult: `Failure Rate=${execSummary.failureRatePct}% | Checks Pass=${execSummary.checksPassRatePct}% (HTTP 429=${count429})`,
      status: failPass ? 'Passed' : 'Failed',
      executionTimeMs: Math.round(avgMs)
    })
  ];

  saveSuiteResults('load', `Baseline Load Test (${execSummary.vus} VUs x ${execSummary.duration})`, records, execSummary);
  await writeSuiteWorkbook('Load_Report.xlsx', `SignVision AI — k6 Baseline Load Report (${execSummary.vus} VUs / ${execSummary.duration})`, 'Load & Performance', records);
  writeHtmlReport('Load_Report.html', `SignVision AI — k6 Baseline Load Report (${execSummary.vus} VUs / ${execSummary.duration})`, [
    { label: 'k6 100-VU Baseline Summary', results: records }
  ]);

  const md = [
    `## k6 Baseline Load Test Summary (${execSummary.vus} VUs, ${execSummary.duration})`,
    '',
    `**Commit SHA:** \`${commitSha}\``,
    `**Target:** \`${execSummary.targetUrl}/api/health\``,
    '',
    '| Metric | Measured Value | Threshold / Detail |',
    '|---|---:|---|',
    `| Throughput (RPS) | ${execSummary.throughputRps} req/s | ${totalReqs} total requests |`,
    `| Average Latency | ${execSummary.avgMs} ms | - |`,
    `| Min Latency | ${execSummary.minMs} ms | - |`,
    `| Max Latency | ${execSummary.maxMs} ms | - |`,
    `| p95 Latency | ${execSummary.p95Ms} ms | \`p(95)<1500\` -> **${execSummary.thresholds['http_req_duration p(95)<1500']}** |`,
    `| Failure Rate (\`http_req_failed\`) | ${execSummary.failureRatePct}% | \`rate<0.05\` -> **${execSummary.thresholds['http_req_failed rate<0.05']}** |`,
    `| Assertions Check Rate | ${execSummary.checksPassRatePct}% | Status 200=${count200}, HTTP 429=${count429}, Other=${countOther} |`,
    ''
  ].join('\n');

  fs.writeFileSync(path.join(REPORTS_DIR, 'load-summary.md'), md, 'utf8');
  writeGithubStepSummary(md);

  console.log(md);
  return execSummary;
}

if (require.main === module) {
  parseK6Summary(process.argv[2]).catch((err) => {
    console.error('parseK6Summary fatal error:', err);
    process.exit(1);
  });
}

module.exports = { getMetricValue, getChecksRate, parseK6Summary };
