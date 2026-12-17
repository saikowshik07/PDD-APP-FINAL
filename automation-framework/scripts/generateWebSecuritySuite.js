const { spawnSync } = require('node:child_process');
const fs = require('fs');
const path = require('path');
const ExcelJS = require('exceljs');
const { REPORTS_DIR, DATA_DIR, ensureDirs, resolveCommitSha } = require('../utils/resultStore');
const { writeGithubStepSummary } = require('../reporters/stepSummary');

const REPO_ROOT = path.resolve(__dirname, '../..');
const FRONTEND_DIR = path.join(REPO_ROOT, 'frontend');

function readSafe(filePath) {
  return fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : '';
}

function collectFiles(dir, exts, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === 'node_modules' || ent.name === 'dist') continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) collectFiles(full, exts, out);
    else if (exts.some((ext) => ent.name.endsWith(ext))) out.push(full);
  }
  return out;
}

function runNpmAudit(targetDir) {
  const r = spawnSync('npm', ['audit', '--json'], {
    cwd: targetDir,
    encoding: 'utf8',
    timeout: 45000,
    maxBuffer: 10 * 1024 * 1024,
    shell: process.platform === 'win32'
  });
  if (r.error) return { ok: false, error: r.error.message, severities: {}, advisories: [] };
  try {
    const json = JSON.parse(r.stdout || '{}');
    if (json.error) {
      return { ok: false, error: json.error.summary || json.error.code || 'npm audit error', severities: {}, advisories: [] };
    }
    const v = json.metadata?.vulnerabilities || {};
    const severities = {
      critical: Number(v.critical || 0),
      high: Number(v.high || 0),
      moderate: Number(v.moderate || 0),
      low: Number(v.low || 0),
      info: Number(v.info || 0)
    };
    const advisories = Object.entries(json.vulnerabilities || {}).map(([pkg, info]) => ({
      package: pkg,
      severity: String(info.severity || 'info').toLowerCase(),
      range: String(info.range || '*'),
      fixAvailable: Boolean(info.fixAvailable)
    }));
    return { ok: true, error: null, severities, advisories };
  } catch (err) {
    return { ok: false, error: err.message, severities: {}, advisories: [] };
  }
}

function severityWeight(sev) {
  const s = String(sev || '').toLowerCase();
  if (s === 'critical') return 25;
  if (s === 'high') return 15;
  if (s === 'medium' || s === 'moderate') return 5;
  if (s === 'low') return 2;
  return 0;
}

function summarizeRiskLevel(counts, score) {
  if (counts.critical > 0 || counts.high > 0) return 'High Risk';
  if (counts.medium > 0 || score < 70) return 'Moderate Risk';
  if (counts.low > 0) return 'Low Risk';
  return 'Minimal Risk';
}

async function main() {
  ensureDirs();
  const commitSha = resolveCommitSha();
  const indexHtml = readSafe(path.join(FRONTEND_DIR, 'index.html'));
  const apiJs = readSafe(path.join(FRONTEND_DIR, 'src/utils/api.js'));
  const appJsx = readSafe(path.join(FRONTEND_DIR, 'src/App.jsx'));
  const authViewJsx = readSafe(path.join(FRONTEND_DIR, 'src/components/AuthView.jsx'));
  const sosJs = readSafe(path.join(FRONTEND_DIR, 'src/utils/sos.js'));
  const envExample = readSafe(path.join(REPO_ROOT, '.env.example'));
  const pkgJson = JSON.parse(readSafe(path.join(FRONTEND_DIR, 'package.json')) || '{}');
  const srcFiles = collectFiles(path.join(FRONTEND_DIR, 'src'), ['.js', '.jsx', '.ts', '.tsx', '.css']);

  const findings = [];
  const addFinding = (id, category, severity, file, title, evidence, recommendation) => {
    findings.push({ id, category, severity, file, title, evidence, recommendation });
  };

  // Real code-grounded inspections
  if (/localStorage\.(getItem|setItem)\(\s*['"]authToken['"]/.test(apiJs + appJsx + authViewJsx)) {
    addFinding(
      'WEB-SAST-001',
      'Session Storage',
      'Medium',
      'frontend/src/utils/api.js, frontend/src/App.jsx',
      'JWT bearer token stored in browser localStorage',
      'localStorage.getItem/setItem("authToken") makes bearer token readable by any script executing in page context.',
      'Consider HttpOnly SameSite cookies for long-lived web sessions alongside strict CSP.'
    );
  }

  if (!/Content-Security-Policy/i.test(indexHtml)) {
    addFinding(
      'WEB-SAST-002',
      'Security Headers',
      'Low',
      'frontend/index.html',
      'Missing Content-Security-Policy meta fallback in index.html',
      'No http-equiv="Content-Security-Policy" meta tag found (paired with Helmet contentSecurityPolicy: false on Express).',
      'Define an explicit Content-Security-Policy at the HTTP server/proxy or index.html level.'
    );
  }

  const domSinks = [];
  for (const file of srcFiles) {
    const content = readSafe(file);
    if (/dangerouslySetInnerHTML|innerHTML\s*=|document\.write\(|eval\(|new Function\(/i.test(content)) {
      domSinks.push(path.relative(REPO_ROOT, file).replace(/\\/g, '/'));
    }
  }
  if (domSinks.length > 0) {
    addFinding(
      'WEB-SAST-003',
      'DOM XSS',
      'High',
      domSinks.join(', '),
      'Unsafe HTML/JS execution sink detected in frontend source',
      `Detected DOM sink in: ${domSinks.join(', ')}`,
      'Replace dangerous HTML sinks with standard React JSX escaping or strict sanitization.'
    );
  }

  const viteSecrets = envExample
    .split(/\r?\n/)
    .filter((l) => /^VITE_.*(SECRET|SERVICE_ROLE|PASSWORD|PRIVATE_KEY)/i.test(l.trim()));
  if (viteSecrets.length > 0) {
    addFinding(
      'WEB-SAST-004',
      'Secret Hygiene',
      'Critical',
      '.env.example',
      'Sensitive credential key exposed via VITE_ prefix',
      viteSecrets.join('; '),
      'Move secrets server-side and never prefix secret keys with VITE_.'
    );
  }

  const hardcodedTokens = [];
  for (const file of srcFiles) {
    const content = readSafe(file);
    if (/sb_secret_[A-Za-z0-9_-]{12,}|eyJhbGciOi[A-Za-z0-9_-]{25,}/.test(content)) {
      hardcodedTokens.push(path.relative(REPO_ROOT, file).replace(/\\/g, '/'));
    }
  }
  if (hardcodedTokens.length > 0) {
    addFinding(
      'WEB-SAST-005',
      'Secret Hygiene',
      'Critical',
      hardcodedTokens.join(', '),
      'Hardcoded secret token detected in frontend source',
      `Matched secret pattern in ${hardcodedTokens.join(', ')}`,
      'Remove hardcoded secrets from client source and rotate compromised tokens.'
    );
  }

  if (/localStorage\.(getItem|setItem)\(\s*['"]userLanguage['"]/.test(appJsx)) {
    addFinding(
      'WEB-SAST-006',
      'Client Storage',
      'Info',
      'frontend/src/App.jsx',
      'Non-sensitive UI preference persisted in localStorage',
      'localStorage stores userLanguage ("en"); non-sensitive UI preference.',
      'No action required for UI language string.'
    );
  }

  if (/wa\.me|whatsapp/i.test(sosJs) && !/https:\/\/wa\.me\//.test(sosJs)) {
    addFinding(
      'WEB-SAST-007',
      'External Links',
      'Low',
      'frontend/src/utils/sos.js',
      'Verify WhatsApp deep link construction strictly validates HTTPS scheme and encoded parameters',
      'Checked WhatsApp SOS URL helper.',
      'Validate phone digits and encode query text with encodeURIComponent.'
    );
  }

  if (/https?:\/\/\d+\.\d+\.\d+\.\d+|localhost/i.test(apiJs)) {
    addFinding(
      'WEB-SAST-008',
      'Transport Configuration',
      'Low',
      'frontend/src/utils/api.js',
      'API URL resolution references localhost fallback heuristics in client code',
      'resolveApiUrl inspects window.location.hostname and localhost/127.0.0.1 patterns.',
      'Ensure production VITE_API_URL always resolves strictly to HTTPS origins.'
    );
  }

  if (!/noopener|noreferrer/i.test(sosJs + srcFiles.map(readSafe).join('\n'))) {
    const extLinks = srcFiles.filter((f) => /target=["']_blank["']/.test(readSafe(f)));
    if (extLinks.length > 0) {
      addFinding(
        'WEB-SAST-009',
        'Tabnabbing',
        'Low',
        extLinks.map((f) => path.relative(REPO_ROOT, f).replace(/\\/g, '/')).join(', '),
        'target="_blank" anchor without rel="noopener noreferrer"',
        'External links opening new tabs should include rel="noopener noreferrer".',
        'Add rel="noopener noreferrer" to all external target="_blank" anchors.'
      );
    }
  }

  const audit = runNpmAudit(FRONTEND_DIR);
  if (!audit.ok) {
    addFinding(
      'WEB-DEP-000',
      'Dependency Audit',
      'Medium',
      'frontend/package.json',
      'Frontend npm audit failed to complete',
      audit.error || 'npm audit unavailable (e.g. offline environment)',
      'Run npm audit with registry connectivity in CI.'
    );
  } else {
    let depIdx = 1;
    for (const adv of audit.advisories) {
      const mapped = adv.severity === 'moderate' ? 'Medium' : adv.severity.charAt(0).toUpperCase() + adv.severity.slice(1);
      addFinding(
        `WEB-DEP-${String(depIdx++).padStart(3, '0')}`,
        'Dependency Vulnerability',
        mapped,
        'frontend/package-lock.json',
        `Vulnerable dependency: ${adv.package} (${adv.severity})`,
        `Range: ${adv.range} | Fix available: ${adv.fixAvailable}`,
        'Upgrade package to a patched release via npm update / lockfile bump.'
      );
    }
  }

  const counts = { critical: 0, high: 0, medium: 0, low: 0, info: 0 };
  for (const f of findings) {
    const s = f.severity.toLowerCase();
    if (s === 'critical') counts.critical += 1;
    else if (s === 'high') counts.high += 1;
    else if (s === 'medium' || s === 'moderate') counts.medium += 1;
    else if (s === 'low') counts.low += 1;
    else counts.info += 1;
  }

  const rawPenalty = findings.reduce((acc, f) => acc + severityWeight(f.severity), 0);
  const securityScore = Math.max(0, 100 - rawPenalty);
  const riskLevel = summarizeRiskLevel(counts, securityScore);

  const wb = new ExcelJS.Workbook();
  wb.creator = 'SignVision AI Security Audit';
  wb.created = new Date();
  const s1 = wb.addWorksheet('Web Security Findings', { views: [{ state: 'frozen', ySplit: 1 }] });
  s1.columns = [
    { header: 'Finding ID', key: 'id', width: 16 },
    { header: 'Category', key: 'category', width: 22 },
    { header: 'Severity', key: 'severity', width: 12 },
    { header: 'File(s)', key: 'file', width: 32 },
    { header: 'Title', key: 'title', width: 40 },
    { header: 'Evidence', key: 'evidence', width: 46 },
    { header: 'Recommendation', key: 'recommendation', width: 42 }
  ];
  s1.getRow(1).eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '151D2F' } };
  });
  for (const f of findings) s1.addRow(f);

  const s2 = wb.addWorksheet('Risk Summary');
  s2.columns = [
    { header: 'Metric', key: 'metric', width: 32 },
    { header: 'Value', key: 'value', width: 42 }
  ];
  s2.getRow(1).eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '151D2F' } };
  });
  s2.addRows([
    { metric: 'Commit SHA', value: commitSha },
    { metric: 'Scanned Source Files', value: srcFiles.length },
    { metric: 'Direct Dependencies', value: Object.keys(pkgJson.dependencies || {}).length },
    { metric: 'Dev Dependencies', value: Object.keys(pkgJson.devDependencies || {}).length },
    { metric: 'Total Findings', value: findings.length },
    { metric: 'Critical Findings', value: counts.critical },
    { metric: 'High Findings', value: counts.high },
    { metric: 'Medium Findings', value: counts.medium },
    { metric: 'Low Findings', value: counts.low },
    { metric: 'Info Findings', value: counts.info },
    { metric: 'Computed Security Score', value: `${securityScore}/100 (${riskLevel})` },
    { metric: 'npm audit Status', value: audit.ok ? 'Completed' : `Failed: ${audit.error}` }
  ]);

  const xlsxPath = path.join(REPORTS_DIR, 'web-security-findings.xlsx');
  await wb.xlsx.writeFile(xlsxPath);

  const reviewMd = [
    '# SignVision AI — Web Frontend Security Review',
    '',
    `- **Commit SHA:** \`${commitSha}\``,
    `- **Source Files Audited:** ${srcFiles.length} under \`frontend/src/\``,
    `- **Computed Security Score:** ${securityScore}/100 (${riskLevel})`,
    `- **Critical:** ${counts.critical} | **High:** ${counts.high} | **Medium:** ${counts.medium} | **Low:** ${counts.low} | **Info:** ${counts.info}`,
    '',
    '| ID | Category | Severity | File(s) | Finding |',
    '|---|---|---|---|---|',
    ...findings.map((f) => `| \`${f.id}\` | ${f.category} | ${f.severity} | \`${f.file}\` | ${f.title} |`),
    ''
  ].join('\n');

  const execMd = [
    '## Web Frontend Security Executive Summary',
    '',
    `**Commit SHA:** \`${commitSha}\``,
    '',
    `| Metric | Value |`,
    `|---|---:|`,
    `| Security Score | ${securityScore}/100 (${riskLevel}) |`,
    `| Critical Findings | ${counts.critical} |`,
    `| High Findings | ${counts.high} |`,
    `| Medium Findings | ${counts.medium} |`,
    `| Low Findings | ${counts.low} |`,
    `| Informational Findings | ${counts.info} |`,
    `| Audited Frontend Files | ${srcFiles.length} |`,
    ''
  ].join('\n');

  fs.writeFileSync(path.join(REPORTS_DIR, 'web-security-review.md'), reviewMd, 'utf8');
  fs.writeFileSync(path.join(REPORTS_DIR, 'web-executive-summary.md'), execMd, 'utf8');
  fs.writeFileSync(
    path.join(DATA_DIR, 'web-security-audit.json'),
    JSON.stringify({ commitSha, counts, securityScore, riskLevel, audit, findings }, null, 2),
    'utf8'
  );

  writeGithubStepSummary(execMd);

  console.log(`Web Security Audit Complete: Score=${securityScore}/100 (${riskLevel}) | Critical=${counts.critical} High=${counts.high} Medium=${counts.medium} Low=${counts.low} Info=${counts.info}`);
  console.log(`Excel: ${xlsxPath}`);

  if (counts.critical > 0) {
    console.error(`Zero-Critical Security Policy failed: Critical=${counts.critical}`);
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('Web security audit fatal error:', err);
  process.exit(1);
});
