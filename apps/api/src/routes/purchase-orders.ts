import { Router } from 'express';
import { pool } from '../lib/db';
import { BaseService } from '../services/base.service';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware';
import { z } from 'zod';

const router = Router();
const service = new BaseService(pool);

// List purchase orders
router.get('/', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { page, limit } = z.object({ page: z.coerce.number().int().positive().default(1), limit: z.coerce.number().int().positive().max(100).default(20) }).parse(req.query);
  const result = await service.paginate<any>('purchase_orders', '', [], { page, limit });
  res.json({ data: result.data, meta: { total: result.total, page: result.page, limit: result.limit, totalPages: result.totalPages } });
});

// Get purchase order with lines
router.get('/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const poResult = await service.query('SELECT * FROM purchase_orders WHERE id = $1', [req.params.id]);
  if (poResult.rows.length === 0) {
    return res.status(404).json({ error: 'Purchase order not found', code: 'NOT_FOUND' });
  }
  const linesResult = await service.query('SELECT * FROM purchase_order_lines WHERE po_id = $1 ORDER BY line_number', [req.params.id]);
  res.json({ ...poResult.rows[0], lines: linesResult.rows });
});

// Create purchase order
router.post('/', requireAuth, requireRole('procurement_officer', 'erp_administrator'), async (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    vendorId: z.string().uuid(),
    expectedDate: z.string().datetime().optional(),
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

  const poNumber = 'PO-' + Date.now().toString(36).toUpperCase();
  let totalAmount = 0;
  for (const line of parsed.data.lines) {
    totalAmount += line.quantity * line.unitPrice;
  }

  try {
    const result = await service.transaction(async (client) => {
      const poInsert = await client.query(
        `INSERT INTO purchase_orders (po_number, vendor_id, expected_date, total_amount, created_by)
         VALUES ($1, $2, $3, $4, $5) RETURNING *`,
        [poNumber, parsed.data.vendorId, parsed.data.expectedDate || null, totalAmount, req.user!.id]
      );
      const po = poInsert.rows[0];

      for (const line of parsed.data.lines) {
        await client.query(
          `INSERT INTO purchase_order_lines (po_id, line_number, product_sku, product_name, quantity, unit_price)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [po.id, line.lineNumber, line.productSku, line.productName, line.quantity, line.unitPrice]
        );
      }

      return po;
    });

    res.status(201).json(result);
  } catch (err: any) {
    // Handle foreign key violations and other expected errors
    if (err.message && err.message.includes('violates foreign key')) {
      return res.status(400).json({ error: 'Invalid vendor reference', code: 'FOREIGN_KEY_VIOLATION' });
    }
    // Generic error - never expose stack traces
    res.status(500).json({ error: 'Failed to create purchase order', code: 'INTERNAL_ERROR' });
  }
});

// Submit for approval
router.post('/:id/submit', requireAuth, requireRole('procurement_officer', 'erp_administrator'), async (req: AuthenticatedRequest, res) => {
  const result = await service.query(
    `UPDATE purchase_orders SET status = 'submitted' WHERE id = $1 AND status = 'draft' RETURNING *`,
    [req.params.id]
  );
  if (result.rows.length === 0) {
    return res.status(404).json({ error: 'Purchase order not found or not in draft status', code: 'INVALID_STATUS' });
  }
  res.json(result.rows[0]);
});

// Approve
router.post('/:id/approve', requireAuth, requireRole('department_manager', 'erp_administrator'), async (req: AuthenticatedRequest, res) => {
  const result = await service.query(
    `UPDATE purchase_orders SET status = 'approved', approved_by = $1, approved_at = NOW()
     WHERE id = $2 AND status = 'submitted' RETURNING *`,
    [req.user!.id, req.params.id]
  );
  if (result.rows.length === 0) {
    return res.status(404).json({ error: 'Purchase order not found or not submitted', code: 'INVALID_STATUS' });
  }
  res.json(result.rows[0]);
});

// Validate PO line items (standalone validation endpoint)
router.post('/:id/validate-lines', requireAuth, async (req: AuthenticatedRequest, res) => {
  const lineSchema = z.array(z.object({
    lineNumber: z.number().int().positive(),
    productSku: z.string().min(1),
    productName: z.string().min(1),
    quantity: z.number().int().positive(),
    unitPrice: z.number().nonnegative(),
  }));
  const parsed = lineSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid line items', code: 'VALIDATION_ERROR' });
  }
  res.json({ valid: true, count: parsed.data.length });
});

export default router;
