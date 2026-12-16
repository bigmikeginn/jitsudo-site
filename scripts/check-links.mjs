import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'node-html-parser';

const root = 'dist';
const htmlFiles = [];
const MAX_IMAGE_BYTES = 800 * 1024;

function walk(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) walk(file);
    else if (entry.name.endsWith('.html')) htmlFiles.push(file);
  }
}

walk(root);
const failures = [];
const checkedAssets = new Set();

for (const file of htmlFiles) {
  const document = parse(fs.readFileSync(file, 'utf8'));
  for (const element of document.querySelectorAll('[href], [src]')) {
    const value = element.getAttribute('href') ?? element.getAttribute('src');
    if (!value || !value.startsWith('/') || value.startsWith('//')) continue;
    const clean = value.split(/[?#]/)[0];
    const candidates = [
      path.join(root, clean),
      path.join(root, clean, 'index.html'),
      path.join(root, `${clean}.html`),
    ];
    const existing = candidates.find((candidate) => fs.existsSync(candidate));
    if (!existing) {
      failures.push(`Broken link/asset in ${file}: ${value}`);
      continue;
    }

    if (clean.startsWith('/images/') && !checkedAssets.has(clean)) {
      checkedAssets.add(clean);
      const ext = path.extname(clean).toLowerCase();
      const size = fs.statSync(existing).size;
      if (clean.startsWith('/images/blog/') && ext === '.png') {
        failures.push(`Uncompressed PNG blog image (${Math.round(size / 1024)} KB): ${clean} — convert to WebP`);
      } else if (ext !== '.svg' && size > MAX_IMAGE_BYTES) {
        failures.push(`Oversized image (${Math.round(size / 1024)} KB > ${MAX_IMAGE_BYTES / 1024} KB): ${clean}`);
      }
    }
  }
}

if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}

console.log(`Checked ${htmlFiles.length} HTML files and ${checkedAssets.size} image assets; no broken links or oversized images found.`);
