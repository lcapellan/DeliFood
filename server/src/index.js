import { createApp } from './app.js';
import { config } from './config.js';
import { pool } from './db/pool.js';

const app = createApp();

const server = app.listen(config.port, () => {
  console.log('');
  console.log('  DeliFood API');
  console.log(`  http://localhost:${config.port}/api/health`);
  console.log(`  CORS permitido para: ${config.clientOrigin.join(', ') || '(ninguno)'}`);
  console.log('');
});

async function shutdown(signal) {
  console.log(`\n[api] ${signal} recibido, cerrando servidor ...`);
  server.close(async () => {
    await pool.end().catch(() => {});
    process.exit(0);
  });

  setTimeout(() => process.exit(1), 8_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
