import { Router } from 'express';
import { pool } from '../db/pool.js';
import { asyncHandler } from '../utils/http.js';
import { publicPlan } from '../utils/serializers.js';

const router = Router();

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { rows } = await pool.query(
      `select id, slug, name, tagline, description, price_cents, deliveries_per_month,
              contents, is_featured, sort_order
         from subscription_plans
        where is_active = true
        order by sort_order asc, price_cents asc`
    );
    res.json({ plans: rows.map(publicPlan) });
  })
);

export default router;
