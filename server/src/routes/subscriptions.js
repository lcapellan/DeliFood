import { Router } from 'express';
import { pool } from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, badRequest, notFound } from '../utils/http.js';
import { text, integer, isoDate, oneOf } from '../utils/validate.js';
import { publicSubscription } from '../utils/serializers.js';
import { FREQUENCIES, SUBSCRIPTION_STATUSES } from '../utils/constants.js';

const router = Router();

const SELECT_SUBSCRIPTION = `
  select s.id,
         s.plan_id,
         p.name  as plan_name,
         p.slug  as plan_slug,
         p.price_cents,
         s.frequency,
         s.status,
         s.delivery_address,
         s.notes,
         to_char(s.next_delivery, 'YYYY-MM-DD') as next_delivery,
         s.created_at,
         s.canceled_at
    from subscriptions s
    join subscription_plans p on p.id = s.plan_id
`;

function todayISO() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

function addDays(isoDateString, days) {
  const date = new Date(`${isoDateString}T12:00:00`);
  date.setDate(date.getDate() + days);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

// POST /api/subscriptions
router.post(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const planId = integer(req.body?.planId, 'plan', { min: 1 });
    const frequency = oneOf(req.body?.frequency, 'frecuencia', FREQUENCIES, 'semanal');
    const deliveryAddress = text(req.body?.deliveryAddress, 'dirección de entrega', {
      min: 8,
      max: 240,
    });
    const notes = text(req.body?.notes, 'notas', { required: false, max: 400 });
    const startDate = isoDate(req.body?.startDate, 'fecha de inicio', { required: false });

    const { rows: planRows } = await pool.query(
      'select id, is_active from subscription_plans where id = $1',
      [planId]
    );

    if (planRows.length === 0) throw notFound('Ese plan no existe');
    if (!planRows[0].is_active) throw badRequest('Ese plan ya no está disponible');

    const nextDelivery = startDate ?? addDays(todayISO(), 3);

    const { rows } = await pool.query(
      `insert into subscriptions
         (user_id, plan_id, frequency, status, delivery_address, notes, next_delivery)
       values ($1, $2, $3, 'activa', $4, $5, $6)
       returning id`,
      [req.user.id, planId, frequency, deliveryAddress, notes, nextDelivery]
    );

    const { rows: created } = await pool.query(
      `${SELECT_SUBSCRIPTION} where s.id = $1`,
      [rows[0].id]
    );

    res.status(201).json({ subscription: publicSubscription(created[0]) });
  })
);

// GET /api/subscriptions/mine
router.get(
  '/mine',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { rows } = await pool.query(
      `${SELECT_SUBSCRIPTION} where s.user_id = $1 order by s.created_at desc`,
      [req.user.id]
    );
    res.json({ subscriptions: rows.map(publicSubscription) });
  })
);

// PATCH /api/subscriptions/:id  { status }
router.patch(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = integer(req.params.id, 'id', { min: 1 });
    const status = oneOf(req.body?.status, 'estado', SUBSCRIPTION_STATUSES);
    if (!status) throw badRequest('Indica el nuevo estado de la suscripción');

    const { rows } = await pool.query(
      `${SELECT_SUBSCRIPTION} where s.id = $1 and s.user_id = $2`,
      [id, req.user.id]
    );

    if (rows.length === 0) throw notFound('Esa suscripción no existe');

    await pool.query(
      `update subscriptions
          set status = $1::text,
              canceled_at = case when $1::text = 'cancelada' then now() else null end,
              updated_at = now()
        where id = $2 and user_id = $3`,
      [status, id, req.user.id]
    );

    const { rows: updated } = await pool.query(`${SELECT_SUBSCRIPTION} where s.id = $1`, [id]);
    res.json({ subscription: publicSubscription(updated[0]) });
  })
);

export default router;
