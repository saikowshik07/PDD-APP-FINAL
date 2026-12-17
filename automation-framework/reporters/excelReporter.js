const ExcelJS = require('exceljs');
const path = require('path');
const { ensureDirs, REPORTS_DIR, resolveCommitSha } = require('../utils/resultStore');

const COLORS = {
  navyHeader: '151D2F',
  darkInk: '0B1020',
  mintText: '0F5132',
  mintFill: 'D1E7DD',
  coralText: '842029',
  coralFill: 'F8D7DA',
  zebra: 'F4F7FB',
  border: 'CBD5E1',
  accentBlue: '1E3A5F'
};

const THIN_BORDER = {
  top: { style: 'thin', color: { argb: COLORS.border } },
  left: { style: 'thin', color: { argb: COLORS.border } },
  bottom: { style: 'thin', color: { argb: COLORS.border } },
  right: { style: 'thin', color: { argb: COLORS.border } }
};

function computeStats(results) {
  const total = results.length;
  const passed = results.filter((r) => r.status === 'Passed').length;
  const failed = total - passed;
  const successRate = total > 0 ? ((passed / total) * 100).toFixed(2) : '0.00';
  const totalMs = results.reduce((acc, r) => acc + (Number(r.executionTimeMs) || 0), 0);
  return { total, passed, failed, successRate, totalMs };
}

function addResultSheet(workbook, sheetName, results) {
  const sheet = workbook.addWorksheet(sheetName, {
    views: [{ state: 'frozen', ySplit: 1, showGridLines: true }]
  });

  sheet.columns = [
    { header: 'Test Case ID', key: 'id', width: 16 },
    { header: 'Module', key: 'module', width: 22 },
    { header: 'Description', key: 'description', width: 42 },
    { header: 'Expected Result', key: 'expectedResult', width: 38 },
    { header: 'Actual Result', key: 'actualResult', width: 42 },
    { header: 'Status', key: 'status', width: 14 },
    { header: 'Execution Time', key: 'executionTime', width: 16 }
  ];

  const headerRow = sheet.getRow(1);
  headerRow.height = 28;
  headerRow.eachCell((cell) => {
    cell.font = { name: 'Segoe UI', size: 11, bold: true, color: { argb: 'FFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.navyHeader } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = THIN_BORDER;
  });

  results.forEach((rec, idx) => {
    const row = sheet.addRow({
      id: rec.id,
      module: rec.module,
      description: rec.description,
      expectedResult: rec.expectedResult,
      actualResult: rec.actualResult,
      status: rec.status,
      executionTime: rec.executionTime
    });
    row.height = 24;
    const isPass = rec.status === 'Passed';
    row.eachCell((cell, colNumber) => {
      cell.font = { name: 'Segoe UI', size: 10 };
      cell.border = THIN_BORDER;
      cell.alignment = {
        vertical: 'middle',
        horizontal: colNumber === 1 || colNumber === 6 || colNumber === 7 ? 'center' : 'left',
        wrapText: true
      };
      if (colNumber === 6) {
        cell.font = {
          name: 'Segoe UI',
          size: 10,
          bold: true,
          color: { argb: isPass ? COLORS.mintText : COLORS.coralText }
        };
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: isPass ? COLORS.mintFill : COLORS.coralFill }
        };
      } else if (idx % 2 === 1) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.zebra } };
      }
    });
  });

  return sheet;
}

function addSummarySheet(workbook, title, suiteEntries) {
  const sheet = workbook.addWorksheet('Summary', { views: [{ showGridLines: true }] });
  sheet.columns = [
    { width: 28 },
    { width: 18 },
    { width: 16 },
    { width: 16 },
    { width: 18 },
    { width: 22 }
  ];

  sheet.mergeCells('A1:F1');
  const titleCell = sheet.getCell('A1');
  titleCell.value = title;
  titleCell.font = { name: 'Segoe UI', size: 16, bold: true, color: { argb: 'FFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.darkInk } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  sheet.getRow(1).height = 38;

  sheet.mergeCells('A2:F2');
  const subCell = sheet.getCell('A2');
  subCell.value = `SignVision AI Vi v3 QA Report | Commit: ${resolveCommitSha()} | Generated: ${new Date().toISOString()}`;
  subCell.font = { name: 'Segoe UI', size: 10, italic: true, color: { argb: '334155' } };
  sheet.getRow(2).height = 20;

  sheet.addRow([]);

  const tableHeader = sheet.addRow([
    'Suite',
    'Total Tests',
    'Passed',
    'Failed',
    'Success Rate',
    'Duration'
  ]);
  tableHeader.height = 26;
  tableHeader.eachCell((cell) => {
    cell.font = { name: 'Segoe UI', size: 11, bold: true, color: { argb: 'FFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.accentBlue } };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.border = THIN_BORDER;
  });

  const combined = [];
  suiteEntries.forEach(({ label, results }) => {
    combined.push(...results);
    const st = computeStats(results);
    const row = sheet.addRow([
      label,
      st.total,
      st.passed,
      st.failed,
      `${st.successRate}%`,
      `${(st.totalMs / 1000).toFixed(2)} s`
    ]);
    row.height = 24;
    row.eachCell((cell, col) => {
      cell.font = { name: 'Segoe UI', size: 10, bold: col === 1 };
      cell.alignment = { vertical: 'middle', horizontal: col === 1 ? 'left' : 'center' };
      cell.border = THIN_BORDER;
    });
  });

  const grand = computeStats(combined);
  const totalRow = sheet.addRow([
    'Overall Total',
    grand.total,
    grand.passed,
    grand.failed,
    `${grand.successRate}%`,
    `${(grand.totalMs / 1000).toFixed(2)} s`
  ]);
  totalRow.height = 26;
  totalRow.eachCell((cell, col) => {
    cell.font = { name: 'Segoe UI', size: 11, bold: true, color: { argb: COLORS.darkInk } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.mintFill } };
    cell.alignment = { vertical: 'middle', horizontal: col === 1 ? 'left' : 'center' };
    cell.border = THIN_BORDER;
  });
}

async function writeSuiteWorkbook(fileName, title, suiteLabel, results) {
  ensureDirs();
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'SignVision AI QA Framework';
  workbook.created = new Date();
  addSummarySheet(workbook, title, [{ label: suiteLabel, results }]);
  addResultSheet(workbook, 'Test Results', results);
  const outPath = path.join(REPORTS_DIR, fileName);
  await workbook.xlsx.writeFile(outPath);
  return outPath;
}

async function writeMasterWorkbook(suiteEntries) {
  ensureDirs();
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'SignVision AI QA Framework';
  workbook.created = new Date();
  addSummarySheet(workbook, 'SignVision AI Vi v3 — Master QA Summary Report', suiteEntries);

  const allRows = [];
  suiteEntries.forEach(({ label, sheetTab, results }) => {
    addResultSheet(workbook, sheetTab || label, results);
    allRows.push(...results);
  });
  addResultSheet(workbook, `All Consolidated (${allRows.length})`, allRows);

  const outPath = path.join(REPORTS_DIR, 'Master_Report.xlsx');
  await workbook.xlsx.writeFile(outPath);
  return outPath;
}

module.exports = {
  writeSuiteWorkbook,
  writeMasterWorkbook,
  computeStats
};
