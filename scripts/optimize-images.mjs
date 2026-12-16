import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

sharp.cache(false);

const IMAGES_DIR = path.resolve('public/images');
const MUTABLE_TEXT_DIRS = [path.resolve('src'), path.resolve('public')];
const READONLY_REF_DIRS = [path.resolve('pending'), path.resolve('scripts')];
const TEXT_EXTS = new Set(['.astro', '.ts', '.tsx', '.js', '.mjs', '.css', '.md', '.json', '.webmanifest', '.html', '.py']);
const RASTER_EXTS = new Set(['.png', '.jpg', '.jpeg']);
const MAX_WEBP_BYTES = 800 * 1024;
const DRY_RUN = process.argv.includes('--dry-run');
const PRUNE_UNUSED = process.argv.includes('--prune');

function walkFiles(dir, filterFn, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, filterFn, out);
    } else if (filterFn(full, entry.name)) {
      out.push(full);
    }
  }
  return out;
}

const mutableTextFiles = MUTABLE_TEXT_DIRS.flatMap((dir) =>
  walkFiles(dir, (full) => TEXT_EXTS.has(path.extname(full).toLowerCase()))
);
const readonlyRefFiles = READONLY_REF_DIRS.flatMap((dir) =>
  walkFiles(dir, (full) => TEXT_EXTS.has(path.extname(full).toLowerCase()))
);
const textContents = new Map(mutableTextFiles.map((f) => [f, fs.readFileSync(f, 'utf8')]));
const readonlyContents = new Map(readonlyRefFiles.map((f) => [f, fs.readFileSync(f, 'utf8')]));

function findReferencingFiles(relWebPath, baseName) {
  const mutable = [];
  for (const [file, content] of textContents.entries()) {
    if (content.includes(relWebPath) || content.includes(baseName)) {
      mutable.push(file);
    }
  }
  let readonlyHit = false;
  for (const content of readonlyContents.values()) {
    if (content.includes(relWebPath) || content.includes(baseName)) {
      readonlyHit = true;
      break;
    }
  }
  return { mutable, readonlyHit };
}

const imageFiles = walkFiles(
  IMAGES_DIR,
  (_full, name) => name !== '.gitkeep' && !name.startsWith('.')
);

let convertedCount = 0;
let prunedCount = 0;
let bytesBefore = 0;
let bytesAfter = 0;
const modifiedTextFiles = new Set();

for (const imgPath of imageFiles) {
  const relFromPublic = '/' + path.relative(path.resolve('public'), imgPath).split(path.sep).join('/');
  const baseName = path.basename(imgPath);
  const ext = path.extname(imgPath).toLowerCase();
  const stat = fs.statSync(imgPath);
  const { mutable: refs, readonlyHit } = findReferencingFiles(relFromPublic, baseName);

  if (refs.length === 0 && !readonlyHit) {
    if (PRUNE_UNUSED) {
      bytesBefore += stat.size;
      prunedCount++;
      console.log(`[prune] ${relFromPublic} (${Math.round(stat.size / 1024)} KB)`);
      if (!DRY_RUN) {
        fs.unlinkSync(imgPath);
      }
    }
    continue;
  }

  // Keep master assets referenced only by scripts/pending untouched
  if (refs.length === 0 || readonlyHit) {
    continue;
  }

  const isBlog = relFromPublic.startsWith('/images/blog/');
  const maxWidth = isBlog ? 1200 : 1400;

  if (ext === '.webp' && stat.size > MAX_WEBP_BYTES) {
    bytesBefore += stat.size;
    if (!DRY_RUN) {
      const outBuf = await sharp(fs.readFileSync(imgPath))
        .rotate()
        .resize({ width: maxWidth, withoutEnlargement: true })
        .webp({ quality: 82, effort: 5 })
        .toBuffer();
      fs.writeFileSync(imgPath, outBuf);
      bytesAfter += outBuf.length;
      console.log(
        `[recompress] ${relFromPublic} (${Math.round(stat.size / 1024)} KB) -> (${Math.round(outBuf.length / 1024)} KB)`
      );
    } else {
      console.log(`[dry-run recompress] ${relFromPublic} (${Math.round(stat.size / 1024)} KB)`);
    }
    convertedCount++;
    continue;
  }

  if (!RASTER_EXTS.has(ext)) {
    continue;
  }

  const webpPath = imgPath.slice(0, -ext.length) + '.webp';
  const webpRel = relFromPublic.slice(0, -ext.length) + '.webp';

  bytesBefore += stat.size;

  if (!DRY_RUN) {
    if (!fs.existsSync(webpPath)) {
      const outBuf = await sharp(fs.readFileSync(imgPath))
        .rotate()
        .resize({ width: maxWidth, withoutEnlargement: true })
        .webp({ quality: 82, effort: 5 })
        .toBuffer();
      fs.writeFileSync(webpPath, outBuf);
    }
    const newSize = fs.statSync(webpPath).size;
    bytesAfter += newSize;

    // Update references in text files (skip pending/ so we don't mutate draft archives unless needed)
    for (const refFile of refs) {
      const prev = textContents.get(refFile);
      const next = prev
        .replaceAll(relFromPublic, webpRel)
        .replaceAll(baseName, path.basename(webpPath));
      if (next !== prev) {
        textContents.set(refFile, next);
        modifiedTextFiles.add(refFile);
      }
    }

    fs.unlinkSync(imgPath);
    console.log(
      `[webp] ${relFromPublic} (${Math.round(stat.size / 1024)} KB) -> ${webpRel} (${Math.round(newSize / 1024)} KB)`
    );
  } else {
    console.log(`[dry-run webp] ${relFromPublic} (${Math.round(stat.size / 1024)} KB) -> ${webpRel} (${refs.length} ref(s))`);
  }

  convertedCount++;
}

if (!DRY_RUN) {
  for (const file of modifiedTextFiles) {
    fs.writeFileSync(file, textContents.get(file), 'utf8');
  }
}

console.log(
  `\nSummary (${DRY_RUN ? 'DRY RUN' : 'APPLIED'}): converted=${convertedCount}, pruned=${prunedCount}, textFilesUpdated=${modifiedTextFiles.size}, before=${(bytesBefore / 1024 / 1024).toFixed(2)} MB, after=${(bytesAfter / 1024 / 1024).toFixed(2)} MB`
);
