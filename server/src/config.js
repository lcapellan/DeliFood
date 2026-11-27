import 'dotenv/config';

const number = (value, fallback) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const isProduction = process.env.NODE_ENV === 'production';
const jwtSecret = (process.env.JWT_SECRET || '').trim();

if (isProduction && !jwtSecret) {
  throw new Error(
    'JWT_SECRET es obligatorio cuando NODE_ENV=production. Define una clave larga y aleatoria.'
  );
}

export const config = {
  port: number(process.env.PORT, 4000),

  // Dos formas de configurar PostgreSQL:
  //  - DATABASE_URL (desarrollo local)
  //  - PGHOST/PGPORT/PGUSER/PGPASSWORD/PGDATABASE (Docker, admite cualquier carácter en la clave)
  databaseUrl: (process.env.DATABASE_URL || '').trim(),
  database: {
    host: process.env.PGHOST || 'localhost',
    port: number(process.env.PGPORT, 5432),
    user: process.env.PGUSER || 'postgres',
    password: process.env.PGPASSWORD ?? '',
    database: process.env.PGDATABASE || 'delifood',
  },

  jwtSecret: jwtSecret || 'delifood-dev-secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',

  clientOrigin: (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),

  deliveryFeeCents: number(process.env.DELIVERY_FEE_CENTS, 1500),
  freeDeliveryFromCents: number(process.env.FREE_DELIVERY_FROM_CENTS, 20000),
  currency: 'BOB',
  isProduction,
};

export const assertDatabaseConfig = () => {
  if (!config.databaseUrl && !process.env.PGHOST) {
    throw new Error(
      'No hay configuración de base de datos. Define DATABASE_URL o PGHOST/PGUSER/PGPASSWORD/PGDATABASE. Revisa server/.env.example.'
    );
  }
};
