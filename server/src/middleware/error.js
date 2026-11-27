import { config } from '../config.js';

export function notFoundHandler(req, res) {
  res.status(404).json({ error: 'Ruta no encontrada' });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(error, req, res, next) {
  const status = Number.isInteger(error.status) ? error.status : 500;

  if (status >= 500) {
    console.error('[api] error:', error);
  }

  const message =
    status >= 500 && config.isProduction
      ? 'Ocurrió un error inesperado, intenta de nuevo'
      : error.message || 'Ocurrió un error inesperado';

  res.status(status).json({ error: message });
}
