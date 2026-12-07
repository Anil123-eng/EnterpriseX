import { Router } from 'express';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware';
import { z } from 'zod';

const router = Router();

// List invoices
router.get('/', requireAuth, async (_req: AuthenticatedRequest, res) => {
  res.json({ data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } });
});

// Create invoice
router.post('/', requireAuth, async (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    customerId: z.string().uuid(),
    amount: z.number().positive(),
    currency: z.string().default('USD'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Validation error', code: 'VALIDATION_ERROR' });
  }
  res.status(201).json({ data: { id: 'inv-001', ...parsed.data, status: 'draft' } });
});

// Issue invoice
router.post('/:id/issue', requireAuth, requireRole('finance_officer', 'erp_administrator'), async (req: AuthenticatedRequest, res) => {
  res.status(404).json({ error: 'Invoice not found or not in draft status', code: 'NOT_FOUND' });
});

// Pay invoice
router.post('/:id/pay', requireAuth, async (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    amount: z.number().positive(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Validation error', code: 'VALIDATION_ERROR' });
  }
  res.json({ data: { id: req.params.id, status: 'paid' } });
});

export default router;
