import { Router } from 'express';
import { pool } from '../lib/db';
import { BaseService } from '../services/base.service';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware';
import { z } from 'zod';

const router = Router();
const service = new BaseService(pool);

// List departments
router.get('/', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { page, limit, orgId, branchId } = z.object({
    page: z.coerce.number().default(1),
    limit: z.coerce.number().default(20),
    orgId: z.string().uuid().optional(),
    branchId: z.string().uuid().optional(),
  }).parse(req.query);

  const where = [];
  const params: unknown[] = [];
  if (orgId) {
    where.push(`organization_id = $${params.length + 1}`);
    params.push(orgId);
  }
  if (branchId) {
    where.push(`branch_id = $${params.length + 1}`);
    params.push(branchId);
  }

  const result = await service.paginate<any>('departments', where.length ? where.join(' AND ') : '', params, { page, limit });
  res.json({ data: result.data, meta: { total: result.total, page: result.page, limit: result.limit, totalPages: result.totalPages } });
});

// Get department
router.get('/:id', requireAuth, async (req, res) => {
  const result = await service.query('SELECT * FROM departments WHERE id = $1', [req.params.id]);
  if (result.rows.length === 0) {
    return res.status(404).json({ error: 'Department not found', code: 'NOT_FOUND' });
  }
  res.json(result.rows[0]);
});

// Create department
router.post('/', requireAuth, requireRole('erp_administrator'), async (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    organizationId: z.string().uuid('Valid organization required'),
    branchId: z.string().uuid().optional(),
    name: z.string().min(1, 'Department name is required'),
    code: z.string().min(1, 'Department code is required'),
    headUserId: z.string().uuid().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Validation error', code: 'VALIDATION_ERROR', details: parsed.error.flatten() });
  }

  try {
    const result = await service.query(
      `INSERT INTO departments (organization_id, branch_id, name, code, head_user_id, created_by)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [parsed.data.organizationId, parsed.data.branchId || null, parsed.data.name, parsed.data.code, parsed.data.headUserId || null, req.user!.id]
    );
    res.status(201).json(result.rows[0]);
  } catch (err: any) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Department code already exists in this organization', code: 'DUPLICATE_DEPARTMENT' });
    }
    res.status(500).json({ error: err.message, code: 'INTERNAL_ERROR' });
  }
});

// Update department
router.put('/:id', requireAuth, requireRole('erp_administrator'), async (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    name: z.string().min(1).optional(),
    code: z.string().min(1).optional(),
    branchId: z.string().uuid().optional(),
    headUserId: z.string().uuid().optional(),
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
    `UPDATE departments SET ${fields.join(', ')} WHERE id = $1 RETURNING *`,
    [req.params.id, ...values]
  );
  if (result.rows.length === 0) {
    return res.status(404).json({ error: 'Department not found', code: 'NOT_FOUND' });
  }
  res.json(result.rows[0]);
});

export default router;
