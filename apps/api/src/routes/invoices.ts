import { Router } from 'express';
import { pool } from '../lib/db';
import { BaseService } from '../services/base.service';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware';
import { z } from 'zod';

const router = Router();
const service = new BaseService(pool);

// Create invoice
router.post('/', requireAuth, requireRole('sales_user', 'finance_officer', 'erp_administrator'), async (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    soId: z.string().uuid().optional(),
    vendorId: z.string().uuid().optional(),
    type: z.enum(['sales', 'purchase']),
    totalAmount: z.number().nonnegative(),
    currency: z.string().default('USD'),
    dueDate: z.string().date().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Validation error', code: 'VALIDATION_ERROR' });
  }

  const invoiceNumber = 'INV-' + Date.now().toString(36).toUpperCase();
  const result = await service.query(
    `INSERT INTO invoices (invoice_number, so_id, vendor_id, type, total_amount, currency, due_date, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
    [invoiceNumber, parsed.data.soId, parsed.data.vendorId, parsed.data.type, parsed.data.totalAmount, parsed.data.currency, parsed.data.dueDate || null, req.user!.id]
  );
  res.status(201).json(result.rows[0]);
});

// Issue invoice (send)
router.post('/:id/issue', requireAuth, requireRole('finance_officer', 'erp_administrator'), async (req, res) => {
  const result = await service.query(
    `UPDATE invoices SET status = 'sent', issued_at = NOW() WHERE id = $1 AND status = 'draft' RETURNING *`,
    [req.params.id]
  );
  if (result.rows.length === 0) {
    return res.status(404).json({ error: 'Invoice not found or not in draft status', code: 'INVALID_STATUS' });
  }
  res.json(result.rows[0]);
});

// Get invoice by ID
router.get('/:id', requireAuth, async (req, res) => {
  const result = await service.query('SELECT * FROM invoices WHERE id = $1', [req.params.id]);
  if (result.rows.length === 0) {
    return res.status(404).json({ error: 'Invoice not found', code: 'NOT_FOUND' });
  }
  res.json(result.rows[0]);
});

export default router;
