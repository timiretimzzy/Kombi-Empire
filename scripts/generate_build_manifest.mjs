import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const root = process.cwd();
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const distDir = path.join(root, 'dist');
const serverDir = path.join(root, 'dist-server');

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

function walkAndHash(dir, excludeFiles = new Set()) {
  let files = 0;
  let totalBytes = 0;
  const hash = crypto.createHash('sha256');
  if (!fs.existsSync(dir)) return { files, totalBytes, sha256: null };

  const entries = [];
  function collect(cur) {
    for (const entry of fs.readdirSync(cur, { withFileTypes: true })) {
      const full = path.join(cur, entry.name);
      if (entry.isDirectory()) collect(full);
      else entries.push(full);
    }
  }
  collect(dir);
  entries.sort();

  for (const full of entries) {
    const rel = path.relative(dir, full).replaceAll('\\', '/');
    if (excludeFiles.has(rel)) continue;
    const buf = fs.readFileSync(full);
    files += 1;
    totalBytes += buf.length;
    hash.update(rel);
    hash.update('\0');
    hash.update(buf);
  }
  return { files, totalBytes, sha256: hash.digest('hex') };
}

const distStats = walkAndHash(distDir, new Set(['build-manifest.json']));
const serverStats = walkAndHash(serverDir);
const modelsStats = walkAndHash(path.join(distDir, 'assets', 'models'));
const osmStats = walkAndHash(path.join(distDir, 'data', 'harare-roads'));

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
  hashes: {
    clientBuildSha256: distStats.sha256,
    backendBuildSha256: serverStats.sha256,
  },
  artifacts: {
    distFiles: distStats.files,
    distBytes: distStats.totalBytes,
    serverFiles: serverStats.files,
    serverBytes: serverStats.totalBytes,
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
  `[build-manifest] Emitted dist/build-manifest.json (${manifest.version} @ ${gitCommit}, client=${distStats.sha256.slice(0, 12)}, server=${serverStats.sha256?.slice(0, 12) ?? 'none'}, ${distStats.files} files, ${(distStats.totalBytes / 1024 / 1024).toFixed(2)} MB)`
);
