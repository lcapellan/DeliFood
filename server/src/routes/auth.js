import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { pool } from '../db/pool.js';
import { signToken, requireAuth } from '../middleware/auth.js';
import { asyncHandler, conflict, unauthorized, badRequest } from '../utils/http.js';
import { text, email as parseEmail, password as parsePassword } from '../utils/validate.js';
import { publicUser } from '../utils/serializers.js';

const router = Router();

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const fullName = text(req.body?.fullName, 'nombre', { min: 2, max: 80 });
    const email = parseEmail(req.body?.email);
    const password = parsePassword(req.body?.password);
    const phone = text(req.body?.phone, 'teléfono', { required: false, max: 30 });
    const address = text(req.body?.address, 'dirección', { required: false, max: 240 });

    const passwordHash = await bcrypt.hash(password, 10);

    const inserted = await pool
      .query(
        `insert into users (full_name, email, password_hash, phone, address, role)
         values ($1, $2, $3, $4, $5, 'customer')
         returning id, full_name, email, phone, address, role, created_at`,
        [fullName, email, passwordHash, phone, address]
      )
      .catch((error) => {
        if (error.code === '23505') throw conflict('Ya existe una cuenta con ese correo');
        throw error;
      });

    const user = inserted.rows[0];
    res.status(201).json({ token: signToken(user), user: publicUser(user) });
  })
);

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const email = parseEmail(req.body?.email);
    const password = text(req.body?.password, 'contraseña', { min: 1, max: 72 });

    const { rows } = await pool.query(
      `select id, full_name, email, phone, address, role, password_hash, created_at
         from users
        where lower(email) = $1`,
      [email]
    );

    const user = rows[0];
    if (!user) throw unauthorized('Correo o contraseña incorrectos');

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) throw unauthorized('Correo o contraseña incorrectos');

    res.json({ token: signToken(user), user: publicUser(user) });
  })
);

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json({ user: publicUser(req.user) });
  })
);

router.patch(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const fullName = text(req.body?.fullName ?? req.user.full_name, 'nombre', { min: 2, max: 80 });
    const phone = text(req.body?.phone ?? req.user.phone, 'teléfono', { required: false, max: 30 });
    const address = text(req.body?.address ?? req.user.address, 'dirección', {
      required: false,
      max: 240,
    });

    if (!fullName) throw badRequest('El nombre no puede quedar vacío');

    const { rows } = await pool.query(
      `update users
          set full_name = $1, phone = $2, address = $3
        where id = $4
        returning id, full_name, email, phone, address, role, created_at`,
      [fullName, phone, address, req.user.id]
    );

    res.json({ user: publicUser(rows[0]) });
  })
);

router.patch(
  '/password',
  requireAuth,
  asyncHandler(async (req, res) => {
    const currentPassword = text(req.body?.currentPassword, 'contraseña actual', { min: 1, max: 72 });
    const newPassword = parsePassword(req.body?.newPassword);

    const { rows } = await pool.query('select password_hash from users where id = $1', [
      req.user.id,
    ]);

    const valid = await bcrypt.compare(currentPassword, rows[0].password_hash);
    if (!valid) throw badRequest('La contraseña actual no es correcta');

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await pool.query('update users set password_hash = $1 where id = $2', [
      passwordHash,
      req.user.id,
    ]);

    res.json({ ok: true });
  })
);

export default router;
