import { Router } from 'express';
import { pool } from '../lib/db';
import { BaseService } from '../services/base.service';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware';
import { z } from 'zod';

const router = Router();
const service = new BaseService(pool);

// List audit trail
router.get('/', requireAuth, requireRole('erp_administrator', 'finance_officer'), async (req: AuthenticatedRequest, res) => {
  const { page, limit } = z.object({ page: z.coerce.number().default(1), limit: z.coerce.number().default(20) }).parse(req.query);
  const where = [];
  const params: unknown[] = [];
  if (req.query.tableName) {
    where.push(`table_name = $${params.length + 1}`);
    params.push(req.query.tableName);
  }
  const result = await service.paginate<any>('audit_trail', where.length ? where.join(' AND ') : '', params, { page, limit });
  res.json({ data: result.data, meta: { total: result.total, page: result.page, limit: result.limit, totalPages: result.totalPages } });
});

export default router;
