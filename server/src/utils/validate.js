import { badRequest } from './http.js';

export function text(value, field, { min = 1, max = 500, required = true } = {}) {
  if (value === undefined || value === null) {
    if (required) throw badRequest(`El campo "${field}" es obligatorio`);
    return null;
  }
  if (typeof value !== 'string') throw badRequest(`El campo "${field}" debe ser texto`);
  const clean = value.trim();
  if (!clean) {
    if (required) throw badRequest(`El campo "${field}" es obligatorio`);
    return null;
  }
  if (clean.length < min) throw badRequest(`El campo "${field}" debe tener al menos ${min} caracteres`);
  if (clean.length > max) throw badRequest(`El campo "${field}" no puede superar ${max} caracteres`);
  return clean;
}

export function email(value) {
  const clean = text(value, 'correo', { min: 5, max: 160 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(clean)) {
    throw badRequest('Ingresa un correo electrónico válido');
  }
  return clean;
}

export function password(value) {
  if (typeof value !== 'string' || value.length < 8) {
    throw badRequest('La contraseña debe tener al menos 8 caracteres');
  }
  if (value.length > 72) {
    throw badRequest('La contraseña no puede superar 72 caracteres');
  }
  return value;
}

export function integer(value, field, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  const parsed =
    typeof value === 'number' ? value : Number(String(value ?? '').trim());
  if (!Number.isInteger(parsed)) throw badRequest(`El campo "${field}" debe ser un número entero`);
  if (parsed < min) throw badRequest(`El campo "${field}" debe ser mayor o igual a ${min}`);
  if (parsed > max) throw badRequest(`El campo "${field}" debe ser menor o igual a ${max}`);
  return parsed;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isoDate(value, field, { required = true } = {}) {
  if (!value) {
    if (required) throw badRequest(`El campo "${field}" es obligatorio`);
    return null;
  }
  const clean = String(value).slice(0, 10);
  if (!ISO_DATE.test(clean) || Number.isNaN(new Date(`${clean}T12:00:00`).getTime())) {
    throw badRequest(`El campo "${field}" debe tener el formato AAAA-MM-DD`);
  }
  return clean;
}

export function oneOf(value, field, allowed, fallback = null) {
  if (value === undefined || value === null || value === '') return fallback;
  if (!allowed.includes(value)) {
    throw badRequest(`El campo "${field}" debe ser uno de: ${allowed.join(', ')}`);
  }
  return value;
}

export function boolean(value, field) {
  if (typeof value === 'boolean') return value;
  if (value === 'true') return true;
  if (value === 'false') return false;
  throw badRequest(`El campo "${field}" debe ser verdadero o falso`);
}
