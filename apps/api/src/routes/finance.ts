import { Router } from 'express';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware';
import { z } from 'zod';

const router = Router();

// Get finance overview
router.get('/', requireAuth, async (_req: AuthenticatedRequest, res) => {
  res.json({ data: { totalRevenue: 0, totalExpenses: 0, netProfit: 0 } });
});

// Get finance by code
router.get('/code/:code', requireAuth, async (_req: AuthenticatedRequest, res) => {
  res.json({ data: { code: _req.params.code, name: 'Finance Code' } });
});

// Create finance entry
router.post('/', requireAuth, requireRole('finance_officer', 'erp_administrator'), async (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    type: z.enum(['income', 'expense']),
    amount: z.number().positive(),
    description: z.string().min(1),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Validation error', code: 'VALIDATION_ERROR' });
  }
  res.status(201).json({ data: { id: 'fin-001', ...parsed.data } });
});

// Cash flow
router.get('/cash-flow', requireAuth, async (_req: AuthenticatedRequest, res) => {
  res.json({ data: { operating: 0, investing: 0, financing: 0 } });
});

// Payments
router.get('/payments', requireAuth, async (_req: AuthenticatedRequest, res) => {
  res.json({ data: [] });
});

export default router;
