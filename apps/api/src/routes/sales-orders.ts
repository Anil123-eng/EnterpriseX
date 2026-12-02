import { Router } from 'express';
import { pool } from '../lib/db';
import { BaseService } from '../services/base.service';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware';
import { z } from 'zod';

const router = Router();
const service = new BaseService(pool);

// List sales orders
router.get('/', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { page, limit } = z.object({ page: z.coerce.number().default(1), limit: z.coerce.number().default(20) }).parse(req.query);
  const result = await service.paginate<any>('sales_orders', '', [], { page, limit });
  res.json({ data: result.data, meta: { total: result.total, page: result.page, limit: result.limit, totalPages: result.totalPages } });
});

// Get sales order with lines
router.get('/:id', requireAuth, async (req, res) => {
  const soResult = await service.query('SELECT * FROM sales_orders WHERE id = $1', [req.params.id]);
  if (soResult.rows.length === 0) {
    return res.status(404).json({ error: 'Sales order not found', code: 'NOT_FOUND' });
  }
  const linesResult = await service.query('SELECT * FROM sales_order_lines WHERE so_id = $1 ORDER BY line_number', [req.params.id]);
  res.json({ ...soResult.rows[0], lines: linesResult.rows });
});

// Create sales order
router.post('/', requireAuth, requireRole('sales_user', 'erp_administrator'), async (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    customerName: z.string().min(1),
    customerEmail: z.string().email().optional(),
    lines: z.array(z.object({
      lineNumber: z.number().int().positive(),
      productSku: z.string().min(1),
      productName: z.string().min(1),
      quantity: z.number().int().positive(),
      unitPrice: z.number().nonnegative(),
    })),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Validation error', code: 'VALIDATION_ERROR' });
  }

  const soNumber = 'SO-' + Date.now().toString(36).toUpperCase();
  let totalAmount = 0;
  for (const line of parsed.data.lines) {
    totalAmount += line.quantity * line.unitPrice;
  }

  try {
    const result = await service.transaction(async (client) => {
      const soInsert = await client.query(
        `INSERT INTO sales_orders (so_number, customer_name, customer_email, total_amount, created_by)
         VALUES ($1, $2, $3, $4, $5) RETURNING *`,
        [soNumber, parsed.data.customerName, parsed.data.customerEmail || null, totalAmount, req.user!.id]
      );
      const so = soInsert.rows[0];

      for (const line of parsed.data.lines) {
        await client.query(
          `INSERT INTO sales_order_lines (so_id, line_number, product_sku, product_name, quantity, unit_price)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [so.id, line.lineNumber, line.productSku, line.productName, line.quantity, line.unitPrice]
        );
      }

      return so;
    });

    res.status(201).json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message, code: 'INTERNAL_ERROR' });
  }
});

// Submit for approval
router.post('/:id/submit', requireAuth, requireRole('sales_user', 'erp_administrator'), async (req, res) => {
  const result = await service.query(
    `UPDATE sales_orders SET status = 'submitted' WHERE id = $1 AND status = 'draft' RETURNING *`,
    [req.params.id]
  );
  if (result.rows.length === 0) {
    return res.status(404).json({ error: 'Sales order not found or not in draft status', code: 'INVALID_STATUS' });
  }
  res.json(result.rows[0]);
});

// Approve
router.post('/:id/approve', requireAuth, requireRole('department_manager', 'erp_administrator'), async (req: AuthenticatedRequest, res) => {
  const result = await service.query(
    `UPDATE sales_orders SET status = 'approved', approved_by = $1, approved_at = NOW()
     WHERE id = $2 AND status = 'submitted' RETURNING *`,
    [req.user!.id, req.params.id]
  );
  if (result.rows.length === 0) {
    return res.status(404).json({ error: 'Sales order not found or not submitted', code: 'INVALID_STATUS' });
  }
  res.json(result.rows[0]);
});

export default router;
