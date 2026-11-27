import { Router } from 'express';
import { pool } from '../db/pool.js';
import { config } from '../config.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, badRequest, notFound, forbidden } from '../utils/http.js';
import { text, integer, isoDate, oneOf } from '../utils/validate.js';
import { publicOrder, publicOrderItem } from '../utils/serializers.js';
import { PAYMENT_METHODS } from '../utils/constants.js';

const router = Router();

const ORDER_COLUMNS = `
  o.id,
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
  o.created_at
`;

const RETURNING_COLUMNS = `
  id,
  order_number,
  status,
  payment_method,
  subtotal_cents,
  delivery_fee_cents,
  total_cents,
  delivery_address,
  to_char(delivery_date, 'YYYY-MM-DD') as delivery_date,
  delivery_slot,
  notes,
  created_at
`;

const ITEMS_JSON = `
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
`;

function orderNumber() {
  const stamp = Date.now().toString(36).toUpperCase();
  const random = Math.floor(Math.random() * 46656)
    .toString(36)
    .toUpperCase()
    .padStart(3, '0');
  return `DF-${stamp}${random}`;
}

function shape(row) {
  const items = Array.isArray(row.items) ? row.items.map(publicOrderItem) : [];
  return publicOrder(row, items);
}

// POST /api/orders  -> crea un pedido desde el carrito
router.post(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const rawItems = req.body?.items;
    if (!Array.isArray(rawItems) || rawItems.length === 0) {
      throw badRequest('Tu carrito está vacío');
    }
    if (rawItems.length > 40) {
      throw badRequest('Un pedido no puede tener más de 40 productos distintos');
    }

    const grouped = new Map();
    rawItems.forEach((item, index) => {
      const productId = integer(item?.productId, `items[${index}].productId`, { min: 1 });
      const quantity = integer(item?.quantity, `items[${index}].quantity`, { min: 1, max: 99 });
      grouped.set(String(productId), (grouped.get(String(productId)) || 0) + quantity);
    });

    const deliveryAddress = text(req.body?.deliveryAddress, 'dirección de entrega', { min: 8, max: 240 });
    const deliveryDate = isoDate(req.body?.deliveryDate, 'fecha de entrega', { required: false });
    const deliverySlot = text(req.body?.deliverySlot, 'franja horaria', { required: false, max: 60 });
    const notes = text(req.body?.notes, 'notas', { required: false, max: 400 });
    const paymentMethod = oneOf(req.body?.paymentMethod, 'método de pago', PAYMENT_METHODS, 'efectivo');

    const client = await pool.connect();

    try {
      await client.query('begin');

      const ids = [...grouped.keys()];
      const { rows: productRows } = await client.query(
        `select id, name, price_cents, stock, is_active
           from products
          where id = any($1::bigint[])
          for update`,
        [ids]
      );

      const byId = new Map(productRows.map((row) => [String(row.id), row]));
      const lines = [];
      let subtotal = 0;

      for (const [productId, quantity] of grouped) {
        const product = byId.get(productId);
        if (!product || !product.is_active) {
          throw badRequest('Uno de los productos de tu carrito ya no está disponible');
        }
        if (product.stock < quantity) {
          throw badRequest(`Solo quedan ${product.stock} unidades de ${product.name}`);
        }

        const unitPrice = product.price_cents;
        const lineTotal = unitPrice * quantity;
        subtotal += lineTotal;
        lines.push({
          productId: product.id,
          name: product.name,
          quantity,
          unitPrice,
          lineTotal,
        });
      }

      const deliveryFee =
        subtotal >= config.freeDeliveryFromCents ? 0 : config.deliveryFeeCents;
      const total = subtotal + deliveryFee;
      const number = orderNumber();

      const { rows: orderRows } = await client.query(
        `insert into orders
           (order_number, user_id, status, payment_method, subtotal_cents,
            delivery_fee_cents, total_cents, delivery_address, delivery_date, delivery_slot, notes)
         values ($1, $2, 'pendiente', $3, $4, $5, $6, $7, $8, $9, $10)
         returning ${RETURNING_COLUMNS}`,
        [
          number,
          req.user.id,
          paymentMethod,
          subtotal,
          deliveryFee,
          total,
          deliveryAddress,
          deliveryDate,
          deliverySlot,
          notes,
        ]
      );

      const order = orderRows[0];

      for (const line of lines) {
        await client.query(
          `insert into order_items
             (order_id, product_id, product_name, unit_price_cents, quantity, line_total_cents)
           values ($1, $2, $3, $4, $5, $6)`,
          [order.id, line.productId, line.name, line.unitPrice, line.quantity, line.lineTotal]
        );

        await client.query('update products set stock = stock - $1 where id = $2', [
          line.quantity,
          line.productId,
        ]);
      }

      await client.query('commit');

      res.status(201).json({
        order: publicOrder(order, lines.map((line) => ({
          productId: Number(line.productId),
          productName: line.name,
          unitPriceCents: line.unitPrice,
          quantity: line.quantity,
          lineTotalCents: line.lineTotal,
        }))),
      });
    } catch (error) {
      await client.query('rollback').catch(() => {});
      throw error;
    } finally {
      client.release();
    }
  })
);

// GET /api/orders/mine
router.get(
  '/mine',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { rows } = await pool.query(
      `select ${ORDER_COLUMNS}, ${ITEMS_JSON}
         from orders o
        where o.user_id = $1
        order by o.created_at desc
        limit 100`,
      [req.user.id]
    );

    res.json({ orders: rows.map(shape) });
  })
);

// GET /api/orders/:id
router.get(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const id = integer(req.params.id, 'id', { min: 1 });

    const { rows } = await pool.query(
      `select ${ORDER_COLUMNS}, ${ITEMS_JSON}
         from orders o
        where o.id = $1`,
      [id]
    );

    const row = rows[0];
    if (!row) throw notFound('Ese pedido no existe');

    const { rows: header } = await pool.query('select user_id from orders where id = $1', [id]);
    const ownerId = Number(header[0].user_id);

    if (ownerId !== Number(req.user.id) && req.user.role !== 'admin') {
      throw forbidden('Ese pedido no te pertenece');
    }

    res.json({ order: shape(row) });
  })
);

export default router;
