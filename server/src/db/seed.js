import bcrypt from 'bcryptjs';
import { pool, one } from './pool.js';
import { config } from '../config.js';

const products = [
  ['pollo-pechuga', 'Pechuga de pollo fresca', 'Pechuga deshuesada del día, ideal para planchar o guisar.', 'Carnes', '1 kg', '🍗', 3200, 40],
  ['carne-res-molida', 'Carne de res molida', 'Molida especial 90/10, sin conservantes.', 'Carnes', '1 kg', '🥩', 4800, 30],
  ['chorizo-criollo', 'Chorizo criollo', 'Chorizo artesanal de la zona sur, ahumado y jugoso.', 'Carnes', '500 g', '🌭', 2500, 50],
  ['pollo-entero', 'Pollo entero', 'Pollo de granja, listo para hornear o freír.', 'Carnes', '1.8 kg', '🐔', 5500, 25],
  ['huevos-docena', 'Huevos de granja', 'Docena de huevos frescos, recogidos el mismo día.', 'Lácteos y huevos', 'docena', '🥚', 1500, 120],
  ['leche-entera', 'Leche entera', 'Leche entera pasteurizada de la cuenca lechera.', 'Lácteos y huevos', '1 L', '🥛', 750, 200],
  ['queso-criollo', 'Queso fresco criollo', 'Queso fresco de vaca, textura suave y sabor láctico.', 'Lácteos y huevos', '500 g', '🧀', 2800, 40],
  ['papa-imilla', 'Papa imilla', 'Papa de altura, lavada y seleccionada a mano.', 'Verduras', '5 kg', '🥔', 3500, 60],
  ['tomate-perita', 'Tomate perita', 'Tomate perita firme, del valle de Cochabamba.', 'Verduras', '3 kg', '🍅', 1800, 45],
  ['cebolla-blanca', 'Cebolla blanca', 'Cebolla de cabeza, tamaño parejo y buen brillo.', 'Verduras', '3 kg', '🧅', 1500, 55],
  ['lechuga-hidroponica', 'Lechuga hidropónica', 'Lechuga hidropónica, limpia y sin tierra.', 'Verduras', '1 unidad', '🥬', 800, 70],
  ['arroz-grano-largo', 'Arroz grano largo', 'Arroz grano largo, suelto y de buen rendimiento.', 'Despensa', '5 kg', '🍚', 4250, 80],
  ['aceite-girasol', 'Aceite de girasol', 'Aceite de girasol refinado, botella de 1 litro.', 'Despensa', '1 L', '🫙', 1400, 90],
  ['fideo-tallarin', 'Fideo tallarín', 'Fideo de sémola, paquete de 500 gramos.', 'Despensa', '500 g', '🍝', 650, 150],
  ['combo-semanal', 'Combo familiar', 'Pollo, papa, verduras, arroz y aceite para toda la semana.', 'Combos', '1 caja', '🧺', 12900, 20],
];

const plans = [
  {
    slug: 'basico',
    name: 'Básico',
    tagline: 'Para una o dos personas',
    description: 'Una caja semanal con lo esencial para cocinar en casa sin pensar en el mercado.',
    price: 8900,
    deliveries: 4,
    contents: ['2 kg de pollo', '3 kg de verduras de temporada', '1 kg de arroz', 'Docena de huevos'],
    featured: false,
    sort: 1,
  },
  {
    slug: 'familiar',
    name: 'Familiar',
    tagline: 'El más pedido',
    description: 'Carne, verduras y despensa para una familia de cuatro. Cambias o pausas cuando quieras.',
    price: 24900,
    deliveries: 4,
    contents: [
      '4 kg de pollo y carne',
      '8 kg de verduras de temporada',
      'Arroz, fideo y aceite',
      'Queso fresco y leche',
      'Envío gratis incluido',
    ],
    featured: true,
    sort: 2,
  },
  {
    slug: 'premium',
    name: 'Premium',
    tagline: 'Despensa completa',
    description: 'Cortes seleccionados, verduras de temporada y despensa completa. Prioridad en la ruta.',
    price: 39900,
    deliveries: 4,
    contents: [
      'Cortes premium de res y pollo',
      'Verduras y frutas de temporada',
      'Despensa completa y aceites',
      'Lácteos, huevos y queso',
      'Postre sorpresa cada semana',
    ],
    featured: false,
    sort: 3,
  },
];

const users = [
  {
    fullName: 'Administrador DeliFood',
    email: 'admin@delifood.bo',
    password: 'Admin2026!',
    phone: '+591 700 00000',
    address: 'Av. Arce 1234, La Paz',
    role: 'admin',
  },
  {
    fullName: 'Cliente Demo',
    email: 'cliente@delifood.bo',
    password: 'Cliente2026!',
    phone: '+591 700 11111',
    address: 'Calle 21 de Calacoto 456, La Paz',
    role: 'customer',
  },
];

/**
 * Datos de ejemplo para que el panel y la cuenta no arranquen vacíos.
 * Es idempotente: si ya existen, no se toca nada.
 */
async function seedDemoActivity() {
  const cliente = await one(
    'select id from users where lower(email) = lower($1)',
    ['cliente@delifood.bo']
  );

  if (!cliente) return;

  const demoOrder = await one('select id from orders where order_number = $1', ['DF-DEMO01']);

  if (!demoOrder) {
    const { rows: products } = await pool.query(
      `select id, name, price_cents
         from products
        where slug = any($1::text[])
        order by array_position($1::text[], slug)`,
      [['pollo-pechuga', 'papa-imilla', 'tomate-perita']]
    );

    if (products.length === 3) {
      const quantities = [1, 1, 2];
      const lines = products.map((product, index) => ({
        id: product.id,
        name: product.name,
        unitPrice: product.price_cents,
        quantity: quantities[index],
        lineTotal: product.price_cents * quantities[index],
      }));

      const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
      const deliveryFee = subtotal >= config.freeDeliveryFromCents ? 0 : config.deliveryFeeCents;
      const total = subtotal + deliveryFee;

      const { rows: orderRows } = await pool.query(
        `insert into orders
           (order_number, user_id, status, payment_method, subtotal_cents, delivery_fee_cents,
            total_cents, delivery_address, delivery_date, delivery_slot, notes, created_at)
         values ($1, $2, 'entregado', 'efectivo', $3, $4, $5, $6,
                 current_date - 2, '18:00 - 21:00', 'Dejar en portería', now() - interval '2 days')
         returning id`,
        [
          'DF-DEMO01',
          cliente.id,
          subtotal,
          deliveryFee,
          total,
          'Calle 21 de Calacoto 456, edificio Torres, piso 3',
        ]
      );

      const orderId = orderRows[0].id;

      for (const line of lines) {
        await pool.query(
          `insert into order_items
             (order_id, product_id, product_name, unit_price_cents, quantity, line_total_cents)
           values ($1, $2, $3, $4, $5, $6)`,
          [orderId, line.id, line.name, line.unitPrice, line.quantity, line.lineTotal]
        );
      }

      console.log('[seed] pedido demo DF-DEMO01 creado');
    }
  }

  const demoSubscription = await one('select id from subscriptions where user_id = $1', [
    cliente.id,
  ]);

  if (!demoSubscription) {
    const plan = await one(
      `select id from subscription_plans where slug = 'familiar'`
    );

    if (plan) {
      await pool.query(
        `insert into subscriptions
           (user_id, plan_id, frequency, status, delivery_address, notes, next_delivery)
         values ($1, $2, 'semanal', 'activa', $3, $4, current_date + 3)`,
        [
          cliente.id,
          plan.id,
          'Calle 21 de Calacoto 456, edificio Torres, piso 3',
          'Timbre 3B',
        ]
      );
      console.log('[seed] suscripción demo creada');
    }
  }
}

async function seed() {
  console.log('[seed] insertando catálogo de productos ...');
  for (const p of products) {
    await pool.query(
      `insert into products (slug, name, description, category, unit, emoji, price_cents, stock)
       values ($1, $2, $3, $4, $5, $6, $7, $8)
       on conflict (slug) do nothing`,
      p
    );
  }

  console.log('[seed] insertando planes de suscripción ...');
  for (const plan of plans) {
    await pool.query(
      `insert into subscription_plans
         (slug, name, tagline, description, price_cents, deliveries_per_month, contents, is_featured, sort_order)
       values ($1, $2, $3, $4, $5, $6, $7::text[], $8, $9)
       on conflict (slug) do nothing`,
      [
        plan.slug,
        plan.name,
        plan.tagline,
        plan.description,
        plan.price,
        plan.deliveries,
        plan.contents,
        plan.featured,
        plan.sort,
      ]
    );
  }

  console.log('[seed] creando usuarios ...');
  for (const user of users) {
    const existing = await one('select id from users where lower(email) = lower($1)', [user.email]);
    if (existing) {
      console.log(`[seed] ya existe ${user.email}`);
      continue;
    }
    const passwordHash = await bcrypt.hash(user.password, 10);
    await pool.query(
      `insert into users (full_name, email, password_hash, phone, address, role)
       values ($1, $2, $3, $4, $5, $6)`,
      [user.fullName, user.email, passwordHash, user.phone, user.address, user.role]
    );
    console.log(`[seed] creado ${user.email}`);
  }

  console.log('[seed] generando actividad de ejemplo ...');
  await seedDemoActivity();

  console.log('');
  console.log('[seed] listo. Credenciales de acceso:');
  console.log('  Admin   -> admin@delifood.bo   / Admin2026!');
  console.log('  Cliente -> cliente@delifood.bo / Cliente2026!');
}

seed()
  .catch((error) => {
    console.error('[seed] fallo:', error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
