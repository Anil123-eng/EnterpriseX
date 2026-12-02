/**
 * Integrations Routes - External system integrations
 *
 * Endpoints for email, document storage, vendor API mock,
 * and accounting export/import.
 * All routes require authentication.
 */

import { Router } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest } from '../middleware';
import { EmailService, createEmailServiceFromEnv } from '../services/integrations/email.service';
import { DocumentStorageService, createDocumentStorageFromEnv } from '../services/integrations/document.storage';
import { VendorApiMock } from '../services/integrations/vendor.api.mock';
import { AccountingExportImportService, createAccountingService } from '../services/integrations/accounting.export-import';

const router = Router();

// Initialize services (singleton instances for request handling)
const emailService = createEmailServiceFromEnv();
const documentStorage = createDocumentStorageFromEnv();
const vendorApi = new VendorApiMock();
const accountingService = createAccountingService();

// Validation schemas
const SendEmailSchema = z.object({
  to: z.string().email('Valid email required'),
  subject: z.string().min(1, 'Subject required'),
  text: z.string().optional(),
  html: z.string().optional(),
});

const SendInvoiceSchema = z.object({
  to: z.string().email('Valid email required'),
  invoiceNumber: z.string().min(1),
  amount: z.number().nonnegative(),
});

const SendApprovalRequestSchema = z.object({
  to: z.string().email('Valid email required'),
  requestId: z.string().min(1),
  approverName: z.string().min(1),
});

const GetCatalogSchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
  idempotencyKey: z.string().optional(),
});

const GetInventorySchema = z.object({
  sku: z.string().min(1),
  idempotencyKey: z.string().optional(),
});

const SyncVendorSchema = z.object({
  idempotencyKey: z.string().optional(),
});

const ExportAccountingSchema = z.object({
  format: z.enum(['quickbooks', 'xero']),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  accountCode: z.string().optional(),
});

const ImportAccountingSchema = z.object({
  transactions: z.array(
    z.object({
      date: z.string(),
      description: z.string().min(1),
      amount: z.number(),
      accountCode: z.string().regex(/^\d{4}-\d{3}$/),
      currency: z.string().optional().default('USD'),
      referenceId: z.string().optional(),
    })
  ),
});

const UploadDocumentSchema = z.object({
  filename: z.string().min(1),
  content: z.string().min(1, 'File content required (base64)'),
  purpose: z.string().min(1),
  referenceId: z.string().uuid('Valid reference ID required'),
});

// ============================================================================
// Email Endpoints
// ============================================================================

/**
 * POST /api/v1/integrations/email/send
 * Send an email with optional text/html body.
 */
router.post(
  '/email/send',
  async (req: AuthenticatedRequest, res) => {
    if (!emailService) {
      return res.status(503).json({
        error: 'Email service not configured',
        code: 'EMAIL_SERVICE_UNAVAILABLE',
      });
    }

    const parsed = SendEmailSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation error',
        code: 'VALIDATION_ERROR',
        details: parsed.error.flatten(),
      });
    }

    const result = await emailService.send(parsed.data);

    if (!result.success) {
      return res.status(500).json({
        error: result.error || 'Failed to send email',
        code: 'EMAIL_SEND_FAILED',
      });
    }

    res.json({
      success: true,
      messageId: result.messageId,
    });
  }
);

/**
 * POST /api/v1/integrations/email/invoice
 * Send an invoice email.
 */
router.post(
  '/email/invoice',
  async (req: AuthenticatedRequest, res) => {
    if (!emailService) {
      return res.status(503).json({
        error: 'Email service not configured',
        code: 'EMAIL_SERVICE_UNAVAILABLE',
      });
    }

    const parsed = SendInvoiceSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation error',
        code: 'VALIDATION_ERROR',
        details: parsed.error.flatten(),
      });
    }

    const result = await emailService.sendInvoice(
      parsed.data.to,
      parsed.data.invoiceNumber,
      parsed.data.amount,
      { userId: req.user?.id }
    );

    if (!result.success) {
      return res.status(500).json({
        error: result.error || 'Failed to send invoice email',
        code: 'EMAIL_SEND_FAILED',
      });
    }

    res.json({ success: true, messageId: result.messageId });
  }
);

/**
 * POST /api/v1/integrations/email/approval-request
 * Send an approval request email.
 */
router.post(
  '/email/approval-request',
  async (req: AuthenticatedRequest, res) => {
    if (!emailService) {
      return res.status(503).json({
        error: 'Email service not configured',
        code: 'EMAIL_SERVICE_UNAVAILABLE',
      });
    }

    const parsed = SendApprovalRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation error',
        code: 'VALIDATION_ERROR',
        details: parsed.error.flatten(),
      });
    }

    const result = await emailService.sendApprovalRequest(
      parsed.data.to,
      parsed.data.requestId,
      parsed.data.approverName,
      { userId: req.user?.id }
    );

    if (!result.success) {
      return res.status(500).json({
        error: result.error || 'Failed to send approval request',
        code: 'EMAIL_SEND_FAILED',
      });
    }

    res.json({ success: true, messageId: result.messageId });
  }
);

/**
 * POST /api/v1/integrations/email/verify
 * Verify SMTP connection.
 */
router.post('/email/verify', async (_req: AuthenticatedRequest, res) => {
  if (!emailService) {
    return res.status(503).json({
      error: 'Email service not configured',
      code: 'EMAIL_SERVICE_UNAVAILABLE',
    });
  }

  const result = await emailService.verifyConnection();

  if (!result.success) {
    return res.status(500).json({
      error: result.error || 'SMTP verification failed',
      code: 'EMAIL_VERIFY_FAILED',
    });
  }

  res.json({ success: true });
});

// ============================================================================
// Document Endpoints
// ============================================================================

/**
 * POST /api/v1/integrations/documents/upload
 * Upload a document file (base64-encoded in JSON body).
 */
router.post(
  '/documents/upload',
  async (req: AuthenticatedRequest, res) => {
    const parsed = UploadDocumentSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation error',
        code: 'VALIDATION_ERROR',
        details: parsed.error.flatten(),
      });
    }

    const { filename, content, purpose, referenceId } = parsed.data;

    // Decode base64 content
    let fileBuffer: Buffer;
    try {
      fileBuffer = Buffer.from(content, 'base64');
    } catch {
      return res.status(400).json({
        error: 'Invalid base64 content',
        code: 'INVALID_BASE64',
      });
    }

    // Check file size (10 MB limit)
    if (fileBuffer.length > 10 * 1024 * 1024) {
      return res.status(400).json({
        error: 'File too large',
        code: 'FILE_TOO_LARGE',
      });
    }

    const result = await documentStorage.upload(
      fileBuffer,
      filename,
      purpose,
      referenceId,
      req.user?.id || 'system'
    );

    if (!result.success) {
      const status = result.error === 'File too large' ? 400 : 500;
      return res.status(status).json({
        error: result.error,
        code: result.error === 'File too large' ? 'FILE_TOO_LARGE' : 'UPLOAD_FAILED',
        ...(result.error === 'Invalid file type' && { code: 'INVALID_FILE_TYPE' }),
      });
    }

    res.status(201).json({
      success: true,
      file: {
        filename: result.file!.filename,
        originalName: result.file!.originalName,
        size: result.file!.size,
        mimeType: result.file!.mimeType,
        purpose: result.file!.purpose,
        referenceId: result.file!.referenceId,
        uploadedAt: result.file!.uploadedAt,
      },
    });
  }
);

/**
 * GET /api/v1/integrations/documents/:filename
 * Download a document by filename.
 */
router.get('/documents/:filename', async (req: AuthenticatedRequest, res) => {
  const result = await documentStorage.download(req.params.filename);

  if (!result.success) {
    const status = result.error === 'File not found' ? 404 : 400;
    return res.status(status).json({
      error: result.error,
      code: result.error === 'File not found' ? 'NOT_FOUND' : 'INVALID_PATH',
    });
  }

  res.download(result.filePath!, result.fileName!, (err) => {
    if (err) {
      res.status(500).json({ error: 'Download failed', code: 'DOWNLOAD_FAILED' });
    }
  });
  res.set('Content-Type', result.mimeType || 'application/octet-stream');
});

/**
 * DELETE /api/v1/integrations/documents/:filename
 * Delete a document by filename.
 */
router.delete('/documents/:filename', async (req: AuthenticatedRequest, res) => {
  const result = await documentStorage.delete(req.params.filename);

  if (!result.success) {
    const status = result.error === 'File not found' ? 404 : 500;
    return res.status(status).json({
      error: result.error,
      code: result.error === 'File not found' ? 'NOT_FOUND' : 'DELETE_FAILED',
    });
  }

  res.json({ success: true });
});

/**
 * GET /api/v1/integrations/documents
 * List all stored documents.
 */
router.get('/documents', async (_req: AuthenticatedRequest, res) => {
  const files = await documentStorage.list();
  res.json({
    success: true,
    files: files.map((f) => ({
      filename: f.filename,
      originalName: f.originalName,
      size: f.size,
      mimeType: f.mimeType,
      purpose: f.purpose,
      referenceId: f.referenceId,
      uploadedBy: f.uploadedBy,
      uploadedAt: f.uploadedAt,
    })),
    total: files.length,
  });
});

// ============================================================================
// Vendor API Mock Endpoints
// ============================================================================

/**
 * GET /api/v1/integrations/vendor/catalog
 * Fetch product catalog with pagination.
 */
router.get(
  '/vendor/catalog',
  async (req: AuthenticatedRequest, res) => {
    const parsed = GetCatalogSchema.safeParse(req.query);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation error',
        code: 'VALIDATION_ERROR',
        details: parsed.error.flatten(),
      });
    }

    const result = await vendorApi.getCatalog({
      page: parsed.data.page,
      limit: parsed.data.limit,
      idempotencyKey: parsed.data.idempotencyKey,
    });

    if (!result.success) {
      return res.status(500).json({
        error: result.error || 'Failed to fetch catalog',
        code: 'VENDOR_API_ERROR',
      });
    }

    res.json({ success: true, data: result.data });
  }
);

/**
 * GET /api/v1/integrations/vendor/status/:sku
 * Get inventory status for a SKU.
 */
router.get(
  '/vendor/status/:sku',
  async (req: AuthenticatedRequest, res) => {
    const parsed = GetInventorySchema.safeParse({ sku: req.params.sku, ...req.query });
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation error',
        code: 'VALIDATION_ERROR',
        details: parsed.error.flatten(),
      });
    }

    const result = await vendorApi.getInventoryStatus({
      sku: parsed.data.sku,
      idempotencyKey: parsed.data.idempotencyKey,
    });

    if (!result.success) {
      const status = result.error?.includes('not found') ? 404 : 500;
      return res.status(status).json({
        error: result.error || 'Failed to fetch inventory status',
        code: result.error?.includes('not found') ? 'SKU_NOT_FOUND' : 'VENDOR_API_ERROR',
      });
    }

    res.json({ success: true, data: result.data });
  }
);

/**
 * POST /api/v1/integrations/vendor/sync
 * Sync vendor data (idempotent).
 */
router.post(
  '/vendor/sync',
  async (req: AuthenticatedRequest, res) => {
    const parsed = SyncVendorSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation error',
        code: 'VALIDATION_ERROR',
        details: parsed.error.flatten(),
      });
    }

    const result = await vendorApi.sync({
      idempotencyKey: parsed.data.idempotencyKey,
    });

    if (!result.success) {
      return res.status(500).json({
        error: 'Vendor sync failed',
        code: 'VENDOR_SYNC_FAILED',
        errors: result.errors,
      });
    }

    res.json({ success: true, data: result });
  }
);

/**
 * GET /api/v1/integrations/vendor/circuit-breaker
 * Get circuit breaker status for monitoring.
 */
router.get('/vendor/circuit-breaker', (_req: AuthenticatedRequest, res) => {
  res.json({ success: true, data: vendorApi.getCircuitBreakerStatus() });
});

// ============================================================================
// Accounting Export/Import Endpoints
// ============================================================================

/**
 * POST /api/v1/integrations/accounting/export
 * Export accounting data to CSV (QuickBooks or Xero format).
 */
router.post(
  '/accounting/export',
  async (req: AuthenticatedRequest, res) => {
    const parsed = ExportAccountingSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation error',
        code: 'VALIDATION_ERROR',
        details: parsed.error.flatten(),
      });
    }

    const result = accountingService.export(parsed.data);

    if (!result.success) {
      return res.status(400).json({
        error: result.error,
        code: 'EXPORT_FAILED',
      });
    }

    res.set('Content-Type', 'text/csv');
    res.set(
      'Content-Disposition',
      `attachment; filename="accounting-${parsed.data.format}-${new Date().toISOString().slice(0, 10)}.csv"`
    );
    res.send(result.csv);
  }
);

/**
 * POST /api/v1/integrations/accounting/import
 * Import accounting transactions from JSON.
 */
router.post(
  '/accounting/import',
  async (req: AuthenticatedRequest, res) => {
    const parsed = ImportAccountingSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation error',
        code: 'VALIDATION_ERROR',
        details: parsed.error.flatten(),
      });
    }

    const jsonData = JSON.stringify(parsed.data.transactions);
    const result = accountingService.import(jsonData);

    const status = result.imported > 0 ? 200 : 400;
    res.status(status).json({
      success: result.success,
      imported: result.imported,
      rejected: result.rejected,
      duplicates: result.duplicates,
      errors: result.errors,
    });
  }
);

/**
 * GET /api/v1/integrations/accounting/summary
 * Get accounting transaction summary.
 */
router.get('/accounting/summary', (_req: AuthenticatedRequest, res) => {
  const summary = accountingService.getSummary();
  res.json({ success: true, data: summary });
});

export default router;
