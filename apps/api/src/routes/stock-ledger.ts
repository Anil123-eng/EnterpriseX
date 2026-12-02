import { Router } from 'express';
import { pool } from '../lib/db';
import { BaseService } from '../services/base.service';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware';
import { z } from 'zod';

const router = Router();
const service = new BaseService(pool);

// Adjust stock
router.post('/adjust', requireAuth, requireRole('warehouse_operator', 'erp_administrator'), async (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    productSku: z.string().min(1),
    productName: z.string().min(1),
    quantity: z.number().int(),
    reason: z.string().min(1),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Validation error', code: 'VALIDATION_ERROR' });
  }

  const result = await service.query(
    `INSERT INTO stock_ledger (product_sku, product_name, movement_type, quantity, reference_type, reference_id, created_by)
     VALUES ($1, $2, 'adjustment', $3, 'adjustment', gen_random_uuid(), $4) RETURNING *`,
    [parsed.data.productSku, parsed.data.productName, parsed.data.quantity, req.user!.id]
  );
  res.status(201).json(result.rows[0]);
});

export default router;
