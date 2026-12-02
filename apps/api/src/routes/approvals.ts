import { Router } from 'express';
import { pool } from '../lib/db';
import { BaseService } from '../services/base.service';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware';
import { z } from 'zod';

const router = Router();
const service = new BaseService(pool);

// List approvals
router.get('/', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { page, limit } = z.object({ page: z.coerce.number().default(1), limit: z.coerce.number().default(20) }).parse(req.query);
  const result = await service.paginate<any>('approvals', '', [], { page, limit });
  res.json({ data: result.data, meta: { total: result.total, page: result.page, limit: result.limit, totalPages: result.totalPages } });
});

// Get pending approvals for user
router.get('/pending', requireAuth, async (req: AuthenticatedRequest, res) => {
  const result = await service.query(
    `SELECT a.* FROM approvals a WHERE a.approver_id = $1 AND a.status = 'pending'`,
    [req.user!.id]
  );
  res.json(result.rows);
});

// Approve/reject
router.post('/:id/decide', requireAuth, requireRole('department_manager', 'erp_administrator'), async (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    status: z.enum(['approved', 'rejected']),
    comments: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Validation error', code: 'VALIDATION_ERROR' });
  }

  const result = await service.query(
    `UPDATE approvals SET status = $1, comments = $2, decided_at = NOW()
     WHERE id = $3 AND approver_id = $4 AND status = 'pending' RETURNING *`,
    [parsed.data.status, parsed.data.comments || null, req.params.id, req.user!.id]
  );
  if (result.rows.length === 0) {
    return res.status(404).json({ error: 'Approval not found or already decided', code: 'INVALID_STATUS' });
  }
  res.json(result.rows[0]);
});

export default router;
