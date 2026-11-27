import { Router } from 'express';
import { pool } from '../db/pool.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { asyncHandler, notFound, conflict, badRequest } from '../utils/http.js';
import { text, integer, boolean, oneOf, isoDate } from '../utils/validate.js';
import {
  publicProduct,
  publicOrder,
  publicOrderItem,
  publicSubscription,
} from '../utils/serializers.js';
import { ORDER_STATUSES, SUBSCRIPTION_STATUSES } from '../utils/constants.js';

const router = Router();

router.use(requireAuth, requireAdmin);

const ADMIN_ORDER_SELECT = `
  select o.id,
         o.order_number,
         o.status,
         o.payment_method,
         o.subtotal_cents,
         o.delivery_fee_cents,
         o.total_cents,
         o.delivery_address,
         to_char(o.delivery_date, 'YYYY-MM-DD') as delivery_date,
         o.delivery_slot,
         o.notes,
         o.created_at,
         u.full_name as customer_name,
         u.email     as customer_email,
         u.phone     as customer_phone,
         coalesce((
           select json_agg(
                    json_build_object(
                      'product_id', i.product_id,
                      'product_name', i.product_name,
                      'unit_price_cents', i.unit_price_cents,
                      'quantity', i.quantity,
                      'line_total_cents', i.line_total_cents
                    ) order by i.id
                  )
             from order_items i
            where i.order_id = o.id
         ), '[]'::json) as items
    from orders o
    join users u on u.id = o.user_id
`;

function shapeAdminOrder(row) {
  const items = Array.isArray(row.items) ? row.items.map(publicOrderItem) : [];
  return {
    ...publicOrder(row, items),
    customerName: row.customer_name,
    customerEmail: row.customer_email,
    customerPhone: row.customer_phone,
  };
}

const ADMIN_SUBSCRIPTION_SELECT = `
  select s.id,
         s.plan_id,
         p.name as plan_name,
         p.slug as plan_slug,
         p.price_cents,
         s.frequency,
         s.status,
         s.delivery_address,
         s.notes,
         to_char(s.next_delivery, 'YYYY-MM-DD') as next_delivery,
         s.created_at,
         s.canceled_at,
         u.full_name as owner_name,
         u.email     as owner_email
    from subscriptions s
    join subscription_plans p on p.id = s.plan_id
    join users u on u.id = s.user_id
`;

const slugify = (value) =>
  String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);

// GET /api/admin/stats
router.get(
  '/stats',
  asyncHandler(async (req, res) => {
    const { rows } = await pool.query(`
      select
        (select count(*) from orders)                                            as orders_total,
        (select count(*) from orders where status = 'pendiente')                 as orders_pending,
        (select coalesce(sum(total_cents), 0) from orders where status <> 'cancelado') as revenue_cents,
        (select count(*) from users where role = 'customer')                     as customers_total,
        (select count(*) from subscriptions where status = 'activa')             as subscriptions_active,
        (select count(*) from products where is_active = true)                   as products_active
    `);

    const row = rows[0];
    res.json({
      stats: {
        ordersTotal: Number(row.orders_total),
        ordersPending: Number(row.orders_pending),
        revenueCents: Number(row.revenue_cents),
        customersTotal: Number(row.customers_total),
        subscriptionsActive: Number(row.subscriptions_active),
        productsActive: Number(row.products_active),
      },
    });
  })
);

// GET /api/admin/orders?status=
router.get(
  '/orders',
  asyncHandler(async (req, res) => {
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const params = [];
    let where = '';

    if (status) {
      if (!ORDER_STATUSES.includes(status)) throw badRequest('Estado inválido');
      params.push(status);
      where = `where o.status = $1`;
    }

    const { rows } = await pool.query(
      `${ADMIN_ORDER_SELECT} ${where} order by o.created_at desc limit 200`,
      params
    );

    res.json({ orders: rows.map(shapeAdminOrder) });
  })
);

// PATCH /api/admin/orders/:id  { status }
router.patch(
  '/orders/:id',
  asyncHandler(async (req, res) => {
    const id = integer(req.params.id, 'id', { min: 1 });
    const status = oneOf(req.body?.status, 'estado', ORDER_STATUSES);
    if (!status) throw badRequest('Indica el nuevo estado del pedido');

    const { rowCount } = await pool.query('update orders set status = $1 where id = $2', [
      status,
      id,
    ]);

    if (rowCount === 0) throw notFound('Ese pedido no existe');

    const { rows } = await pool.query(`${ADMIN_ORDER_SELECT} where o.id = $1`, [id]);
    res.json({ order: shapeAdminOrder(rows[0]) });
  })
);

// GET /api/admin/subscriptions?status=
router.get(
  '/subscriptions',
  asyncHandler(async (req, res) => {
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const params = [];
    let where = '';

    if (status) {
      if (!SUBSCRIPTION_STATUSES.includes(status)) throw badRequest('Estado inválido');
      params.push(status);
      where = `where s.status = $1`;
    }

    const { rows } = await pool.query(
      `${ADMIN_SUBSCRIPTION_SELECT} ${where} order by s.created_at desc limit 200`,
      params
    );

    res.json({ subscriptions: rows.map(publicSubscription) });
  })
);

// PATCH /api/admin/subscriptions/:id  { status, nextDelivery }
router.patch(
  '/subscriptions/:id',
  asyncHandler(async (req, res) => {
    const id = integer(req.params.id, 'id', { min: 1 });
    const status = oneOf(req.body?.status, 'estado', SUBSCRIPTION_STATUSES, undefined);
    const nextDelivery = isoDate(req.body?.nextDelivery, 'próxima entrega', { required: false });

    if (!status && !nextDelivery) throw badRequest('No hay cambios para aplicar');

    const { rowCount } = await pool.query(
      `update subscriptions
          set status = coalesce($1::text, status),
              next_delivery = coalesce($2::date, next_delivery),
              canceled_at = case when $1::text = 'cancelada' then now() else canceled_at end,
              updated_at = now()
        where id = $3`,
      [status, nextDelivery, id]
    );

    if (rowCount === 0) throw notFound('Esa suscripción no existe');

    const { rows } = await pool.query(`${ADMIN_SUBSCRIPTION_SELECT} where s.id = $1`, [id]);
    res.json({ subscription: publicSubscription(rows[0]) });
  })
);

// GET /api/admin/products  (incluye inactivos)
router.get(
  '/products',
  asyncHandler(async (req, res) => {
    const { rows } = await pool.query(
      `select id, slug, name, description, category, unit, emoji, price_cents, stock, image_url, is_active
         from products
        order by is_active desc, category asc, name asc`
    );
    res.json({ products: rows.map(publicProduct) });
  })
);

// POST /api/admin/products
router.post(
  '/products',
  asyncHandler(async (req, res) => {
    const name = text(req.body?.name, 'nombre', { min: 3, max: 120 });
    const description = text(req.body?.description, 'descripción', {
      required: false,
      max: 600,
    });
    const category = text(req.body?.category, 'categoría', { max: 60 });
    const unit = text(req.body?.unit, 'unidad', { max: 40 });
    const emoji = text(req.body?.emoji, 'emoji', { required: false, max: 8 });
    const priceCents = integer(req.body?.priceCents, 'precio', { min: 0, max: 100_000_000 });
    const stock = integer(req.body?.stock ?? 0, 'stock', { min: 0, max: 100_000 });
    const imageUrl = text(req.body?.imageUrl, 'imagen', { required: false, max: 400 });
    const slug = slugify(req.body?.slug || name) || `producto-${Date.now()}`;

    const inserted = await pool
      .query(
        `insert into products (slug, name, description, category, unit, emoji, price_cents, stock, image_url)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         returning id, slug, name, description, category, unit, emoji, price_cents, stock, image_url, is_active`,
        [slug, name, description ?? '', category, unit, emoji ?? '🍽️', priceCents, stock, imageUrl]
      )
      .catch((error) => {
        if (error.code === '23505') throw conflict('Ya existe un producto con ese nombre');
        throw error;
      });

    res.status(201).json({ product: publicProduct(inserted.rows[0]) });
  })
);

// PATCH /api/admin/products/:id
router.patch(
  '/products/:id',
  asyncHandler(async (req, res) => {
    const id = integer(req.params.id, 'id', { min: 1 });

    const { rows: current } = await pool.query(
      `select id, name, description, category, unit, emoji, price_cents, stock, image_url, is_active
         from products where id = $1`,
      [id]
    );

    if (current.length === 0) throw notFound('Ese producto no existe');
    const product = current[0];

    const name = req.body?.name !== undefined
      ? text(req.body.name, 'nombre', { min: 3, max: 120 })
      : product.name;
    const description = req.body?.description !== undefined
      ? text(req.body.description, 'descripción', { required: false, max: 600 }) ?? ''
      : product.description;
    const category = req.body?.category !== undefined
      ? text(req.body.category, 'categoría', { max: 60 })
      : product.category;
    const unit = req.body?.unit !== undefined
      ? text(req.body.unit, 'unidad', { max: 40 })
      : product.unit;
    const emoji = req.body?.emoji !== undefined
      ? text(req.body.emoji, 'emoji', { required: false, max: 8 }) ?? product.emoji
      : product.emoji;
    const priceCents = req.body?.priceCents !== undefined
      ? integer(req.body.priceCents, 'precio', { min: 0, max: 100_000_000 })
      : product.price_cents;
    const stock = req.body?.stock !== undefined
      ? integer(req.body.stock, 'stock', { min: 0, max: 100_000 })
      : product.stock;
    const imageUrl = req.body?.imageUrl !== undefined
      ? text(req.body.imageUrl, 'imagen', { required: false, max: 400 })
      : product.image_url;
    const isActive = req.body?.isActive !== undefined
      ? boolean(req.body.isActive, 'activo')
      : product.is_active;

    const { rows } = await pool.query(
      `update products
          set name = $1, description = $2, category = $3, unit = $4, emoji = $5,
              price_cents = $6, stock = $7, image_url = $8, is_active = $9
        where id = $10
        returning id, slug, name, description, category, unit, emoji, price_cents, stock, image_url, is_active`,
      [name, description, category, unit, emoji, priceCents, stock, imageUrl, isActive, id]
    );

    res.json({ product: publicProduct(rows[0]) });
  })
);

// DELETE /api/admin/products/:id  (desactiva, no borra historial)
router.delete(
  '/products/:id',
  asyncHandler(async (req, res) => {
    const id = integer(req.params.id, 'id', { min: 1 });
    const { rowCount } = await pool.query('update products set is_active = false where id = $1', [id]);
    if (rowCount === 0) throw notFound('Ese producto no existe');
    res.json({ ok: true });
  })
);

// GET /api/admin/customers
router.get(
  '/customers',
  asyncHandler(async (req, res) => {
    const { rows } = await pool.query(
      `select u.id,
              u.full_name,
              u.email,
              u.phone,
              u.address,
              u.created_at,
              (select count(*) from orders o where o.user_id = u.id)::int      as orders_count,
              (select count(*) from subscriptions s where s.user_id = u.id)::int as subscriptions_count
         from users u
        where u.role = 'customer'
        order by u.created_at desc
        limit 200`
    );

    res.json({
      customers: rows.map((row) => ({
        id: Number(row.id),
        fullName: row.full_name,
        email: row.email,
        phone: row.phone,
        address: row.address,
        createdAt: row.created_at,
        ordersCount: row.orders_count,
        subscriptionsCount: row.subscriptions_count,
      })),
    });
  })
);

export default router;
