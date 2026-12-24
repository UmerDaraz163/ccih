const xlsx = require('xlsx');

const filePath = process.argv[2];
if (!filePath) {
  console.error('Usage: node scripts/inspect-xlsx.cjs <path-to-xlsx>');
  process.exit(1);
}

const wb = xlsx.readFile(filePath);
console.log('sheets:', wb.SheetNames);
const sheet = wb.Sheets[wb.SheetNames[0]];
const rows = xlsx.utils.sheet_to_json(sheet, { defval: '' });
console.log('rowCount:', rows.length);
console.log('keys:', Object.keys(rows[0] || {}));
console.log('sample:', rows[0] || null);
console.log('first5:', rows.slice(0, 5));

const rowsAoa = xlsx.utils.sheet_to_json(sheet, { header: 1, defval: '' });
console.log('aoa_first5:', rowsAoa.slice(0, 5));