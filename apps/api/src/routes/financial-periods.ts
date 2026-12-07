import { Router } from 'express';
import { pool } from '../lib/db';
import { BaseService } from '../services/base.service';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware';
import { z } from 'zod';

const router = Router();
const service = new BaseService(pool);

// GET /financial-periods - List periods
router.get(
  '/',
  requireAuth,
  async (req: AuthenticatedRequest, res) => {
    const { page, limit } = z.object({ page: z.coerce.number().default(1), limit: z.coerce.number().default(20) }).parse(req.query);
    const result = await service.paginate<any>('financial_periods', '', [], { page, limit }, 'start_date ASC');
    res.json({ data: result.data, meta: { total: result.total, page: result.page, limit: result.limit, totalPages: result.totalPages } });
  }
);

// GET /financial-periods/:id - Get single period
router.get(
  '/:id',
  requireAuth,
  async (req, res) => {
    const result = await service.query('SELECT * FROM financial_periods WHERE id = $1', [req.params.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Financial period not found', code: 'NOT_FOUND' });
    }
    res.json(result.rows[0]);
  }
);

// POST /financial-periods - Create a period
router.post(
  '/',
  requireAuth,
  requireRole('finance_officer', 'erp_administrator'),
  async (req: AuthenticatedRequest, res) => {
    const schema = z.object({
      periodName: z.string().min(1, 'Period name is required'),
      startDate: z.string().date(),
      endDate: z.string().date(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Validation error', code: 'VALIDATION_ERROR', details: parsed.error.flatten() });
    }

    if (new Date(parsed.data.startDate) > new Date(parsed.data.endDate)) {
      return res.status(400).json({ error: 'Start date must be before end date', code: 'INVALID_DATE_RANGE' });
    }

    try {
      const result = await service.query(
        `INSERT INTO financial_periods (period_name, start_date, end_date, status, created_by)
         VALUES ($1, $2, $3, 'open', $4) RETURNING *`,
        [parsed.data.periodName, parsed.data.startDate, parsed.data.endDate, req.user!.id]
      );
      res.status(201).json({ data: result.rows[0] });
    } catch (err: any) {
      if (err.code === '23505') {
        return res.status(409).json({ error: 'Period name already exists', code: 'DUPLICATE_PERIOD' });
      }
      res.status(500).json({ error: err.message, code: 'INTERNAL_ERROR' });
    }
  }
);

// POST /financial-periods/:id/close - Close a period (prevents further posting)
router.post(
  '/:id/close',
  requireAuth,
  requireRole('finance_officer', 'erp_administrator'),
  async (req: AuthenticatedRequest, res) => {
    const { expectedVersion } = z.object({ expectedVersion: z.number().int().positive() }).parse(req.body);

    try {
      const result = await service.transaction(async (client) => {
        const period = await client.query(
          'SELECT * FROM financial_periods WHERE id = $1 FOR UPDATE',
          [req.params.id]
        );
        if (period.rows.length === 0) {
          const err: any = new Error('Financial period not found');
          err.status = 404;
          err.code = 'NOT_FOUND';
          throw err;
        }

        const current = period.rows[0];

        if (current.version !== expectedVersion) {
          const err: any = new Error('Period was modified by another user. Please reload and retry.');
          err.status = 409;
          err.code = 'CONFLICT';
          throw err;
        }

        if (current.status !== 'open') {
          const err: any = new Error('Period is already closed or locked');
          err.status = 400;
          err.code = 'INVALID_STATUS';
          throw err;
        }

        const updated = await client.query(
          `UPDATE financial_periods
           SET status = 'closed', closed_at = NOW(), version = version + 1
           WHERE id = $1 AND version = $2
           RETURNING *`,
          [req.params.id, expectedVersion]
        );

        return updated.rows[0];
      });

      res.json({ success: true, data: result, message: 'Period closed successfully' });
    } catch (err: any) {
      if (err.code === 'CONFLICT' || err.code === 'INVALID_STATUS' || err.code === 'NOT_FOUND') {
        return res.status(err.status || 400).json({ error: err.message, code: err.code });
      }
      return res.status(500).json({ error: err.message || 'Internal Server Error', code: 'INTERNAL_ERROR' });
    }
  }
);

export default router;
