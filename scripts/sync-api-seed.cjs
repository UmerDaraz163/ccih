// Copies the bundled data into public/api/seed/ so the PHP API can create
// its live data files on first run. Runs automatically before `npm run build`.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const outDir = path.join(root, 'public', 'api', 'seed');
fs.mkdirSync(outDir, { recursive: true });

const files = {
  'doctors.json': 'src/data/doctors.import.json',
  'jobs.json': 'src/data/jobs.json',
  'gallery.json': 'src/data/gallery.json',
  'site-image-slots.json': 'src/data/siteImages.json',
};
for (const [out, src] of Object.entries(files)) {
  const data = JSON.parse(fs.readFileSync(path.join(root, src), 'utf8'));
  fs.writeFileSync(path.join(outDir, out), JSON.stringify(data, null, 2) + '\n');
  console.log(`seed: ${src} -> public/api/seed/${out} (${data.length} items)`);
}
