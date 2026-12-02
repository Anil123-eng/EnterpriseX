import { Router } from 'express';
import { pool } from '../lib/db';
import { BaseService } from '../services/base.service';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware';
import { idempotencyMiddleware, checkIdempotency, storeIdempotencyResponse, IdempotencyRequest } from '../middleware/idempotency';
import { z } from 'zod';

const router = Router();
const service = new BaseService(pool);

const JournalEntryLineSchema = z.object({
  lineNumber: z.number().int().positive(),
  accountId: z.string().uuid(),
  debitAmount: z.number().nonnegative().default(0),
  creditAmount: z.number().nonnegative().default(0),
  description: z.string().optional(),
});

const CreateJournalEntrySchema = z.object({
  referenceType: z.string().optional(),
  referenceId: z.string().uuid().optional(),
  periodId: z.string().uuid(),
  description: z.string().min(1, 'Description is required'),
  entryDate: z.string().date(),
  lines: z.array(JournalEntryLineSchema).min(1, 'At least one line is required'),
});

type CreateJournalEntryInput = z.infer<typeof CreateJournalEntrySchema>;

// POST /journal-entries - Create a journal entry (draft) with idempotency and transaction
router.post(
  '/',
  requireAuth,
  requireRole('finance_officer', 'erp_administrator'),
  idempotencyMiddleware,
  async (req: IdempotencyRequest, res) => {
    const parsed = CreateJournalEntrySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Validation error', code: 'VALIDATION_ERROR', details: parsed.error.flatten() });
    }

    const input = parsed.data;
    const userId = req.user!.id;
    const idempotencyKey = req.idempotencyKey;

    // Idempotency check
    if (idempotencyKey) {
      const cached = await checkIdempotency(idempotencyKey, userId, 'POST', '/journal-entries', input);
      if (cached) {
        return res.status(cached.status).json(cached.body);
      }
    }

    // Validate debits equal credits within transaction
    try {
      const result = await service.transaction(async (client) => {
        // Verify period is open
        const period = await client.query(
          'SELECT status FROM financial_periods WHERE id = $1 FOR UPDATE',
          [input.periodId]
        );
        if (period.rows.length === 0) {
          const err: any = new Error('Financial period not found');
          err.status = 404;
          err.code = 'PERIOD_NOT_FOUND';
          throw err;
        }
        if (period.rows[0].status !== 'open') {
          const err: any = new Error('Financial period is not open for posting');
          err.status = 400;
          err.code = 'PERIOD_NOT_OPEN';
          throw err;
        }

        // Validate debits = credits
        const totalDebit = input.lines.reduce((sum, l) => sum + l.debitAmount, 0);
        const totalCredit = input.lines.reduce((sum, l) => sum + l.creditAmount, 0);
        if (Math.abs(totalDebit - totalCredit) > 0.001) {
          const err: any = new Error('Debits must equal credits');
          err.status = 400;
          err.code = 'UNBALANCED_ENTRY';
          throw err;
        }

        // Validate each line has either debit or credit (not both, not neither)
        for (const line of input.lines) {
          const hasDebit = line.debitAmount > 0;
          const hasCredit = line.creditAmount > 0;
          if (hasDebit && hasCredit) {
            const err: any = new Error(`Line ${line.lineNumber}: cannot have both debit and credit`);
            err.status = 400;
            err.code = 'INVALID_LINE';
            throw err;
          }
          if (!hasDebit && !hasCredit) {
            const err: any = new Error(`Line ${line.lineNumber}: must have either debit or credit`);
            err.status = 400;
            err.code = 'INVALID_LINE';
            throw err;
          }
        }

        const entryNumber = 'JE-' + Date.now().toString(36).toUpperCase();

        const entryInsert = await client.query(
          `INSERT INTO journal_entries (entry_number, reference_type, reference_id, period_id, description, entry_date, status, total_debit, total_credit, created_by)
           VALUES ($1, $2, $3, $4, $5, $6, 'draft', $7, $8, $9) RETURNING *`,
          [entryNumber, input.referenceType || null, input.referenceId || null, input.periodId, input.description, input.entryDate, totalDebit, totalCredit, userId]
        );
        const entry = entryInsert.rows[0];

        for (const line of input.lines) {
          await client.query(
            `INSERT INTO journal_entry_lines (journal_entry_id, line_number, account_id, debit_amount, credit_amount, description)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [entry.id, line.lineNumber, line.accountId, line.debitAmount, line.creditAmount, line.description || null]
          );
        }

        return entry;
      });

      const responseBody = { success: true, data: result };
      if (idempotencyKey) {
        await storeIdempotencyResponse(idempotencyKey, userId, 'POST', '/journal-entries', input, 201, responseBody);
      }
      return res.status(201).json(responseBody);
    } catch (err: any) {
      if (err.code === 'UNBALANCED_ENTRY' || err.code === 'PERIOD_NOT_OPEN' || err.code === 'PERIOD_NOT_FOUND' || err.code === 'INVALID_LINE') {
        return res.status(err.status || 400).json({ error: err.message, code: err.code });
      }
      return res.status(500).json({ error: err.message || 'Internal Server Error', code: 'INTERNAL_ERROR' });
    }
  }
);

// GET /journal-entries - List journal entries
router.get(
  '/',
  requireAuth,
  async (req: AuthenticatedRequest, res) => {
    const { page, limit } = z.object({ page: z.coerce.number().default(1), limit: z.coerce.number().default(20) }).parse(req.query);
    const result = await service.paginate<any>('journal_entries', '', [], { page, limit }, 'entry_date DESC, created_at DESC');
    res.json({ data: result.data, meta: { total: result.total, page: result.page, limit: result.limit, totalPages: result.totalPages } });
  }
);

// GET /journal-entries/:id - Get journal entry with lines
router.get(
  '/:id',
  requireAuth,
  async (req, res) => {
    const entryResult = await service.query('SELECT * FROM journal_entries WHERE id = $1', [req.params.id]);
    if (entryResult.rows.length === 0) {
      return res.status(404).json({ error: 'Journal entry not found', code: 'NOT_FOUND' });
    }
    const linesResult = await service.query('SELECT * FROM journal_entry_lines WHERE journal_entry_id = $1 ORDER BY line_number', [req.params.id]);
    res.json({ ...entryResult.rows[0], lines: linesResult.rows });
  }
);

// POST /journal-entries/:id/post - Post a draft entry (optimistic concurrency with version check)
router.post(
  '/:id/post',
  requireAuth,
  requireRole('finance_officer', 'erp_administrator'),
  async (req: AuthenticatedRequest, res) => {
    const { expectedVersion } = z.object({ expectedVersion: z.number().int().positive() }).parse(req.body);

    try {
      const result = await service.transaction(async (client) => {
        // Lock the row for update (pessimistic concurrency control)
        const entry = await client.query(
          'SELECT * FROM journal_entries WHERE id = $1 FOR UPDATE',
          [req.params.id]
        );
        if (entry.rows.length === 0) {
          const err: any = new Error('Journal entry not found');
          err.status = 404;
          err.code = 'NOT_FOUND';
          throw err;
        }

        const current = entry.rows[0];
        if (current.status !== 'draft') {
          const err: any = new Error('Only draft entries can be posted');
          err.status = 400;
          err.code = 'INVALID_STATUS';
          throw err;
        }

        // Optimistic concurrency: version must match
        if (current.version !== expectedVersion) {
          const err: any = new Error('Entry was modified by another user. Please reload and retry.');
          err.status = 409;
          err.code = 'CONFLICT';
          throw err;
        }

        // Verify period is still open
        const period = await client.query(
          'SELECT status FROM financial_periods WHERE id = $1 FOR UPDATE',
          [current.period_id]
        );
        if (period.rows.length === 0 || period.rows[0].status !== 'open') {
          const err: any = new Error('Financial period is not open');
          err.status = 400;
          err.code = 'PERIOD_NOT_OPEN';
          throw err;
        }

        // Post the entry with version increment
        const updated = await client.query(
          `UPDATE journal_entries
           SET status = 'posted', posted_by = $1, posted_at = NOW(), version = version + 1
           WHERE id = $2 AND version = $3
           RETURNING *`,
          [req.user!.id, req.params.id, expectedVersion]
        );

        return updated.rows[0];
      });

      res.json({ success: true, data: result, message: 'Journal entry posted successfully' });
    } catch (err: any) {
      if (err.code === 'CONFLICT' || err.code === 'INVALID_STATUS' || err.code === 'PERIOD_NOT_OPEN' || err.code === 'NOT_FOUND') {
        return res.status(err.status || 400).json({ error: err.message, code: err.code });
      }
      return res.status(500).json({ error: err.message || 'Internal Server Error', code: 'INTERNAL_ERROR' });
    }
  }
);

// POST /journal-entries/:id/reverse - Reverse a posted entry
router.post(
  '/:id/reverse',
  requireAuth,
  requireRole('finance_officer', 'erp_administrator'),
  async (req: AuthenticatedRequest, res) => {
    const { expectedVersion, reversalReason } = z.object({
      expectedVersion: z.number().int().positive(),
      reversalReason: z.string().min(1, 'Reversal reason is required'),
    }).parse(req.body);

    try {
      const result = await service.transaction(async (client) => {
        const entry = await client.query(
          'SELECT * FROM journal_entries WHERE id = $1 FOR UPDATE',
          [req.params.id]
        );
        if (entry.rows.length === 0) {
          const err: any = new Error('Journal entry not found');
          err.status = 404;
          err.code = 'NOT_FOUND';
          throw err;
        }

        const current = entry.rows[0];
        if (current.status !== 'posted') {
          const err: any = new Error('Only posted entries can be reversed');
          err.status = 400;
          err.code = 'INVALID_STATUS';
          throw err;
        }

        if (current.version !== expectedVersion) {
          const err: any = new Error('Entry was modified by another user. Please reload and retry.');
          err.status = 409;
          err.code = 'CONFLICT';
          throw err;
        }

        // Reverse the entry: mark original as reversed, create reversing entry
        await client.query(
          `UPDATE journal_entries SET status = 'reversed', version = version + 1 WHERE id = $1`,
          [req.params.id]
        );

        // Create reversing entry (swap debits/credits)
        const lines = await client.query(
          'SELECT * FROM journal_entry_lines WHERE journal_entry_id = $1 ORDER BY line_number',
          [req.params.id]
        );

        const reversalNumber = 'JE-REV-' + Date.now().toString(36).toUpperCase();
        const reversalInsert = await client.query(
          `INSERT INTO journal_entries (entry_number, reference_type, reference_id, period_id, description, entry_date, status, total_debit, total_credit, created_by)
           VALUES ($1, 'reversal', $2, $3, $4, CURRENT_DATE, 'posted', $5, $6, $7) RETURNING *`,
          [reversalNumber, req.params.id, current.period_id, `Reversal of ${current.entry_number}: ${reversalReason}`, current.total_credit, current.total_debit, req.user!.id]
        );
        const reversal = reversalInsert.rows[0];

        for (const line of lines.rows) {
          await client.query(
            `INSERT INTO journal_entry_lines (journal_entry_id, line_number, account_id, debit_amount, credit_amount, description)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [reversal.id, line.line_number, line.account_id, line.credit_amount, line.debit_amount, `Reversal: ${line.description || ''}`]
          );
        }

        return reversal;
      });

      res.json({ success: true, data: result, message: 'Journal entry reversed successfully' });
    } catch (err: any) {
      if (err.code === 'CONFLICT' || err.code === 'INVALID_STATUS' || err.code === 'NOT_FOUND') {
        return res.status(err.status || 400).json({ error: err.message, code: err.code });
      }
      return res.status(500).json({ error: err.message || 'Internal Server Error', code: 'INTERNAL_ERROR' });
    }
  }
);

export default router;
