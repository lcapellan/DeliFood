import pg from 'pg';
import { config, assertDatabaseConfig } from '../config.js';

const { Pool } = pg;

assertDatabaseConfig();

// Si hay DATABASE_URL manda esa; si no, se usan las variables sueltas (Docker).
const connection = config.databaseUrl
  ? { connectionString: config.databaseUrl }
  : { ...config.database };

export const pool = new Pool({
  ...connection,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
});

pool.on('error', (error) => {
  console.error('[db] error inesperado en un cliente inactivo:', error.message);
});

/** Ejecuta una consulta y devuelve las filas. */
export async function query(text, params) {
  const result = await pool.query(text, params);
  return result.rows;
}

/** Ejecuta una consulta y devuelve la primera fila (o null). */
export async function one(text, params) {
  const rows = await query(text, params);
  return rows[0] ?? null;
}
