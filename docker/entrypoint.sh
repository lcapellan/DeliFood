#!/bin/sh
# Prepara la base de datos y arranca el API. Se ejecuta al iniciar el contenedor.

set -eu

echo "[entrypoint] Esperando a PostgreSQL ..."

attempt=1
max_attempts=15

until node src/db/migrate.js; do
  if [ "$attempt" -ge "$max_attempts" ]; then
    echo "[entrypoint] No se pudo preparar la base de datos tras $max_attempts intentos." >&2
    exit 1
  fi

  echo "[entrypoint] Intento $attempt/$max_attempts fallido, reintentando en 3 s ..."
  attempt=$((attempt + 1))
  sleep 3
done

echo "[entrypoint] Cargando datos iniciales (idempotente) ..."
node src/db/seed.js || echo "[entrypoint] Aviso: el seed falló, la aplicación continúa igual."

echo "[entrypoint] Iniciando API en el puerto ${PORT:-4000} ..."
exec node src/index.js
