const fs = require('fs');
const { resolveCommitSha } = require('../utils/resultStore');

function writeGithubStepSummary(markdown) {
  const summaryFile = process.env.GITHUB_STEP_SUMMARY;
  if (!summaryFile) return;
  try {
    fs.appendFileSync(summaryFile, `${markdown.trimEnd()}\n\n`, 'utf8');
  } catch (err) {
    console.warn(`Unable to write GITHUB_STEP_SUMMARY: ${err.message}`);
  }
}

function formatStandardSuiteSummary({ title, results, durationMs, extraSections = [] }) {
  const commitSha = resolveCommitSha();
  const total = results.length;
  const passed = results.filter((r) => r.status === 'Passed').length;
  const skipped = results.filter((r) => r.status === 'Skipped').length;
  const failedItems = results.filter((r) => r.status !== 'Passed' && r.status !== 'Skipped');
  const failed = failedItems.length;

  const lines = [
    `## ${title}`,
    '',
    `**Commit SHA:** \`${commitSha}\``,
    '',
    '| Executed | Passed | Failed | Skipped | Measured Duration (ms) |',
    '|---:|---:|---:|---:|---:|',
    `| ${total} | ${passed} | ${failed} | ${skipped} | ${Number(durationMs ?? 0)} |`,
    ''
  ];

  if (failedItems.length > 0) {
    lines.push('### Failed Cases', '', '| ID | Module | Actual Result | Duration (ms) |', '|---|---|---|---:|');
    for (const item of failedItems) {
      const msg = String(item.actualResult || '').replace(/[\r\n|]+/g, ' ').slice(0, 220);
      lines.push(`| \`${item.id}\` | ${item.module} | ${msg} | ${Number(item.executionTimeMs ?? 0)} |`);
    }
    lines.push('');
  }

  for (const section of extraSections) {
    if (section) lines.push(section, '');
  }

  return lines.join('\n');
}

module.exports = { writeGithubStepSummary, formatStandardSuiteSummary };
