import { Router } from 'express';
import { pool } from '../lib/db';
import { BaseService } from '../services/base.service';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware';
import { z } from 'zod';

const router = Router();
const service = new BaseService(pool);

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
