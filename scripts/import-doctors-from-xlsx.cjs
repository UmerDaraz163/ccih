const fs = require('fs');
const path = require('path');
const xlsx = require('xlsx');

const inputPath = process.argv[2];
const outputPath = process.argv[3];

if (!inputPath || !outputPath) {
  console.error(
    'Usage: node scripts/import-doctors-from-xlsx.cjs <path-to-xlsx> <output-json-path>'
  );
  process.exit(1);
}

const wb = xlsx.readFile(inputPath);
const sheet = wb.Sheets[wb.SheetNames[0]];
const rows = xlsx.utils.sheet_to_json(sheet, { header: 1, defval: '' });

const isBlankRow = (row) => row.every((cell) => String(cell || '').trim() === '');

const normalize = (v) => String(v || '').replace(/\s+/g, ' ').trim();

let currentBranch = '';
let header = null;
let doctors = [];

for (const row of rows) {
  if (!row || row.length === 0 || isBlankRow(row)) continue;

  const c0 = normalize(row[0]);
  const c1 = normalize(row[1]);

  // Title row (often: "CDC G8 Doctors List")
  if (doctors.length === 0 && c0 && !c1 && row.slice(1).every((c) => normalize(c) === '')) {
    currentBranch = c0.replace(/\s*doctors\s*list\s*$/i, '').trim();
    continue;
  }

  // Header row
  if (c0.toLowerCase() === 's.no' || c0.toLowerCase() === 's.no.') {
    header = row.map((c) => normalize(c).toLowerCase());
    continue;
  }

  // Branch/section marker rows (non-numeric first column with mostly-empty rest)
  if (Number.isNaN(Number(c0)) && c0 && row.slice(1).every((c) => normalize(c) === '')) {
    currentBranch = c0.replace(/\s*doctors\s*list\s*$/i, '').trim();
    continue;
  }

  // Data rows: first column is numeric serial
  const serial = Number(c0);
  if (!Number.isFinite(serial)) continue;

  // If header is not detected, assume standard positions.
  const name = normalize(row[1]);
  const department = normalize(row[2]);
  const opdDays = normalize(row[3]);
  const time = normalize(row[4]);
  const fee = normalize(row[5]);

  if (!name || !department) continue;

  doctors.push({
    id: doctors.length + 1,
    name,
    spec: department,
    branch: currentBranch || '',
    opdDays,
    time,
    fee,
  });
}

fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, JSON.stringify(doctors, null, 2), 'utf8');
console.log(`Wrote ${doctors.length} doctors to ${outputPath}`);