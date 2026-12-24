const fs = require('fs');
const path = require('path');

const doctorsJsonPath = process.argv[2] || path.join('src', 'data', 'doctors.import.json');
const photosDir = process.argv[3] || path.join('public', 'doctors');

const normalizeName = (input) => {
  let s = String(input || '').toLowerCase();
  s = s.replace(/\.(png|jpe?g|webp|gif)$/i, '');
  s = s.replace(/\bdr\b/g, '');
  s = s.replace(/\bde\b/g, ''); // common prefix in file names (e.g. "de zawar")
  s = s.replace(/\bbrig\b/g, 'brigadier');
  s = s.replace(/\bcopy\b/g, '');
  s = s.replace(/[()]/g, ' ');
  s = s.replace(/[^a-z0-9]+/g, ' ');
  s = s.replace(/\s+/g, ' ').trim();
  return s;
};

const listFilesRecursive = (dir) => {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFilesRecursive(full));
    else out.push(full);
  }
  return out;
};

const isImage = (filePath) => /\.(png|jpe?g|webp|gif)$/i.test(filePath);

const photos = listFilesRecursive(photosDir).filter(isImage);
const photoByKey = new Map();

for (const abs of photos) {
  const relFromPublic = abs.split(path.sep).join('/').replace(/^public\//i, '');
  const url = `/${relFromPublic}`;
  const base = path.basename(abs);
  const key = normalizeName(base);
  if (!key) continue;
  // prefer first seen; avoid overwriting
  if (!photoByKey.has(key)) photoByKey.set(key, url);
}

const doctors = JSON.parse(fs.readFileSync(doctorsJsonPath, 'utf8'));

let matched = 0;
let unmatched = 0;

const photoKeys = [...photoByKey.keys()];

const bestFuzzyMatch = (doctorKey) => {
  const docTokens = new Set(doctorKey.split(' ').filter(Boolean));
  let best = null;
  let bestScore = 0;

  for (const k of photoKeys) {
    const photoTokens = k.split(' ').filter(Boolean);
    if (photoTokens.length === 0) continue;

    const covered = photoTokens.every((t) => docTokens.has(t));
    if (!covered) continue;

    // Score by token count and total length
    const score = photoTokens.length * 10 + k.length;
    if (score > bestScore) {
      bestScore = score;
      best = k;
    }
  }

  // Accept only if at least 2 tokens match, or it's a long unique key
  if (!best) return null;
  const tokenCount = best.split(' ').filter(Boolean).length;
  if (tokenCount >= 2 || best.length >= 14) return best;
  return null;
};

for (const d of doctors) {
  const key = normalizeName(d.name);
  const direct = photoByKey.get(key);
  if (direct) {
    d.photo = direct;
    matched++;
    continue;
  }

  // fallback: try dropping middle initials/punctuation differences by using first+last
  const parts = key.split(' ').filter(Boolean);
  const fallbackKey = parts.length >= 2 ? `${parts[0]} ${parts[parts.length - 1]}` : key;
  const fallback = photoByKey.get(fallbackKey);
  if (fallback) {
    d.photo = fallback;
    matched++;
  } else {
    const fuzzyKey = bestFuzzyMatch(key);
    if (fuzzyKey) {
      d.photo = photoByKey.get(fuzzyKey);
      matched++;
    } else {
      d.photo = null;
      unmatched++;
    }
  }
}

fs.writeFileSync(doctorsJsonPath, JSON.stringify(doctors, null, 2), 'utf8');
console.log(`Updated ${doctors.length} doctors. matched=${matched} unmatched=${unmatched}`);
