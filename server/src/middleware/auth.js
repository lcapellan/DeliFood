import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { pool } from '../db/pool.js';
import { unauthorized, forbidden } from '../utils/http.js';

export function signToken(user) {
  return jwt.sign({ sub: String(user.id), role: user.role }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
}

export async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token) return next(unauthorized());

    let payload;
    try {
      payload = jwt.verify(token, config.jwtSecret);
    } catch {
      return next(unauthorized('Tu sesión expiró, vuelve a ingresar'));
    }

    const { rows } = await pool.query(
      `select id, full_name, email, phone, address, role, created_at
         from users
        where id = $1`,
      [payload.sub]
    );

    const user = rows[0];
    if (!user) return next(unauthorized('Tu cuenta ya no existe'));

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

export function requireAdmin(req, res, next) {
  if (!req.user) return next(unauthorized());
  if (req.user.role !== 'admin') return next(forbidden('Solo el equipo de DeliFood puede hacer esto'));
  return next();
}
