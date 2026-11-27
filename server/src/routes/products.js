import { Router } from 'express';
import { pool } from '../db/pool.js';
import { asyncHandler, notFound } from '../utils/http.js';
import { publicProduct } from '../utils/serializers.js';

const router = Router();

// GET /api/products?category=Carnes&q=pollo
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';

    const conditions = ['is_active = true'];
    const params = [];

    if (category) {
      params.push(category);
      conditions.push(`category = $${params.length}`);
    }

    if (search) {
      params.push(`%${search}%`);
      conditions.push(`(name ilike $${params.length} or description ilike $${params.length})`);
    }

    const { rows } = await pool.query(
      `select id, slug, name, description, category, unit, emoji, price_cents, stock, image_url, is_active
         from products
        where ${conditions.join(' and ')}
        order by category asc, name asc`,
      params
    );

    res.json({ products: rows.map(publicProduct) });
  })
);

// GET /api/products/categories  (debe ir antes de /:slug)
router.get(
  '/categories',
  asyncHandler(async (req, res) => {
    const { rows } = await pool.query(
      `select category, count(*)::int as total
         from products
        where is_active = true
        group by category
        order by category asc`
    );
    res.json({ categories: rows.map((row) => ({ name: row.category, total: row.total })) });
  })
);

// GET /api/products/:slug
router.get(
  '/:slug',
  asyncHandler(async (req, res) => {
    const { rows } = await pool.query(
      `select id, slug, name, description, category, unit, emoji, price_cents, stock, image_url, is_active
         from products
        where slug = $1 and is_active = true`,
      [req.params.slug]
    );

    if (rows.length === 0) throw notFound('Ese producto no existe o ya no está disponible');
    res.json({ product: publicProduct(rows[0]) });
  })
);

export default router;
