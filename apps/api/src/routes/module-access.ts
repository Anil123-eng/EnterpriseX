import { Router } from 'express';
import { pool } from '../lib/db';
import { BaseService } from '../services/base.service';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware';
import { z } from 'zod';

const router = Router();
const service = new BaseService(pool);

// List module access grants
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

  const result = await service.paginate<any>('module_access', where.length ? where.join(' AND ') : '', params, { page, limit });
  res.json({ data: result.data, meta: { total: result.total, page: result.page, limit: result.limit, totalPages: result.totalPages } });
});

// Get module access for a user
router.get('/user/:userId', requireAuth, async (req, res) => {
  const result = await service.query(
    'SELECT * FROM module_access WHERE user_id = $1 AND is_active = true ORDER BY module',
    [req.params.userId]
  );
  res.json(result.rows);
});

// Grant module access
router.post('/', requireAuth, requireRole('erp_administrator'), async (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    userId: z.string().uuid('Valid user required'),
    organizationId: z.string().uuid().optional(),
    branchId: z.string().uuid().optional(),
    departmentId: z.string().uuid().optional(),
    warehouseId: z.string().uuid().optional(),
    module: z.string().min(1, 'Module is required'),
    canView: z.boolean().default(false),
    canCreate: z.boolean().default(false),
    canEdit: z.boolean().default(false),
    canDelete: z.boolean().default(false),
    canApprove: z.boolean().default(false),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Validation error', code: 'VALIDATION_ERROR', details: parsed.error.flatten() });
  }

  try {
    const result = await service.query(
      `INSERT INTO module_access (user_id, organization_id, branch_id, department_id, warehouse_id, module, can_view, can_create, can_edit, can_delete, can_approve, granted_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING
        id, user_id, organization_id, branch_id, department_id, warehouse_id, module,
        can_view AS "canView", can_create AS "canCreate", can_edit AS "canEdit",
        can_delete AS "canDelete", can_approve AS "canApprove",
        granted_at, granted_by, is_active, created_at, updated_at`,
      [parsed.data.userId, parsed.data.organizationId || null, parsed.data.branchId || null, parsed.data.departmentId || null, parsed.data.warehouseId || null, parsed.data.module, parsed.data.canView, parsed.data.canCreate, parsed.data.canEdit, parsed.data.canDelete, parsed.data.canApprove, req.user!.id]
    );
    res.status(201).json({ data: result.rows[0] });
  } catch (err: any) {
    res.status(500).json({ error: err.message, code: 'INTERNAL_ERROR' });
  }
});

// Update module access
router.put('/:id', requireAuth, requireRole('erp_administrator'), async (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    canView: z.boolean().optional(),
    canCreate: z.boolean().optional(),
    canEdit: z.boolean().optional(),
    canDelete: z.boolean().optional(),
    canApprove: z.boolean().optional(),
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
    `UPDATE module_access SET ${fields.join(', ')} WHERE id = $1 RETURNING
     id, user_id, organization_id, branch_id, department_id, warehouse_id, module,
     can_view AS "canView", can_create AS "canCreate", can_edit AS "canEdit",
     can_delete AS "canDelete", can_approve AS "canApprove",
     granted_at, granted_by, is_active, created_at, updated_at`,
    [req.params.id, ...values]
  );
  if (result.rows.length === 0) {
    return res.status(404).json({ error: 'Module access not found', code: 'NOT_FOUND' });
  }
  res.json({ data: result.rows[0] });
});

// Revoke module access
router.delete('/:id', requireAuth, requireRole('erp_administrator'), async (req, res) => {
  const result = await service.query('DELETE FROM module_access WHERE id = $1 RETURNING id', [req.params.id]);
  if (result.rows.length === 0) {
    return res.status(404).json({ error: 'Module access not found', code: 'NOT_FOUND' });
  }
  res.status(204).send();
});

export default router;
