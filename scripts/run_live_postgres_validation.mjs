import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * Spins up an isolated, disposable local PostgreSQL 17.2 cluster using the portable
 * server binaries extracted in %TEMP%\ke-pg17\pgsql\bin, executes the live PostgreSQL
 * Vitest integration & backup/restore suite, and shuts down + deletes the temp cluster.
 */
const pgBin = path.join(os.tmpdir(), 'ke-pg17', 'pgsql', 'bin');
const initdbExe = path.join(pgBin, 'initdb.exe');
const pgCtlExe = path.join(pgBin, 'pg_ctl.exe');
const postgresExe = path.join(pgBin, 'postgres.exe');

if (!fs.existsSync(postgresExe)) {
  console.error(`[pg-runner] Portable PostgreSQL binaries not found at ${pgBin}`);
  process.exit(1);
}

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ke-pg17-data-'));
const logFile = path.join(dataDir, 'pg.log');
const port = '55432';

function run(cmd, args, opts = {}) {
  const res = spawnSync(cmd, args, { stdio: 'inherit', ...opts });
  if (res.status !== 0) {
    throw new Error(`${path.basename(cmd)} exited with code ${res.status}`);
  }
}

let started = false;
try {
  console.log(`[pg-runner] Initializing disposable PostgreSQL 17.2 cluster in ${dataDir} (port ${port})...`);
  run(initdbExe, ['-D', dataDir, '-U', 'postgres', '-A', 'trust', '--encoding=UTF8', '--no-locale']);

  console.log('[pg-runner] Starting PostgreSQL 17.2 server...');
  run(pgCtlExe, ['-D', dataDir, '-l', logFile, '-o', `-p ${port} -k "" -h 127.0.0.1`, 'start']);
  started = true;

  const adminUrl = `postgres://postgres@127.0.0.1:${port}/postgres`;
  console.log('[pg-runner] Running live PostgreSQL Vitest suite...');
  run('npx.cmd', ['vitest', 'run', 'tests/integration/keBeta5LivePostgres.test.ts'], {
    shell: true,
    env: {
      ...process.env,
      KE_TEST_POSTGRES_ADMIN_URL: adminUrl,
    },
  });
  console.log('[pg-runner] Live PostgreSQL 17.2 validation PASSED!');
} finally {
  if (started) {
    console.log('[pg-runner] Stopping disposable PostgreSQL 17.2 server...');
    spawnSync(pgCtlExe, ['-D', dataDir, '-m', 'fast', 'stop'], { stdio: 'inherit' });
  }
  fs.rmSync(dataDir, { recursive: true, force: true });
}
