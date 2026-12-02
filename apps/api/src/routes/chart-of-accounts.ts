import { Router } from 'express';
import { pool } from '../lib/db';
import { BaseService } from '../services/base.service';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware';
import { z } from 'zod';

const router = Router();
const service = new BaseService(pool);

// List chart of accounts
router.get('/', requireAuth, async (req: AuthenticatedRequest, res) => {
  const result = await service.query('SELECT * FROM chart_of_accounts WHERE is_active = true ORDER BY code');
  res.json(result.rows);
});

// Get account
router.get('/:id', requireAuth, async (req, res) => {
  const result = await service.query('SELECT * FROM chart_of_accounts WHERE id = $1', [req.params.id]);
  if (result.rows.length === 0) {
    return res.status(404).json({ error: 'Account not found', code: 'NOT_FOUND' });
  }
  res.json(result.rows[0]);
});

// Create account
router.post('/', requireAuth, requireRole('finance_officer', 'erp_administrator'), async (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    code: z.string().min(1),
    name: z.string().min(1),
    type: z.enum(['asset', 'liability', 'equity', 'revenue', 'expense']),
    parentId: z.string().uuid().optional(),
    description: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Validation error', code: 'VALIDATION_ERROR' });
  }

  const result = await service.query(
    `INSERT INTO chart_of_accounts (code, name, type, parent_id, description)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [parsed.data.code, parsed.data.name, parsed.data.type, parsed.data.parentId || null, parsed.data.description || null]
  );
  res.status(201).json(result.rows[0]);
});

export default router;
