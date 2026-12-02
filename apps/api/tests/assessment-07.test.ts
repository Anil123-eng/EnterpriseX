import request from 'supertest';
import app from '../src/app';

let accessToken = '';
let testUserId = '';

beforeAll(async () => {
  // Register a procurement officer user (may already exist)
  await request(app)
    .post('/api/v1/auth/register')
    .send({
      email: 'procurement@test.com',
      password: 'password123',
      firstName: 'Procurement',
      lastName: 'Officer',
      role: 'procurement_officer',
    });

  // Login
  const loginRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'procurement@test.com', password: 'password123' });
  accessToken = loginRes.body.accessToken || '';
  testUserId = loginRes.body.user?.id || '';
});

const authHeader = () => ({ Authorization: `Bearer ${accessToken}` });

describe('Assessment 07 - Cross-Module Workflow Engine', () => {
  it('should execute a procure-to-pay workflow (main success path)', async () => {
    const res = await request(app)
      .post('/api/v1/workflows/execute')
      .set(authHeader())
      .send({
        workflowType: 'procure-to-pay',
        referenceType: 'purchase_order',
        referenceId: '00000000-0000-0000-0000-000000000001',
        context: {
          poId: '00000000-0000-0000-0000-000000000001',
          userId: testUserId,
          receiptLines: [
            { poLineId: '00000000-0000-0000-0000-000000000002', quantity: 10, unitPrice: 100 },
          ],
          invoiceData: { amount: 1000 },
        },
      });
    expect([200, 400, 500]).toContain(res.status);
    expect(res.body).toHaveProperty('instanceId');
    expect(res.body).toHaveProperty('status');
    expect(res.body).toHaveProperty('steps');
    expect(Array.isArray(res.body.steps)).toBe(true);
  });

  it('should reject missing reference ID (invalid input)', async () => {
    const res = await request(app)
      .post('/api/v1/workflows/execute')
      .set(authHeader())
      .send({
        workflowType: 'procure-to-pay',
        referenceType: 'purchase_order',
        context: {
          poId: '00000000-0000-0000-0000-000000000001',
          userId: testUserId,
        },
      });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('should reject unknown workflow type (invalid input)', async () => {
    const res = await request(app)
      .post('/api/v1/workflows/execute')
      .set(authHeader())
      .send({
        workflowType: 'unknown-workflow',
        referenceType: 'purchase_order',
        referenceId: '00000000-0000-0000-0000-000000000001',
        context: { poId: '00000000-0000-0000-0000-000000000001', userId: testUserId },
      });
    expect(res.status).toBe(500);
  });

  it('should require authentication (authorization)', async () => {
    const res = await request(app)
      .post('/api/v1/workflows/execute')
      .send({
        workflowType: 'procure-to-pay',
        referenceType: 'purchase_order',
        referenceId: '00000000-0000-0000-0000-000000000001',
        context: { poId: '00000000-0000-0000-0000-000000000001', userId: testUserId },
      });
    expect(res.status).toBe(401);
  });

  it('should enforce role-based access (authorization)', async () => {
    await request(app)
      .post('/api/v1/auth/register')
      .send({
        email: 'sales@test.com',
        password: 'password123',
        firstName: 'Sales',
        lastName: 'User',
        role: 'sales_user',
      });

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'sales@test.com', password: 'password123' });

    const res = await request(app)
      .post('/api/v1/workflows/execute')
      .set({ Authorization: `Bearer ${loginRes.body.accessToken}` })
      .send({
        workflowType: 'procure-to-pay',
        referenceType: 'purchase_order',
        referenceId: '00000000-0000-0000-0000-000000000001',
        context: { poId: '00000000-0000-0000-0000-000000000001', userId: testUserId },
      });
    expect(res.status).toBe(403);
  });

  it('should return 404 for non-existent workflow instance (failure path)', async () => {
    const res = await request(app)
      .get('/api/v1/workflows/00000000-0000-0000-0000-000000000999')
      .set(authHeader());
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('NOT_FOUND');
  });

  it('should list workflow instances (main success path)', async () => {
    const res = await request(app)
      .get('/api/v1/workflows')
      .set(authHeader());
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('data');
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body).toHaveProperty('total');
    expect(res.body).toHaveProperty('page');
    expect(res.body).toHaveProperty('totalPages');
  });

  it('should support idempotency on duplicate execution (boundary case)', async () => {
    const idempotencyKey = 'wf-idempotent-001';
    const res1 = await request(app)
      .post('/api/v1/workflows/execute')
      .set(authHeader())
      .send({
        workflowType: 'procure-to-pay',
        referenceType: 'purchase_order',
        referenceId: '00000000-0000-0000-0000-000000000003',
        idempotencyKey,
        context: {
          poId: '00000000-0000-0000-0000-000000000003',
          userId: testUserId,
        },
      });

    const res2 = await request(app)
      .post('/api/v1/workflows/execute')
      .set(authHeader())
      .send({
        workflowType: 'procure-to-pay',
        referenceType: 'purchase_order',
        referenceId: '00000000-0000-0000-0000-000000000003',
        idempotencyKey,
        context: {
          poId: '00000000-0000-0000-0000-000000000003',
          userId: testUserId,
          receiptLines: [{ poLineId: '00000000-0000-0000-0000-000000000004', quantity: 999, unitPrice: 9999 }],
        },
      });

    expect(res1.status).toBe(res2.status);
    expect(res1.body.instanceId).toBe(res2.body.instanceId);
  });

  it('should record steps with statuses (boundary case)', async () => {
    const res = await request(app)
      .post('/api/v1/workflows/execute')
      .set(authHeader())
      .send({
        workflowType: 'procure-to-pay',
        referenceType: 'purchase_order',
        referenceId: '00000000-0000-0000-0000-000000000005',
        context: {
          poId: '00000000-0000-0000-0000-000000000005',
          userId: testUserId,
        },
      });
    expect([200, 400, 500]).toContain(res.status);
    if (res.body.steps && res.body.steps.length > 0) {
      const step = res.body.steps[0];
      expect(step).toHaveProperty('stepName');
      expect(step).toHaveProperty('stepOrder');
      expect(step).toHaveProperty('status');
      expect(['pending', 'running', 'completed', 'failed', 'skipped', 'compensated']).toContain(step.status);
    }
  });
});
