export class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'AppError';
    this.status = status;
  }
}

export const badRequest = (message) => new AppError(400, message);
export const unauthorized = (message = 'Debes iniciar sesión para continuar') => new AppError(401, message);
export const forbidden = (message = 'No tienes permiso para hacer esto') => new AppError(403, message);
export const notFound = (message = 'No encontramos lo que buscabas') => new AppError(404, message);
export const conflict = (message) => new AppError(409, message);

/** Envuelve un handler async para que los errores lleguen al middleware. */
export const asyncHandler = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);
