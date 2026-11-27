import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from './pool.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sqlDir = path.join(__dirname, '..', 'sql');

async function run() {
  await pool.query(`
    create table if not exists schema_migrations (
      filename   text        primary key,
      applied_at timestamptz not null default now()
    )
  `);

  const files = (await fs.readdir(sqlDir))
    .filter((file) => file.endsWith('.sql'))
    .sort();

  const { rows: applied } = await pool.query('select filename from schema_migrations');
  const alreadyApplied = new Set(applied.map((row) => row.filename));

  let executed = 0;

  for (const file of files) {
    if (alreadyApplied.has(file)) {
      console.log(`[migrate] omitida (ya aplicada): ${file}`);
      continue;
    }

    const sql = await fs.readFile(path.join(sqlDir, file), 'utf8');
    const client = await pool.connect();

    try {
      console.log(`[migrate] aplicando ${file} ...`);
      await client.query('begin');
      await client.query(sql);
      await client.query('insert into schema_migrations (filename) values ($1)', [file]);
      await client.query('commit');
      executed += 1;
      console.log(`[migrate] OK ${file}`);
    } catch (error) {
      await client.query('rollback').catch(() => {});
      console.error(`[migrate] ERROR en ${file}: ${error.message}`);
      throw error;
    } finally {
      client.release();
    }
  }

  console.log(
    executed > 0
      ? `[migrate] listo, ${executed} migracion(es) aplicada(s).`
      : '[migrate] la base de datos ya estaba al dia.'
  );
}

run()
  .catch((error) => {
    console.error('[migrate] fallo:', error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
