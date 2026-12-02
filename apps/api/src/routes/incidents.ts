/**
 * Assessment 15 – Incident Detection Routes
 *
 * Endpoints for detecting ERP data integrity incidents:
 *   GET /api/v1/incidents/scan          - Full scan across all detection types
 *   GET /api/v1/incidents/ledger        - Ledger imbalance detection
 *   GET /api/v1/incidents/duplicates    - Duplicate invoice detection
 *   GET /api/v1/incidents/stock         - Stock valuation detection
 *   GET /api/v1/incidents/workflows     - Partial workflow detection
 *   GET /api/v1/incidents/consistency   - Inconsistent module data detection
 *   GET /api/v1/incidents/:id           - Get specific incident details
 */

import { Router, Request, Response } from 'express';
import { incidentDetectionService, IncidentDetectionService } from '../services/incident-detection';
import { requireAuth, requireRole } from '../middleware';

const router = Router();

// Apply auth to all incident routes
router.use(requireAuth);

// ------------------------------------------------------------------
// Full scan
// ------------------------------------------------------------------

router.get('/scan', async (_req: Request, res: Response) => {
  try {
    const result = await incidentDetectionService.fullScan();
    res.json({
      status: 'ok',
      totalScanned: result.totalScanned,
      scanDurationMs: result.scanDurationMs,
      incidentCount: result.incidents.length,
      incidents: result.incidents,
    });
  } catch (err: any) {
    res.status(500).json({
      error: 'Incident scan failed',
      code: 'SCAN_ERROR',
      requestId: (_req as any).requestId,
    });
  }
});

// ------------------------------------------------------------------
// Ledger imbalance detection
// ------------------------------------------------------------------

router.get('/ledger', async (_req: Request, res: Response) => {
  try {
    const incidents = await incidentDetectionService.detectLedgerImbalances();
    res.json({
      status: 'ok',
      incidentType: 'ledger_imbalance',
      incidentCount: incidents.length,
      incidents,
    });
  } catch (err: any) {
    res.status(500).json({
      error: 'Ledger imbalance detection failed',
      code: 'DETECTION_ERROR',
      requestId: (_req as any).requestId,
    });
  }
});

// ------------------------------------------------------------------
// Duplicate invoice detection
// ------------------------------------------------------------------

router.get('/duplicates', async (_req: Request, res: Response) => {
  try {
    const incidents = await incidentDetectionService.detectDuplicateInvoices();
    res.json({
      status: 'ok',
      incidentType: 'duplicate_invoice',
      incidentCount: incidents.length,
      incidents,
    });
  } catch (err: any) {
    res.status(500).json({
      error: 'Duplicate invoice detection failed',
      code: 'DETECTION_ERROR',
      requestId: (_req as any).requestId,
    });
  }
});

// ------------------------------------------------------------------
// Stock valuation detection
// ------------------------------------------------------------------

router.get('/stock', async (_req: Request, res: Response) => {
  try {
    const incidents = await incidentDetectionService.detectStockValuationIssues();
    res.json({
      status: 'ok',
      incidentType: 'stock_valuation',
      incidentCount: incidents.length,
      incidents,
    });
  } catch (err: any) {
    res.status(500).json({
      error: 'Stock valuation detection failed',
      code: 'DETECTION_ERROR',
      requestId: (_req as any).requestId,
    });
  }
});

// ------------------------------------------------------------------
// Partial workflow detection
// ------------------------------------------------------------------

router.get('/workflows', async (_req: Request, res: Response) => {
  try {
    const incidents = await incidentDetectionService.detectPartialWorkflows();
    res.json({
      status: 'ok',
      incidentType: 'partial_workflow',
      incidentCount: incidents.length,
      incidents,
    });
  } catch (err: any) {
    res.status(500).json({
      error: 'Partial workflow detection failed',
      code: 'DETECTION_ERROR',
      requestId: (_req as any).requestId,
    });
  }
});

// ------------------------------------------------------------------
// Inconsistent module data detection
// ------------------------------------------------------------------

router.get('/consistency', async (_req: Request, res: Response) => {
  try {
    const incidents = await incidentDetectionService.detectInconsistentData();
    res.json({
      status: 'ok',
      incidentType: 'inconsistent_data',
      incidentCount: incidents.length,
      incidents,
    });
  } catch (err: any) {
    res.status(500).json({
      error: 'Inconsistent data detection failed',
      code: 'DETECTION_ERROR',
      requestId: (_req as any).requestId,
    });
  }
});

export default router;
