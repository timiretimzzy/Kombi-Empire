import path from 'node:path';
import { createKombiServerApp } from './app.js';
import { loadServerConfig } from './config.js';
import { InMemoryDatabaseStore } from './db/memoryStore.js';
import { PostgresDatabaseStore } from './db/postgresStore.js';

async function main(): Promise<void> {
  const config = loadServerConfig(process.env);
  const store = config.databaseUrl
    ? new PostgresDatabaseStore(
        config.databaseUrl,
        path.resolve(process.cwd(), 'server', 'migrations')
      )
    : new InMemoryDatabaseStore();

  const app = createKombiServerApp({ config, store });
  const { baseUrl } = await app.start();
  console.log(
    `[kombi-empire-api] Listening on ${baseUrl} (db=${config.databaseUrl ? 'postgres' : 'memory_dev'}, smtp=${app.email.isSmtpConfigured() ? 'configured' : 'dev_outbox'})`
  );

  const shutdown = async () => {
    console.log('[kombi-empire-api] Shutting down gracefully...');
    await app.stop();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('[kombi-empire-api] Fatal startup error:', err);
  process.exit(1);
});
