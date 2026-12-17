const fs = require('fs');
const path = require('path');
const { ensureDirs, REPORTS_DIR, resolveCommitSha } = require('../utils/resultStore');
const { computeStats } = require('./excelReporter');

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildHtmlDocument(title, suiteEntries) {
  const all = suiteEntries.flatMap((s) => s.results);
  const overall = computeStats(all);
  const failed = all.filter((r) => r.status === 'Failed');

  const suiteCards = suiteEntries
    .map(({ label, results }) => {
      const st = computeStats(results);
      return `
        <div class="suite-card">
          <h3>${escapeHtml(label)}</h3>
          <div class="suite-nums">
            <span>Total: <strong>${st.total}</strong></span>
            <span class="pass-txt">Passed: <strong>${st.passed}</strong></span>
            <span class="fail-txt">Failed: <strong>${st.failed}</strong></span>
            <span>Rate: <strong>${st.successRate}%</strong></span>
          </div>
        </div>
      `;
    })
    .join('');

  const screenshotBlocks = failed.length
    ? failed
        .map((f) => {
          const relShot = f.screenshotPath
            ? path.relative(REPORTS_DIR, f.screenshotPath).replace(/\\/g, '/')
            : null;
          return `
            <div class="fail-shot-card">
              <div class="fail-shot-head">
                <span class="badge fail">${escapeHtml(f.id)}</span>
                <strong>${escapeHtml(f.module)}</strong> — ${escapeHtml(f.description)}
              </div>
              <p class="fail-reason"><strong>Expected:</strong> ${escapeHtml(f.expectedResult)}<br/>
              <strong>Actual:</strong> ${escapeHtml(f.actualResult)}</p>
              ${
                relShot && fs.existsSync(f.screenshotPath)
                  ? `<img src="${escapeHtml(relShot)}" alt="Failure screenshot for ${escapeHtml(f.id)}" />`
                  : '<p class="no-shot">Headless/HTTP assertion check — no browser screenshot required.</p>'
              }
            </div>
          `;
        })
        .join('')
    : '<p class="pass-txt">Zero failures recorded.</p>';

  const rowsHtml = suiteEntries
    .flatMap(({ label, results }) =>
      results.map((r) => {
        const cls = r.status === 'Passed' ? 'pass' : 'fail';
        const relShot = r.screenshotPath
          ? path.relative(REPORTS_DIR, r.screenshotPath).replace(/\\/g, '/')
          : null;
        return `
          <tr class="row-${cls}">
            <td><code>${escapeHtml(r.id)}</code></td>
            <td>${escapeHtml(label)}</td>
            <td>${escapeHtml(r.module)}</td>
            <td>${escapeHtml(r.description)}</td>
            <td>${escapeHtml(r.expectedResult)}</td>
            <td>${escapeHtml(r.actualResult)}${
              relShot && fs.existsSync(r.screenshotPath)
                ? `<div style="margin-top:6px"><a href="${escapeHtml(relShot)}" target="_blank">View Screenshot</a></div>`
                : ''
            }</td>
            <td><span class="badge ${cls}">${escapeHtml(r.status)}</span></td>
            <td>${escapeHtml(r.executionTime)}</td>
          </tr>
        `;
      })
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <style>
    :root { --ink:#0B1020; --slate:#151D2F; --border:#27344E; --mint:#59F2BF; --coral:#FF5A67; --text:#F8FAFC; --muted:#94A3B8; }
    * { box-sizing:border-box; }
    body { margin:0; font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif; background:var(--ink); color:var(--text); padding:24px; line-height:1.45; }
    .wrap { max-width:1340px; margin:0 auto; }
    header { display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:20px; padding-bottom:16px; border-bottom:1px solid var(--border); }
    h1 { margin:0; font-size:1.5rem; }
    .meta { color:var(--muted); font-size:0.88rem; }
    .kpis { display:grid; grid-template-columns:repeat(auto-fit,minmax(190px,1fr)); gap:12px; margin-bottom:18px; }
    .kpi { background:var(--slate); border:1px solid var(--border); border-radius:12px; padding:14px 16px; }
    .kpi-label { color:var(--muted); font-size:0.78rem; text-transform:uppercase; letter-spacing:0.06em; }
    .kpi-val { font-size:1.7rem; font-weight:800; margin-top:4px; }
    .pass-txt { color:var(--mint); }
    .fail-txt { color:var(--coral); }
    .suite-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(260px,1fr)); gap:12px; margin-bottom:22px; }
    .suite-card { background:var(--slate); border:1px solid var(--border); border-radius:12px; padding:14px 16px; }
    .suite-card h3 { margin:0 0 8px; font-size:1rem; }
    .suite-nums { display:flex; gap:12px; flex-wrap:wrap; font-size:0.88rem; }
    .fail-shots { display:grid; grid-template-columns:repeat(auto-fit,minmax(340px,1fr)); gap:14px; margin-bottom:24px; }
    .fail-shot-card { background:#1F1219; border:1px solid #6E2530; border-radius:12px; padding:14px; }
    .fail-shot-card img { width:100%; border-radius:8px; border:1px solid var(--border); margin-top:10px; }
    .fail-reason { font-size:0.86rem; color:#F1F5F9; }
    .no-shot { font-size:0.82rem; color:var(--muted); }
    table { width:100%; border-collapse:collapse; background:var(--slate); border:1px solid var(--border); border-radius:12px; overflow:hidden; font-size:0.86rem; }
    th, td { padding:10px 12px; border-bottom:1px solid var(--border); text-align:left; vertical-align:top; }
    th { background:#0F172A; font-weight:700; color:var(--mint); position:sticky; top:0; }
    .badge { display:inline-block; padding:3px 9px; border-radius:999px; font-size:0.75rem; font-weight:700; }
    .badge.pass { background:rgba(89,242,191,0.16); color:var(--mint); }
    .badge.fail { background:rgba(255,90,103,0.2); color:var(--coral); }
    a { color:var(--mint); }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div>
        <h1>${escapeHtml(title)}</h1>
        <div class="meta">SignVision AI Vi v3 — Commit <code>${escapeHtml(resolveCommitSha())}</code> — Generated ${escapeHtml(new Date().toISOString())}</div>
      </div>
    </header>
    <section class="kpis">
      <div class="kpi"><div class="kpi-label">Total Tests</div><div class="kpi-val">${overall.total}</div></div>
      <div class="kpi"><div class="kpi-label">Passed</div><div class="kpi-val pass-txt">${overall.passed}</div></div>
      <div class="kpi"><div class="kpi-label">Failed</div><div class="kpi-val fail-txt">${overall.failed}</div></div>
      <div class="kpi"><div class="kpi-label">Success Rate</div><div class="kpi-val">${overall.successRate}%</div></div>
    </section>
    <section class="suite-grid">${suiteCards}</section>
    <h2>Failed Case Evidence &amp; Screenshots (${failed.length})</h2>
    <section class="fail-shots">${screenshotBlocks}</section>
    <h2>Detailed Execution Log</h2>
    <table>
      <thead>
        <tr>
          <th>Test Case ID</th><th>Suite</th><th>Module</th><th>Description</th>
          <th>Expected Result</th><th>Actual Result</th><th>Status</th><th>Execution Time</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
  </div>
</body>
</html>`;
}

function writeHtmlReport(fileName, title, suiteEntries) {
  ensureDirs();
  const html = buildHtmlDocument(title, suiteEntries);
  const outPath = path.join(REPORTS_DIR, fileName);
  fs.writeFileSync(outPath, html, 'utf8');
  return outPath;
}

module.exports = {
  writeHtmlReport
};
