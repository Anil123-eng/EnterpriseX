import { Router } from 'express';
import { pool } from '../lib/db';
import { BaseService } from '../services/base.service';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware';
import { z } from 'zod';

const router = Router();
const service = new BaseService(pool);

// Create payment
router.post('/', requireAuth, requireRole('finance_officer', 'erp_administrator'), async (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    invoiceId: z.string().uuid(),
    amount: z.number().positive(),
    currency: z.string().default('USD'),
    paymentMethod: z.string().default('bank_transfer'),
    reference: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Validation error', code: 'VALIDATION_ERROR' });
  }

  const paymentNumber = 'PAY-' + Date.now().toString(36).toUpperCase();

  try {
    const result = await service.transaction(async (client) => {
      const paymentInsert = await client.query(
        `INSERT INTO payments (payment_number, invoice_id, amount, currency, payment_method, reference, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
        [paymentNumber, parsed.data.invoiceId, parsed.data.amount, parsed.data.currency, parsed.data.paymentMethod, parsed.data.reference || null, req.user!.id]
      );
      const payment = paymentInsert.rows[0];

      const invoice = await client.query('SELECT total_amount FROM invoices WHERE id = $1', [parsed.data.invoiceId]);
      const totalPaid = await client.query(
        `SELECT COALESCE(SUM(amount), 0) as total FROM payments WHERE invoice_id = $1`,
        [parsed.data.invoiceId]
      );
      const invoiceTotal = parseFloat(invoice.rows[0].total_amount);
      const totalPaidAmount = parseFloat(totalPaid.rows[0].total);

      if (totalPaidAmount >= invoiceTotal) {
        await client.query("UPDATE invoices SET status = 'paid' WHERE id = $1", [parsed.data.invoiceId]);
      }

      return payment;
    });

    res.status(201).json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message, code: 'INTERNAL_ERROR' });
  }
});

export default router;
