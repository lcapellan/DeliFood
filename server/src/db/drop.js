import { pool } from './pool.js';

async function run() {
  console.log('[reset] eliminando el esquema public ...');
  await pool.query('drop schema public cascade');
  await pool.query('create schema public');
  console.log('[reset] esquema limpio. Ejecuta ahora: npm run db:migrate && npm run db:seed');
}

run()
  .catch((error) => {
    console.error('[reset] fallo:', error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
