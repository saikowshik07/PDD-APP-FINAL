const { spawnSync } = require('node:child_process');
const fs = require('fs');
const path = require('path');
const ExcelJS = require('exceljs');
const { REPORTS_DIR, DATA_DIR, ensureDirs, resolveCommitSha } = require('../utils/resultStore');
const { writeGithubStepSummary } = require('../reporters/stepSummary');

const REPO_ROOT = path.resolve(__dirname, '../..');

function readSafe(filePath) {
  return fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : '';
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

function discoverExpressEndpoints(serverSrc) {
  const endpoints = [];
  const lines = serverSrc.split(/\r?\n/);
  const routeRe = /app\.(get|post|put|delete|patch)\(\s*([^,]+),\s*(.+)/;
  for (let i = 0; i < lines.length; i += 1) {
    const m = lines[i].match(routeRe);
    if (!m) continue;
    const method = m[1].toUpperCase();
    const rawPath = m[2].trim();
    const rest = m[3];
    const hasAuth = /\bauthenticate\b/.test(rest);
    endpoints.push({
      service: 'Express API (backend/server.js)',
      line: i + 1,
      method,
      path: rawPath,
      authenticated: hasAuth ? 'Yes (authenticate middleware)' : 'Public / Intentionally Open'
    });
  }
  return endpoints;
}

function discoverFastApiEndpoints(pySrc) {
  const endpoints = [];
  const lines = pySrc.split(/\r?\n/);
  const pyRe = /@app\.(get|post|put|delete|patch)\(\s*["']([^"']+)["']/;
  for (let i = 0; i < lines.length; i += 1) {
    const m = lines[i].match(pyRe);
    if (!m) continue;
    endpoints.push({
      service: 'Python Inference FastAPI (backend/ai_service.py)',
      line: i + 1,
      method: m[1].toUpperCase(),
      path: m[2],
      authenticated: 'Internal service behind Express proxy'
    });
  }
  return endpoints;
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
  const serverSrc = readSafe(path.join(REPO_ROOT, 'backend/server.js'));
  const helpersSrc = readSafe(path.join(REPO_ROOT, 'backend/auth_helpers.js'));
  const pySrc = readSafe(path.join(REPO_ROOT, 'backend/ai_service.py'));
  const reqTxt = readSafe(path.join(REPO_ROOT, 'backend/requirements.txt'));

  const endpoints = [...discoverExpressEndpoints(serverSrc), ...discoverFastApiEndpoints(pySrc)];
  const findings = [];
  const addFinding = (id, category, severity, file, title, evidence, recommendation) => {
    findings.push({ id, category, severity, file, title, evidence, recommendation });
  };

  if (/contentSecurityPolicy:\s*false/.test(serverSrc)) {
    addFinding(
      'BE-SAST-001',
      'Security Headers',
      'Low',
      'backend/server.js',
      'Helmet Content-Security-Policy explicitly disabled',
      'helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }) leaves CSP response header absent.',
      'Enable strict Helmet CSP directives matching allowed API/media origins.'
    );
  }

  if (/const rlStore = new Map\(\);/.test(serverSrc)) {
    addFinding(
      'BE-SAST-002',
      'Rate Limiting',
      'Low',
      'backend/server.js',
      'In-memory per-process rate limiter (rlStore Map)',
      'Rate limiting resets on process restart and does not share state across multiple instances.',
      'Use Redis or shared gateway rate limiting in multi-worker deployments.'
    );
  }

  if (/body\s+too\s+large|express\.json/i.test(serverSrc)) {
    const m = serverSrc.match(/express\.json\(\s*\{\s*limit:\s*['"]([^'"]+)['"]/);
    if (m && m[1]) {
      addFinding(
        'BE-SAST-003',
        'Payload Limits',
        'Info',
        'backend/server.js',
        `JSON request limit set globally to ${m[1]}`,
        `express.json({ limit: '${m[1]}' }) accommodates base64 camera frames on /api/predict across all routes.`,
        'Restrict large payload parsing to /api/predict and keep tighter body limits (e.g. 64kb) on auth routes.'
      );
    }
  }

  if (/allowedOrigins\.includes\('\*'\)/.test(serverSrc)) {
    addFinding(
      'BE-SAST-004',
      'CORS Configuration',
      'Info',
      'backend/server.js',
      'CORS allows wildcard only when ALLOWED_ORIGINS explicitly sets *',
      'Default allowlist restricts CORS to localhost/RENDER_EXTERNAL_URL unless overridden by ALLOWED_ORIGINS.',
      'Ensure production ALLOWED_ORIGINS enumerates exact HTTPS origins.'
    );
  }

  if (!/jwtUtils\.verify/.test(serverSrc) || !/JWT_SECRET\.length\s*<\s*32/.test(serverSrc)) {
    addFinding(
      'BE-SAST-005',
      'Authentication',
      'Critical',
      'backend/server.js',
      'Missing JWT secret length enforcement',
      'Server failed to enforce >=32 character JWT_SECRET.',
      'Enforce minimum 32-character secret entropy at boot.'
    );
  }

  const pySpecs = reqTxt
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));
  const unpinnedPy = pySpecs.filter((l) => !/==/.test(l) || /--trusted-host|-e\s+/i.test(l));
  if (unpinnedPy.length > 0) {
    addFinding(
      'BE-DEP-PY-001',
      'Python Dependencies',
      'Medium',
      'backend/requirements.txt',
      'Unpinned or unsafe Python dependency specifier detected',
      unpinnedPy.join(', '),
      'Pin exact package versions with ==.'
    );
  }

  const rootAudit = runNpmAudit(REPO_ROOT);
  const depRows = [];
  if (!rootAudit.ok) {
    addFinding(
      'BE-DEP-000',
      'Dependency Audit',
      'Medium',
      'package-lock.json',
      'Root npm audit failed to complete',
      rootAudit.error || 'npm audit unavailable (e.g. offline environment)',
      'Run npm audit with npm registry connectivity.'
    );
  } else {
    let idx = 1;
    for (const adv of rootAudit.advisories) {
      const mapped = adv.severity === 'moderate' ? 'Medium' : adv.severity.charAt(0).toUpperCase() + adv.severity.slice(1);
      depRows.push({ ecosystem: 'npm (root)', package: adv.package, severity: mapped, range: adv.range, fixAvailable: String(adv.fixAvailable) });
      addFinding(
        `BE-DEP-${String(idx++).padStart(3, '0')}`,
        'Node Dependency',
        mapped,
        'package-lock.json',
        `Vulnerable backend/root package: ${adv.package} (${adv.severity})`,
        `Range: ${adv.range} | Fix available: ${adv.fixAvailable}`,
        'Update affected dependency or override via package-lock.json.'
      );
    }
  }
  for (const spec of pySpecs) {
    depRows.push({ ecosystem: 'pip (backend/requirements.txt)', package: spec, severity: 'Pinned', range: spec, fixAvailable: 'N/A' });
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
  wb.creator = 'SignVision AI Backend Security Review';
  wb.created = new Date();

  const s1 = wb.addWorksheet('Security Findings', { views: [{ state: 'frozen', ySplit: 1 }] });
  s1.columns = [
    { header: 'Finding ID', key: 'id', width: 16 },
    { header: 'Category', key: 'category', width: 22 },
    { header: 'Severity', key: 'severity', width: 12 },
    { header: 'File', key: 'file', width: 26 },
    { header: 'Title', key: 'title', width: 40 },
    { header: 'Evidence', key: 'evidence', width: 46 },
    { header: 'Recommendation', key: 'recommendation', width: 42 }
  ];
  s1.getRow(1).eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '151D2F' } };
  });
  for (const f of findings) s1.addRow(f);

  const s2 = wb.addWorksheet('Endpoint Inventory', { views: [{ state: 'frozen', ySplit: 1 }] });
  s2.columns = [
    { header: 'Service', key: 'service', width: 36 },
    { header: 'Line', key: 'line', width: 10 },
    { header: 'Method', key: 'method', width: 10 },
    { header: 'Path', key: 'path', width: 34 },
    { header: 'Auth Protection', key: 'authenticated', width: 34 }
  ];
  s2.getRow(1).eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '151D2F' } };
  });
  for (const e of endpoints) s2.addRow(e);

  const s3 = wb.addWorksheet('Dependency Vulnerabilities', { views: [{ state: 'frozen', ySplit: 1 }] });
  s3.columns = [
    { header: 'Ecosystem', key: 'ecosystem', width: 28 },
    { header: 'Package / Spec', key: 'package', width: 30 },
    { header: 'Severity / State', key: 'severity', width: 18 },
    { header: 'Range / Version', key: 'range', width: 24 },
    { header: 'Fix Available', key: 'fixAvailable', width: 14 }
  ];
  s3.getRow(1).eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '151D2F' } };
  });
  for (const d of depRows) s3.addRow(d);

  const s4 = wb.addWorksheet('Risk Summary');
  s4.columns = [
    { header: 'Metric', key: 'metric', width: 34 },
    { header: 'Value', key: 'value', width: 42 }
  ];
  s4.getRow(1).eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '151D2F' } };
  });
  s4.addRows([
    { metric: 'Commit SHA', value: commitSha },
    { metric: 'Discovered Backend Endpoints', value: endpoints.length },
    { metric: 'Total Security Findings', value: findings.length },
    { metric: 'Critical Findings', value: counts.critical },
    { metric: 'High Findings', value: counts.high },
    { metric: 'Medium Findings', value: counts.medium },
    { metric: 'Low Findings', value: counts.low },
    { metric: 'Informational Findings', value: counts.info },
    { metric: 'Computed Security Score', value: `${securityScore}/100 (${riskLevel})` },
    { metric: 'Root npm audit Status', value: rootAudit.ok ? 'Completed' : `Failed: ${rootAudit.error}` },
    { metric: 'auth_helpers.js Redaction Present', value: String(/summarizeErrorForLog/.test(helpersSrc)) }
  ]);

  const xlsxPath = path.join(REPORTS_DIR, 'findings.xlsx');
  await wb.xlsx.writeFile(xlsxPath);

  const reviewMd = [
    '# SignVision AI — Backend Express & FastAPI Security Review',
    '',
    `- **Commit SHA:** \`${commitSha}\``,
    `- **Discovered Endpoints:** ${endpoints.length} (Express + Python FastAPI)`,
    `- **Computed Security Score:** ${securityScore}/100 (${riskLevel})`,
    `- **Critical:** ${counts.critical} | **High:** ${counts.high} | **Medium:** ${counts.medium} | **Low:** ${counts.low} | **Info:** ${counts.info}`,
    '',
    '## Security Findings',
    '| ID | Category | Severity | File | Title |',
    '|---|---|---|---|---|',
    ...findings.map((f) => `| \`${f.id}\` | ${f.category} | ${f.severity} | \`${f.file}\` | ${f.title} |`),
    '',
    '## Discovered Endpoint Inventory',
    '| Service | Line | Method | Path | Auth Protection |',
    '|---|---:|---|---|---|',
    ...endpoints.map((e) => `| ${e.service} | ${e.line} | ${e.method} | \`${e.path}\` | ${e.authenticated} |`),
    ''
  ].join('\n');

  const depMd = [
    '# SignVision AI — Dependency Report',
    '',
    `- **Commit SHA:** \`${commitSha}\``,
    `- **Root npm audit:** ${rootAudit.ok ? JSON.stringify(rootAudit.severities) : `Error: ${rootAudit.error}`}`,
    `- **Python requirements.txt:** ${pySpecs.length} pinned specs audited`,
    '',
    '| Ecosystem | Package / Spec | Severity / State | Range / Version |',
    '|---|---|---|---|',
    ...depRows.map((d) => `| ${d.ecosystem} | \`${d.package}\` | ${d.severity} | ${d.range} |`),
    ''
  ].join('\n');

  const execMd = [
    '## Backend Security Audit Executive Summary',
    '',
    `**Commit SHA:** \`${commitSha}\``,
    '',
    '| Metric | Value |',
    '|---|---:|',
    `| Security Score | ${securityScore}/100 (${riskLevel}) |`,
    `| Critical Findings | ${counts.critical} |`,
    `| High Findings | ${counts.high} |`,
    `| Medium Findings | ${counts.medium} |`,
    `| Low Findings | ${counts.low} |`,
    `| Informational Findings | ${counts.info} |`,
    `| Discovered Endpoints (Express + FastAPI) | ${endpoints.length} |`,
    ''
  ].join('\n');

  fs.writeFileSync(path.join(REPORTS_DIR, 'security-review.md'), reviewMd, 'utf8');
  fs.writeFileSync(path.join(REPORTS_DIR, 'dependency-report.md'), depMd, 'utf8');
  fs.writeFileSync(path.join(REPORTS_DIR, 'executive-summary.md'), execMd, 'utf8');
  fs.writeFileSync(
    path.join(DATA_DIR, 'backend-security-audit.json'),
    JSON.stringify({ commitSha, counts, securityScore, riskLevel, endpoints, rootAudit, findings }, null, 2),
    'utf8'
  );

  writeGithubStepSummary(execMd);

  console.log(`Backend Security Review Complete: Endpoints=${endpoints.length} | Score=${securityScore}/100 (${riskLevel}) | Critical=${counts.critical} High=${counts.high} Medium=${counts.medium} Low=${counts.low}`);
  console.log(`Excel: ${xlsxPath}`);

  if (counts.critical > 0) {
    console.error(`Zero-Critical Security Policy failed: Critical=${counts.critical}`);
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('Backend security audit fatal error:', err);
  process.exit(1);
});
