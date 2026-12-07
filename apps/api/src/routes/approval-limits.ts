import { Router } from 'express';
import { pool } from '../lib/db';
import { BaseService } from '../services/base.service';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware';
import { z } from 'zod';

const router = Router();
const service = new BaseService(pool);

// List approval limits
router.get('/', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { page, limit, userId, module } = z.object({
    page: z.coerce.number().default(1),
    limit: z.coerce.number().default(20),
    userId: z.string().uuid().optional(),
    module: z.string().optional(),
  }).parse(req.query);

  const where = [];
  const params: unknown[] = [];
  if (userId) {
    where.push(`user_id = $${params.length + 1}`);
    params.push(userId);
  }
  if (module) {
    where.push(`module = $${params.length + 1}`);
    params.push(module);
  }

  const result = await service.paginate<any>('approval_limits', where.length ? where.join(' AND ') : '', params, { page, limit });
  res.json({ data: result.data, meta: { total: result.total, page: result.page, limit: result.limit, totalPages: result.totalPages } });
});

// Get approval limits for a user
router.get('/user/:userId', requireAuth, async (req, res) => {
  const result = await service.query(
    'SELECT * FROM approval_limits WHERE user_id = $1 AND is_active = true ORDER BY module',
    [req.params.userId]
  );
  res.json(result.rows);
});

// Set approval limit
router.post('/', requireAuth, requireRole('erp_administrator'), async (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    userId: z.string().uuid('Valid user required'),
    organizationId: z.string().uuid().optional(),
    module: z.string().min(1, 'Module is required'),
    maxAmount: z.number().nonnegative('Max amount must not be negative'),
    currency: z.string().default('USD'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Validation error', code: 'VALIDATION_ERROR', details: parsed.error.flatten() });
  }

  try {
    const result = await service.query(
      `INSERT INTO approval_limits (user_id, organization_id, module, max_amount, currency)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [parsed.data.userId, parsed.data.organizationId || null, parsed.data.module, parsed.data.maxAmount, parsed.data.currency]
    );
    const row = result.rows[0];
    res.status(201).json({ data: { ...row, max_amount: Number(row.max_amount) } });
  } catch (err: any) {
    res.status(500).json({ error: err.message, code: 'INTERNAL_ERROR' });
  }
});

// Update approval limit
router.put('/:id', requireAuth, requireRole('erp_administrator'), async (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    maxAmount: z.number().nonnegative().optional(),
    currency: z.string().optional(),
    isActive: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Validation error', code: 'VALIDATION_ERROR', details: parsed.error.flatten() });
  }

  const fields = Object.entries(parsed.data)
    .filter(([_, v]) => v !== undefined)
    .map(([k], i) => `${k.replace(/([A-Z])/g, '_$1').toLowerCase()} = $${i + 2}`);
  const values = Object.entries(parsed.data).filter(([_, v]) => v !== undefined).map(([_, v]) => v);

  if (fields.length === 0) {
    return res.status(400).json({ error: 'No fields to update', code: 'NO_FIELDS' });
  }

  const result = await service.query(
    `UPDATE approval_limits SET ${fields.join(', ')} WHERE id = $1 RETURNING *`,
    [req.params.id, ...values]
  );
  if (result.rows.length === 0) {
    return res.status(404).json({ error: 'Approval limit not found', code: 'NOT_FOUND' });
  }
  const row = result.rows[0];
  res.json({ data: { ...row, max_amount: Number(row.max_amount) } });
});

// Delete approval limit
router.delete('/:id', requireAuth, requireRole('erp_administrator'), async (req, res) => {
  const result = await service.query('DELETE FROM approval_limits WHERE id = $1 RETURNING id', [req.params.id]);
  if (result.rows.length === 0) {
    return res.status(404).json({ error: 'Approval limit not found', code: 'NOT_FOUND' });
  }
  res.status(204).send();
});

export default router;
