import { Router } from 'express';
import { pool } from '../lib/db';
import { BaseService } from '../services/base.service';
import { WorkflowEngine } from '../services/workflow.engine';
import { procureToPaySteps } from '../services/procure-to-pay.steps';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware';
import { z } from 'zod';

const router = Router();
const service = new BaseService(pool);

// Initialize workflow engine and register steps
const workflowEngine = new WorkflowEngine(pool);
workflowEngine.registerSteps('procure-to-pay', procureToPaySteps);

// POST /workflows/execute - Execute a cross-module workflow
router.post(
  '/execute',
  requireAuth,
  requireRole('procurement_officer', 'erp_administrator'),
  async (req: AuthenticatedRequest, res) => {
    const schema = z.object({
      workflowType: z.string().default('procure-to-pay'),
      referenceType: z.string().default('purchase_order'),
      referenceId: z.string().uuid('Valid reference ID required'),
      idempotencyKey: z.string().optional(),
      context: z.object({
        poId: z.string().uuid('Valid PO ID required'),
        userId: z.string().uuid(),
        receiptLines: z.array(z.object({
          poLineId: z.string().uuid(),
          quantity: z.number().int().positive(),
          unitPrice: z.number().nonnegative(),
        })).optional(),
        invoiceData: z.object({
          amount: z.number().nonnegative(),
        }).optional(),
      }),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Validation error', code: 'VALIDATION_ERROR', details: parsed.error.flatten() });
    }

    try {
      const result = await workflowEngine.executeWorkflow(
        parsed.data.workflowType,
        parsed.data.referenceType,
        parsed.data.referenceId,
        {
          ...parsed.data.context,
          userId: req.user!.id,
        },
        req.user!.id,
        parsed.data.idempotencyKey
      );

      const statusCode = result.status === 'failed' || result.status === 'partially_compensated' ? 400 : 200;
      res.status(statusCode).json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Workflow execution failed', code: 'INTERNAL_ERROR' });
    }
  }
);

// GET /workflows/:instanceId - Get workflow instance details
router.get('/:instanceId', requireAuth, async (req, res) => {
  try {
    const instance = await workflowEngine.getWorkflowInstance(req.params.instanceId);
    if (!instance) {
      return res.status(404).json({ error: 'Workflow instance not found', code: 'NOT_FOUND' });
    }
    res.json(instance);
  } catch (err: any) {
    res.status(500).json({ error: err.message, code: 'INTERNAL_ERROR' });
  }
});

// GET /workflows - List workflow instances
router.get('/', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { page, limit, workflowType, status } = z.object({
    page: z.coerce.number().default(1),
    limit: z.coerce.number().default(20),
    workflowType: z.string().optional(),
    status: z.string().optional(),
  }).parse(req.query);

  try {
    const result = await workflowEngine.listWorkflows({ page, limit, workflowType, status });
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message, code: 'INTERNAL_ERROR' });
  }
});

// POST /workflows/:instanceId/compensate - Manually trigger compensation
router.post(
  '/:instanceId/compensate',
  requireAuth,
  requireRole('erp_administrator'),
  async (req: AuthenticatedRequest, res) => {
    const { reason } = z.object({ reason: z.string().optional() }).parse(req.body);

    try {
      const instance = await workflowEngine.getWorkflowInstance(req.params.instanceId);
      if (!instance) {
        return res.status(404).json({ error: 'Workflow instance not found', code: 'NOT_FOUND' });
      }

      if (instance.status === 'completed') {
        return res.status(400).json({ error: 'Cannot compensate a completed workflow', code: 'INVALID_STATUS' });
      }

      // Record manual compensation request
      await service.query(
        `INSERT INTO compensation_records
          (workflow_instance_id, compensation_type, status, input_data)
         VALUES ($1, 'manual_compensation', 'pending', $2)`,
        [req.params.instanceId, JSON.stringify({ reason, requestedBy: req.user!.id })]
      );

      res.json({
        message: 'Compensation requested',
        instanceId: req.params.instanceId,
        currentStatus: instance.status,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message, code: 'INTERNAL_ERROR' });
    }
  }
);

export default router;
