import { Router } from 'express';
import { pool } from '../lib/db';
import { BaseService } from '../services/base.service';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware';
import { z } from 'zod';

const router = Router();
const service = new BaseService(pool);

// List organizations
router.get('/', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { page, limit } = z.object({ page: z.coerce.number().default(1), limit: z.coerce.number().default(20) }).parse(req.query);
  const result = await service.paginate<any>('organizations', '', [], { page, limit });
  res.json({ data: result.data, meta: { total: result.total, page: result.page, limit: result.limit, totalPages: result.totalPages } });
});

// Get organization
router.get('/:id', requireAuth, async (req, res) => {
  const result = await service.query('SELECT * FROM organizations WHERE id = $1', [req.params.id]);
  if (result.rows.length === 0) {
    return res.status(404).json({ error: 'Organization not found', code: 'NOT_FOUND' });
  }
  res.json(result.rows[0]);
});

// Create organization
router.post('/', requireAuth, requireRole('erp_administrator'), async (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    name: z.string().min(1, 'Organization name is required'),
    code: z.string().min(1, 'Organization code is required'),
    address: z.string().optional(),
    phone: z.string().optional(),
    email: z.string().email('Invalid email').optional(),
    taxId: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Validation error', code: 'VALIDATION_ERROR', details: parsed.error.flatten() });
  }

  try {
    const result = await service.query(
      `INSERT INTO organizations (name, code, address, phone, email, tax_id, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [parsed.data.name, parsed.data.code, parsed.data.address || null, parsed.data.phone || null, parsed.data.email || null, parsed.data.taxId || null, req.user!.id]
    );
    res.status(201).json(result.rows[0]);
  } catch (err: any) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Organization code already exists', code: 'DUPLICATE_ORGANIZATION' });
    }
    res.status(500).json({ error: err.message, code: 'INTERNAL_ERROR' });
  }
});

// Update organization
router.put('/:id', requireAuth, requireRole('erp_administrator'), async (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    name: z.string().min(1).optional(),
    code: z.string().min(1).optional(),
    address: z.string().optional(),
    phone: z.string().optional(),
    email: z.string().email('Invalid email').optional(),
    taxId: z.string().optional(),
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
    `UPDATE organizations SET ${fields.join(', ')} WHERE id = $1 RETURNING *`,
    [req.params.id, ...values]
  );
  if (result.rows.length === 0) {
    return res.status(404).json({ error: 'Organization not found', code: 'NOT_FOUND' });
  }
  res.json(result.rows[0]);
});

export default router;
