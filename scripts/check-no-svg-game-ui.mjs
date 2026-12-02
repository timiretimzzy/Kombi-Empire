import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const SCAN_ROOTS = ['src', 'index.html', 'play/index.html', 'public'];
const TEXT_EXTENSIONS = new Set([
  '.css',
  '.html',
  '.js',
  '.json',
  '.mjs',
  '.ts',
  '.tsx',
]);
const FORBIDDEN = [
  /<\s*svg\b/i,
  /data:image\/svg\+xml/i,
  /image\/svg\+xml/i,
  /createElementNS\s*\(\s*['"]http:\/\/www\.w3\.org\/2000\/svg/i,
  /\.svg(?:[^a-z0-9_-]|$)/i,
];

async function collectFiles(relativePath) {
  const absolutePath = path.join(ROOT, relativePath);
  let entries;
  try {
    entries = await readdir(absolutePath, { withFileTypes: true });
  } catch {
    return [absolutePath];
  }
  const files = [];
  for (const entry of entries) {
    const child = path.join(absolutePath, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectFiles(path.relative(ROOT, child))));
    } else {
      files.push(child);
    }
  }
  return files;
}

const failures = [];
let scannedFiles = 0;
for (const scanRoot of SCAN_ROOTS) {
  for (const absolutePath of await collectFiles(scanRoot)) {
    const relativePath = path.relative(ROOT, absolutePath);
    const extension = path.extname(relativePath).toLowerCase();
    if (extension === '.svg') {
      failures.push(`${relativePath}: SVG asset file`);
      continue;
    }
    if (!TEXT_EXTENSIONS.has(extension)) continue;
    scannedFiles += 1;
    const content = await readFile(absolutePath, 'utf8');
    for (const pattern of FORBIDDEN) {
      const match = pattern.exec(content);
      if (match) failures.push(`${relativePath}: ${pattern} (${match[0]})`);
    }
  }
}

console.log(`SVG audit scan roots: ${SCAN_ROOTS.join(', ')}`);
console.log(`Text files scanned: ${scannedFiles}`);
console.log(`SVG assets found: ${failures.filter((item) => item.endsWith('SVG asset file')).length}`);
console.log(`Forbidden SVG markup/references found: ${failures.length - failures.filter((item) => item.endsWith('SVG asset file')).length}`);
if (failures.length) {
  console.error(failures.join('\n'));
  process.exitCode = 1;
} else {
  console.log('PASS: no SVG game UI markup, data URIs, DOM output, references, or public assets.');
}
