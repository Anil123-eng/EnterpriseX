/**
 * Workflow Engine Service
 *
 * Implements cross-module workflow orchestration using the SAGA pattern.
 * Each workflow consists of ordered steps with forward actions and
 * compensation actions. If any step fails, previously completed steps
 * are compensated in reverse order to maintain consistency.
 *
 * Supported workflow types:
 *   - procure-to-pay: PO approval -> goods receipt -> invoice matching ->
 *                      stock posting -> journal posting
 */

import { Pool, PoolClient, QueryResult } from 'pg';

export interface WorkflowContext {
  [key: string]: unknown;
}

export interface StepDefinition {
  name: string;
  order: number;
  execute: (client: PoolClient, context: WorkflowContext) => Promise<{ output?: WorkflowContext; compensation?: WorkflowContext }>;
  compensate: (client: PoolClient, context: WorkflowContext, compensationData: WorkflowContext) => Promise<void>;
}

export interface WorkflowStepResult {
  stepName: string;
  stepOrder: number;
  status: 'completed' | 'failed' | 'skipped';
  output?: WorkflowContext;
  compensation?: WorkflowContext;
  error?: string;
}

export interface WorkflowExecutionResult {
  instanceId: string;
  status: 'completed' | 'failed' | 'compensated' | 'partially_compensated';
  steps: WorkflowStepResult[];
  error?: string;
}

export class WorkflowEngine {
  constructor(protected pool: Pool) {}

  /**
   * Register step definitions for a workflow type.
   */
  protected stepDefinitions: Map<string, StepDefinition[]> = new Map();

  registerSteps(workflowType: string, steps: StepDefinition[]) {
    this.stepDefinitions.set(workflowType, steps.sort((a, b) => a.order - b.order));
  }

  getSteps(workflowType: string): StepDefinition[] {
    const steps = this.stepDefinitions.get(workflowType);
    if (!steps) {
      throw new Error(`No steps registered for workflow type: ${workflowType}`);
    }
    return steps;
  }

  /**
   * Execute a workflow with SAGA compensation.
   * All steps run in a single database transaction. If any step fails,
   * all previously completed steps are compensated in reverse order.
   */
  async executeWorkflow(
    workflowType: string,
    referenceType: string,
    referenceId: string,
    context: WorkflowContext,
    createdBy: string,
    idempotencyKey?: string
  ): Promise<WorkflowExecutionResult> {
    const steps = this.getSteps(workflowType);

    const client = await this.pool.connect();
    let instanceId: string;
    try {
      await client.query('BEGIN');

      // Check idempotency
      if (idempotencyKey) {
        const existing = await client.query(
          'SELECT id, status FROM workflow_instances WHERE idempotency_key = $1',
          [idempotencyKey]
        );
        if (existing.rows.length > 0) {
          await client.query('ROLLBACK');
          return {
            instanceId: existing.rows[0].id,
            status: existing.rows[0].status as any,
            steps: [],
          };
        }
      }

      // Create workflow instance
      const instanceResult = await client.query(
        `INSERT INTO workflow_instances
          (workflow_type, reference_type, reference_id, status, current_step, total_steps, context, idempotency_key, created_by)
         VALUES ($1, $2, $3, 'running', 0, $4, $5, $6, $7)
         RETURNING id`,
        [workflowType, referenceType, referenceId, steps.length, JSON.stringify(context), idempotencyKey || null, createdBy]
      );
      instanceId = instanceResult.rows[0].id;

      // Create step records
      for (const step of steps) {
        await client.query(
          `INSERT INTO workflow_steps
            (workflow_instance_id, step_name, step_order, status, input_data)
           VALUES ($1, $2, $3, 'pending', $4)`,
          [instanceId!, step.name, step.order, JSON.stringify(context)]
        );
      }

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      client.release();
      throw err;
    }

    // Execute steps outside the initial transaction (each step gets its own transaction)
    const stepResults: WorkflowStepResult[] = [];
    const completedSteps: { step: StepDefinition; compensation: WorkflowContext }[] = [];

    try {
      for (const step of steps) {
        // Mark step as running
        await this.updateStepStatus(client, instanceId!, step.order, 'running');

        let stepOutput: WorkflowContext = {};
        let compensationData: WorkflowContext = {};

        try {
          const stepClient = await this.pool.connect();
          try {
            await stepClient.query('BEGIN');
            const result = await step.execute(stepClient, context);
            stepOutput = result.output || {};
            compensationData = result.compensation || {};

            // Update context with step output for subsequent steps
            context = { ...context, ...stepOutput };

            await stepClient.query('COMMIT');
          } finally {
            stepClient.release();
          }

          // Mark step as completed
          await this.updateStepStatus(client, instanceId!, step.order, 'completed', stepOutput, compensationData);

          stepResults.push({
            stepName: step.name,
            stepOrder: step.order,
            status: 'completed',
            output: stepOutput,
            compensation: compensationData,
          });

          completedSteps.push({ step, compensation: compensationData });

          // Update current step
          await this.updateCurrentStep(client, instanceId!, step.order);
        } catch (stepErr: any) {
          // Mark step as failed
          const errorMsg = stepErr.message || 'Step execution failed';
          await this.updateStepStatus(client, instanceId!, step.order, 'failed', undefined, undefined, errorMsg);

          stepResults.push({
            stepName: step.name,
            stepOrder: step.order,
            status: 'failed',
            error: errorMsg,
          });

          // Compensate all previously completed steps in reverse order
          const compensationResults = await this.compensateSteps(client, instanceId!, completedSteps, context);

          // Mark workflow as compensated or partially compensated
          const allCompensated = compensationResults.every(c => c.status === 'completed');
          await this.markWorkflowCompleted(
            client,
            instanceId!,
            allCompensated ? 'compensated' : 'partially_compensated',
            `Workflow failed at step "${step.name}": ${errorMsg}`
          );

          return {
            instanceId: instanceId!,
            status: allCompensated ? 'compensated' : 'partially_compensated',
            steps: stepResults,
            error: errorMsg,
          };
        }
      }

      // All steps completed successfully
      await this.markWorkflowCompleted(client, instanceId!, 'completed');

      return {
        instanceId: instanceId!,
        status: 'completed',
        steps: stepResults,
      };
    } catch (err: any) {
      // Unexpected error - attempt compensation
      const compensationResults = await this.compensateSteps(client, instanceId!, completedSteps, context);
      const allCompensated = compensationResults.every(c => c.status === 'completed');
      await this.markWorkflowCompleted(
        client,
        instanceId!,
        allCompensated ? 'compensated' : 'partially_compensated',
        err.message || 'Unexpected workflow error'
      );

      try {
        await client.query('COMMIT');
      } catch {
        /* ignore commit error after failure */
      }

      return {
        instanceId: instanceId!,
        status: allCompensated ? 'compensated' : 'partially_compensated',
        steps: stepResults,
        error: err.message || 'Unexpected workflow error',
      };
    } finally {
      client.release();
    }
  }

  /**
   * Compensate all completed steps in reverse order (SAGA pattern).
   */
  private async compensateSteps(
    client: PoolClient,
    instanceId: string | null,
    completedSteps: { step: StepDefinition; compensation: WorkflowContext }[],
    context: WorkflowContext
  ): Promise<{ status: string }[]> {
    const results: { status: string }[] = [];

    for (let i = completedSteps.length - 1; i >= 0; i--) {
      const { step, compensation } = completedSteps[i];

      try {
        const stepClient = await this.pool.connect();
        try {
          await stepClient.query('BEGIN');
          await step.compensate(stepClient, context, compensation);
          await stepClient.query('COMMIT');
        } finally {
          stepClient.release();
        }

        await this.updateStepStatus(client, instanceId!, step.order, 'compensated');
        await this.createCompensationRecord(client, instanceId || '', null, step.name, 'completed');

        results.push({ status: 'completed' });
      } catch (compErr: any) {
        await this.updateStepStatus(client, instanceId!, step.order, 'failed');
        await this.createCompensationRecord(client, instanceId || '', null, step.name, 'failed', compErr.message);
        results.push({ status: 'failed' });
      }
    }

    return results;
  }

  private async updateStepStatus(
    client: PoolClient,
    instanceId: string | null,
    stepOrder: number,
    status: string,
    output?: WorkflowContext,
    compensation?: WorkflowContext,
    errorMessage?: string
  ) {
    const now = new Date().toISOString();
    if (status === 'running') {
      await client.query(
        `UPDATE workflow_steps
         SET status = $1, started_at = $2
         WHERE workflow_instance_id = $3 AND step_order = $4`,
        [status, now, instanceId!, stepOrder]
      );
    } else if (status === 'completed') {
      await client.query(
        `UPDATE workflow_steps
         SET status = $1, completed_at = $2, output_data = $3, compensation_data = $4
         WHERE workflow_instance_id = $5 AND step_order = $6`,
        [status, now, JSON.stringify(output || {}), JSON.stringify(compensation || {}), instanceId!, stepOrder]
      );
    } else if (status === 'failed') {
      await client.query(
        `UPDATE workflow_steps
         SET status = $1, completed_at = $2, error_message = $3
         WHERE workflow_instance_id = $4 AND step_order = $5`,
        [status, now, errorMessage, instanceId!, stepOrder]
      );
    } else if (status === 'compensated') {
      await client.query(
        `UPDATE workflow_steps
         SET status = $1
         WHERE workflow_instance_id = $2 AND step_order = $3`,
        [status, instanceId!, stepOrder]
      );
    }
  }

  private async updateCurrentStep(client: PoolClient, instanceId: string | null, stepOrder: number) {
    await client.query(
      `UPDATE workflow_instances SET current_step = $1 WHERE id = $2`,
      [stepOrder, instanceId]
    );
  }

  private async createCompensationRecord(
    client: PoolClient,
    instanceId: string | null,
    stepId: string | null,
    stepName: string,
    status: string,
    errorMessage?: string
  ) {
    await client.query(
      `INSERT INTO compensation_records
        (workflow_instance_id, workflow_step_id, compensation_type, status, input_data, error_message)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [instanceId!, stepId || null, `reverse_${stepName}`, status, JSON.stringify({ stepName }), errorMessage || null]
    );
  }

  private async markWorkflowCompleted(
    client: PoolClient,
    instanceId: string | null,
    status: string,
    errorMessage?: string
  ) {
    const now = new Date().toISOString();
    await client.query(
      `UPDATE workflow_instances
       SET status = $1, completed_at = $2, error_message = $3
       WHERE id = $4`,
      [status, now, errorMessage || null, instanceId]
    );
  }

  /**
   * Get a workflow instance with its steps.
   */
  async getWorkflowInstance(instanceId: string) {
    const instance = await this.pool.query(
      'SELECT * FROM workflow_instances WHERE id = $1',
      [instanceId]
    );
    if (instance.rows.length === 0) {
      return null;
    }

    const steps = await this.pool.query(
      'SELECT * FROM workflow_steps WHERE workflow_instance_id = $1 ORDER BY step_order',
      [instanceId]
    );

    const compensation = await this.pool.query(
      'SELECT * FROM compensation_records WHERE workflow_instance_id = $1 ORDER BY created_at',
      [instanceId]
    );

    return {
      ...instance.rows[0],
      steps: steps.rows,
      compensation: compensation.rows,
    };
  }

  /**
   * List workflow instances with optional filtering.
   */
  async listWorkflows(
    { page = 1, limit = 20, workflowType, status }: { page?: number; limit?: number; workflowType?: string; status?: string } = {}
  ) {
    const where: string[] = [];
    const params: unknown[] = [];

    if (workflowType) {
      where.push(`workflow_type = $${params.length + 1}`);
      params.push(workflowType);
    }
    if (status) {
      where.push(`status = $${params.length + 1}`);
      params.push(status);
    }

    const offset = (page - 1) * limit;
    const countQuery = `SELECT COUNT(*) FROM workflow_instances ${where.length ? 'WHERE ' + where.join(' AND ') : ''}`;
    const countResult = await this.pool.query(countQuery, params);
    const total = parseInt(countResult.rows[0].count, 10);

    const dataQuery = `
      SELECT * FROM workflow_instances
      ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
      ORDER BY created_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;
    const dataResult = await this.pool.query(dataQuery, [...params, limit, offset]);

    return {
      data: dataResult.rows,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }
}
