import { Router } from 'express';
import { pool } from '../lib/db';
import { BaseService } from '../services/base.service';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware';
import { z } from 'zod';

const router = Router();
const service = new BaseService(pool);

// List goods receipts
router.get('/', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { page, limit } = z.object({ page: z.coerce.number().default(1), limit: z.coerce.number().default(20) }).parse(req.query);
  const result = await service.paginate<any>('goods_receipts', '', [], { page, limit });
  res.json({ data: result.data, meta: { total: result.total, page: result.page, limit: result.limit, totalPages: result.totalPages } });
});

// Get goods receipt with lines
router.get('/:id', requireAuth, async (req, res) => {
  const grResult = await service.query('SELECT * FROM goods_receipts WHERE id = $1', [req.params.id]);
  if (grResult.rows.length === 0) {
    return res.status(404).json({ error: 'Goods receipt not found', code: 'NOT_FOUND' });
  }
  const linesResult = await service.query('SELECT * FROM goods_receipt_lines WHERE gr_id = $1', [req.params.id]);
  res.json({ ...grResult.rows[0], lines: linesResult.rows });
});

// Create goods receipt
router.post('/', requireAuth, requireRole('warehouse_operator', 'erp_administrator'), async (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    poId: z.string().uuid(),
    lines: z.array(z.object({
      poLineId: z.string().uuid(),
      quantity: z.number().int().positive(),
      unitPrice: z.number().nonnegative(),
    })),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Validation error', code: 'VALIDATION_ERROR' });
  }

  const grNumber = 'GR-' + Date.now().toString(36).toUpperCase();

  try {
    const result = await service.transaction(async (client) => {
      const grInsert = await client.query(
        `INSERT INTO goods_receipts (gr_number, po_id, received_by) VALUES ($1, $2, $3) RETURNING *`,
        [grNumber, parsed.data.poId, req.user!.id]
      );
      const gr = grInsert.rows[0];

      for (const line of parsed.data.lines) {
        await client.query(
          `INSERT INTO goods_receipt_lines (gr_id, po_line_id, quantity, unit_price)
           VALUES ($1, $2, $3, $4)`,
          [gr.id, line.poLineId, line.quantity, line.unitPrice]
        );

        await client.query(
          `UPDATE purchase_order_lines SET received_quantity = received_quantity + $1 WHERE id = $2`,
          [line.quantity, line.poLineId]
        );

        const poLine = await client.query('SELECT product_sku, product_name FROM purchase_order_lines WHERE id = $1', [line.poLineId]);
        const product = poLine.rows[0];

        await client.query(
          `INSERT INTO stock_ledger (product_sku, product_name, movement_type, quantity, unit_cost, reference_type, reference_id, created_by)
           VALUES ($1, $2, 'receipt', $3, $4, 'goods_receipt', $5, $6)`,
          [product.product_sku, product.product_name, line.quantity, line.unitPrice, gr.id, req.user!.id]
        );
      }

      const poLines = await client.query('SELECT quantity, received_quantity FROM purchase_order_lines WHERE po_id = $1', [parsed.data.poId]);
      const allReceived = poLines.rows.every((row: any) => row.received_quantity >= row.quantity);
      if (allReceived) {
        await client.query("UPDATE purchase_orders SET status = 'completed' WHERE id = $1", [parsed.data.poId]);
      }

      return gr;
    });

    res.status(201).json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message, code: 'INTERNAL_ERROR' });
  }
});

export default router;
