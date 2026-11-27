import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const root = process.cwd();
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const distDir = path.join(root, 'dist');

if (!fs.existsSync(distDir)) {
  console.error('[build-manifest] dist/ directory not found; run vite build first.');
  process.exit(1);
}

let gitCommit = 'unknown';
let gitBranch = 'unknown';
let gitDirty = false;
try {
  gitCommit = execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
  gitBranch = execSync('git rev-parse --abbrev-ref HEAD', { encoding: 'utf8' }).trim();
  gitDirty = execSync('git status --porcelain', { encoding: 'utf8' }).trim().length > 0;
} catch {
  // Ignore if building outside git
}

function walkCount(dir) {
  let files = 0;
  let totalBytes = 0;
  if (!fs.existsSync(dir)) return { files, totalBytes };
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const sub = walkCount(full);
      files += sub.files;
      totalBytes += sub.totalBytes;
    } else {
      files += 1;
      totalBytes += fs.statSync(full).size;
    }
  }
  return { files, totalBytes };
}

const distStats = walkCount(distDir);
const modelsStats = walkCount(path.join(distDir, 'assets', 'models'));
const osmStats = walkCount(path.join(distDir, 'data', 'harare-roads'));

const manifest = {
  name: pkg.name,
  version: pkg.version,
  releaseChannel: 'closed-beta-rc',
  builtAtIso: new Date().toISOString(),
  git: {
    commit: gitCommit,
    branch: gitBranch,
    dirty: gitDirty,
  },
  saveSchemaVersion: 12,
  nodeVersion: process.version,
  artifacts: {
    distFiles: distStats.files,
    distBytes: distStats.totalBytes,
    modelGlbFiles: modelsStats.files,
    modelBytes: modelsStats.totalBytes,
    osmRoadFiles: osmStats.files,
    osmRoadBytes: osmStats.totalBytes,
  },
};

fs.writeFileSync(
  path.join(distDir, 'build-manifest.json'),
  `${JSON.stringify(manifest, null, 2)}\n`,
  'utf8'
);

console.log(
  `[build-manifest] Emitted dist/build-manifest.json (${manifest.version} @ ${gitCommit}, ${distStats.files} files, ${(distStats.totalBytes / 1024 / 1024).toFixed(2)} MB)`
);
