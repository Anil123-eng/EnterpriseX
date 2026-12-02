import { Router } from 'express';
import { pool } from '../lib/db';
import { BaseService } from '../services/base.service';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware';
import { z } from 'zod';

const router = Router();
const service = new BaseService(pool);

// List vendors
router.get('/', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { page, limit } = z.object({ page: z.coerce.number().default(1), limit: z.coerce.number().default(20) }).parse(req.query);
  const result = await service.paginate<any>('vendors', '', [], { page, limit });
  res.json({ data: result.data, meta: { total: result.total, page: result.page, limit: result.limit, totalPages: result.totalPages } });
});

// Get vendor
router.get('/:id', requireAuth, async (req, res) => {
  const result = await service.query('SELECT * FROM vendors WHERE id = $1', [req.params.id]);
  if (result.rows.length === 0) {
    return res.status(404).json({ error: 'Vendor not found', code: 'NOT_FOUND' });
  }
  res.json(result.rows[0]);
});

// Create vendor
router.post('/', requireAuth, requireRole('procurement_officer', 'erp_administrator'), async (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    name: z.string().min(1),
    contactName: z.string().optional(),
    email: z.string().email().optional(),
    phone: z.string().optional(),
    address: z.string().optional(),
    taxId: z.string().optional(),
    paymentTermsDays: z.number().int().positive().default(30),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Validation error', code: 'VALIDATION_ERROR' });
  }

  const result = await service.query(
    `INSERT INTO vendors (name, contact_name, email, phone, address, tax_id, payment_terms_days)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
    [parsed.data.name, parsed.data.contactName, parsed.data.email, parsed.data.phone, parsed.data.address, parsed.data.taxId, parsed.data.paymentTermsDays]
  );
  res.status(201).json(result.rows[0]);
});

// Update vendor
router.put('/:id', requireAuth, requireRole('procurement_officer', 'erp_administrator'), async (req, res) => {
  const schema = z.object({
    name: z.string().min(1).optional(),
    contactName: z.string().optional(),
    email: z.string().email().optional(),
    phone: z.string().optional(),
    address: z.string().optional(),
    taxId: z.string().optional(),
    paymentTermsDays: z.number().int().positive().optional(),
    isActive: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Validation error', code: 'VALIDATION_ERROR' });
  }

  const fields = Object.entries(parsed.data)
    .filter(([_, v]) => v !== undefined)
    .map(([k], i) => `${k.replace(/([A-Z])/g, '_$1').toLowerCase()} = $${i + 2}`);
  const values = Object.entries(parsed.data).filter(([_, v]) => v !== undefined).map(([_, v]) => v);

  if (fields.length === 0) {
    return res.status(400).json({ error: 'No fields to update', code: 'NO_FIELDS' });
  }

  const result = await service.query(
    `UPDATE vendors SET ${fields.join(', ')} WHERE id = $1 RETURNING *`,
    [req.params.id, ...values]
  );
  if (result.rows.length === 0) {
    return res.status(404).json({ error: 'Vendor not found', code: 'NOT_FOUND' });
  }
  res.json(result.rows[0]);
});

// Delete vendor
router.delete('/:id', requireAuth, requireRole('erp_administrator'), async (req, res) => {
  const result = await service.query('DELETE FROM vendors WHERE id = $1 RETURNING id', [req.params.id]);
  if (result.rows.length === 0) {
    return res.status(404).json({ error: 'Vendor not found', code: 'NOT_FOUND' });
  }
  res.status(204).send();
});

export default router;
