import request from 'supertest';
import app from '../src/app';

let adminToken = '';
let financeToken = '';
let salesToken = '';
let orgId = '';

beforeAll(async () => {
  // Register ERP administrator
  await request(app)
    .post('/api/v1/auth/register')
    .send({
      email: 'admin@test.com',
      password: 'password123',
      firstName: 'ERP',
      lastName: 'Admin',
      role: 'erp_administrator',
    });

  const adminLogin = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'admin@test.com', password: 'password123' });
  adminToken = adminLogin.body.accessToken;

  // Register finance officer
  await request(app)
    .post('/api/v1/auth/register')
    .send({
      email: 'finance@test.com',
      password: 'password123',
      firstName: 'Finance',
      lastName: 'Officer',
      role: 'finance_officer',
    });

  const financeLogin = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'finance@test.com', password: 'password123' });
  financeToken = financeLogin.body.accessToken;

  // Register sales user
  await request(app)
    .post('/api/v1/auth/register')
    .send({
      email: 'sales@test.com',
      password: 'password123',
      firstName: 'Sales',
      lastName: 'User',
      role: 'sales_user',
    });

  const salesLogin = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'sales@test.com', password: 'password123' });
  salesToken = salesLogin.body.accessToken;

  // Create an organization
  const orgRes = await request(app)
    .post('/api/v1/organizations')
    .set({ Authorization: `Bearer ${adminToken}` })
    .send({
      name: 'Test Organization',
      code: 'TESTORG',
      address: '123 Test St',
      email: 'contact@testorg.com',
    });
  orgId = orgRes.body.data.id;
});

const authHeader = (token: string) => ({ Authorization: `Bearer ${token}` });

describe('Assessment 04 - Organizations', () => {
  it('should create an organization (main success path)', async () => {
    const res = await request(app)
      .post('/api/v1/organizations')
      .set(authHeader(adminToken))
      .send({
        name: 'Second Org',
        code: 'SECOND',
        address: '456 Second Ave',
        email: 'contact@second.com',
      });
    expect(res.status).toBe(201);
    expect(res.body.data.name).toBe('Second Org');
    expect(res.body.data.code).toBe('SECOND');
  });

  it('should reject missing organization name (invalid input)', async () => {
    const res = await request(app)
      .post('/api/v1/organizations')
      .set(authHeader(adminToken))
      .send({ code: 'NONAME' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('should reject duplicate organization code (boundary case)', async () => {
    const res = await request(app)
      .post('/api/v1/organizations')
      .set(authHeader(adminToken))
      .send({ name: 'Dup Org', code: 'TESTORG' });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('DUPLICATE_ORGANIZATION');
  });

  it('should list organizations (main success path)', async () => {
    const res = await request(app)
      .get('/api/v1/organizations')
      .set(authHeader(adminToken));
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  it('should require authentication (authorization)', async () => {
    const res = await request(app)
      .post('/api/v1/organizations')
      .send({ name: 'No Auth', code: 'NOAUTH' });
    expect(res.status).toBe(401);
  });

  it('should require erp_administrator role (authorization)', async () => {
    const res = await request(app)
      .post('/api/v1/organizations')
      .set(authHeader(salesToken))
      .send({ name: 'Sales Org', code: 'SALESORG' });
    expect(res.status).toBe(403);
  });

  it('should return 404 for non-existent organization (failure path)', async () => {
    const res = await request(app)
      .get('/api/v1/organizations/00000000-0000-0000-0000-000000000999')
      .set(authHeader(adminToken));
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('NOT_FOUND');
  });
});

describe('Assessment 04 - Branches', () => {
  let branchId = '';

  it('should create a branch (main success path)', async () => {
    const res = await request(app)
      .post('/api/v1/branches')
      .set(authHeader(adminToken))
      .send({
        organizationId: orgId,
        name: 'North Branch',
        code: 'NORTH',
        address: '789 North St',
      });
    expect(res.status).toBe(201);
    expect(res.body.data.name).toBe('North Branch');
    branchId = res.body.data.id;
  });

  it('should reject missing branch name (invalid input)', async () => {
    const res = await request(app)
      .post('/api/v1/branches')
      .set(authHeader(adminToken))
      .send({ organizationId: orgId, code: 'NOBRANCH' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('should reject branch with non-existent organization (failure path)', async () => {
    const res = await request(app)
      .post('/api/v1/branches')
      .set(authHeader(adminToken))
      .send({
        organizationId: '00000000-0000-0000-0000-000000000999',
        name: 'Ghost Branch',
        code: 'GHOST',
      });
    expect(res.status).toBe(500); // FK violation
  });

  it('should list branches filtered by organization', async () => {
    const res = await request(app)
      .get(`/api/v1/branches?orgId=${orgId}`)
      .set(authHeader(adminToken));
    expect(res.status).toBe(200);
    expect(res.body.data.every((b: any) => b.organization_id === orgId)).toBe(true);
  });

  it('should update a branch (main success path)', async () => {
    const res = await request(app)
      .put(`/api/v1/branches/${branchId}`)
      .set(authHeader(adminToken))
      .send({ name: 'North Branch Updated' });
    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe('North Branch Updated');
  });
});

describe('Assessment 04 - Departments', () => {
  it('should create a department (main success path)', async () => {
    const res = await request(app)
      .post('/api/v1/departments')
      .set(authHeader(adminToken))
      .send({
        organizationId: orgId,
        name: 'Finance Department',
        code: 'FIN',
      });
    expect(res.status).toBe(201);
    expect(res.body.data.name).toBe('Finance Department');
  });

  it('should reject duplicate department code (boundary case)', async () => {
    const res = await request(app)
      .post('/api/v1/departments')
      .set(authHeader(adminToken))
      .send({
        organizationId: orgId,
        name: 'Dup Dept',
        code: 'FIN',
      });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('DUPLICATE_DEPARTMENT');
  });

  it('should list departments', async () => {
    const res = await request(app)
      .get(`/api/v1/departments?orgId=${orgId}`)
      .set(authHeader(adminToken));
    expect(res.status).toBe(200);
  });
});

describe('Assessment 04 - Warehouses', () => {
  it('should create a warehouse (main success path)', async () => {
    const res = await request(app)
      .post('/api/v1/warehouses')
      .set(authHeader(adminToken))
      .send({
        organizationId: orgId,
        name: 'Main Warehouse',
        code: 'WH001',
        address: '100 Warehouse Rd',
      });
    expect(res.status).toBe(201);
    expect(res.body.data.name).toBe('Main Warehouse');
  });

  it('should reject missing warehouse code (invalid input)', async () => {
    const res = await request(app)
      .post('/api/v1/warehouses')
      .set(authHeader(adminToken))
      .send({ organizationId: orgId, name: 'No Code WH' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('should list warehouses', async () => {
    const res = await request(app)
      .get(`/api/v1/warehouses?orgId=${orgId}`)
      .set(authHeader(adminToken));
    expect(res.status).toBe(200);
  });
});

describe('Assessment 04 - Module Access', () => {
  let userId = '';

  beforeAll(async () => {
    // Create a test user for module access
    const regRes = await request(app)
      .post('/api/v1/auth/register')
      .send({
        email: 'warehouse@test.com',
        password: 'password123',
        firstName: 'Warehouse',
        lastName: 'Operator',
        role: 'warehouse_operator',
      });
    userId = regRes.body.user.id;
  });

  it('should grant module access (main success path)', async () => {
    const res = await request(app)
      .post('/api/v1/module-access')
      .set(authHeader(adminToken))
      .send({
        userId,
        organizationId: orgId,
        module: 'inventory',
        canView: true,
        canCreate: true,
        canEdit: false,
        canDelete: false,
        canApprove: false,
      });
    expect(res.status).toBe(201);
    expect(res.body.data.module).toBe('inventory');
    expect(res.body.data.canView).toBe(true);
  });

  it('should list module access for a user', async () => {
    const res = await request(app)
      .get(`/api/v1/module-access/user/${userId}`)
      .set(authHeader(adminToken));
    expect(res.status).toBe(200);
    expect(res.body.some((m: any) => m.module === 'inventory')).toBe(true);
  });

  it('should require erp_administrator to grant module access (authorization)', async () => {
    const res = await request(app)
      .post('/api/v1/module-access')
      .set(authHeader(financeToken))
      .send({
        userId,
        module: 'inventory',
        canView: true,
      });
    expect(res.status).toBe(403);
  });

  it('should update module access (main success path)', async () => {
    // First get the access id
    const listRes = await request(app)
      .get(`/api/v1/module-access/user/${userId}`)
      .set(authHeader(adminToken));
    const accessId = listRes.body[0].id;

    const res = await request(app)
      .put(`/api/v1/module-access/${accessId}`)
      .set(authHeader(adminToken))
      .send({ canEdit: true, canApprove: true });
    expect(res.status).toBe(200);
    expect(res.body.data.canEdit).toBe(true);
    expect(res.body.data.canApprove).toBe(true);
  });

  it('should revoke module access (main success path)', async () => {
    const listRes = await request(app)
      .get(`/api/v1/module-access/user/${userId}`)
      .set(authHeader(adminToken));
    const accessId = listRes.body[0].id;

    const res = await request(app)
      .delete(`/api/v1/module-access/${accessId}`)
      .set(authHeader(adminToken));
    expect(res.status).toBe(204);
  });

  it('should return 404 for non-existent module access (failure path)', async () => {
    const res = await request(app)
      .delete('/api/v1/module-access/00000000-0000-0000-0000-000000000999')
      .set(authHeader(adminToken));
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('NOT_FOUND');
  });
});

describe('Assessment 04 - Approval Limits', () => {
  let userId = '';

  beforeAll(async () => {
    const regRes = await request(app)
      .post('/api/v1/auth/register')
      .send({
        email: 'approver@test.com',
        password: 'password123',
        firstName: 'Dept',
        lastName: 'Manager',
        role: 'department_manager',
      });
    userId = regRes.body.user.id;
  });

  it('should set an approval limit (main success path)', async () => {
    const res = await request(app)
      .post('/api/v1/approval-limits')
      .set(authHeader(adminToken))
      .send({
        userId,
        organizationId: orgId,
        module: 'purchase-orders',
        maxAmount: 50000,
        currency: 'USD',
      });
    expect(res.status).toBe(201);
    expect(res.body.data.max_amount).toBe(50000);
  });

  it('should reject negative max amount (invalid input)', async () => {
    const res = await request(app)
      .post('/api/v1/approval-limits')
      .set(authHeader(adminToken))
      .send({
        userId,
        module: 'sales-orders',
        maxAmount: -100,
      });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('should list approval limits for a user', async () => {
    const res = await request(app)
      .get(`/api/v1/approval-limits/user/${userId}`)
      .set(authHeader(adminToken));
    expect(res.status).toBe(200);
    expect(res.body.some((l: any) => l.module === 'purchase-orders')).toBe(true);
  });

  it('should update an approval limit (main success path)', async () => {
    const listRes = await request(app)
      .get(`/api/v1/approval-limits/user/${userId}`)
      .set(authHeader(adminToken));
    const limitId = listRes.body[0].id;

    const res = await request(app)
      .put(`/api/v1/approval-limits/${limitId}`)
      .set(authHeader(adminToken))
      .send({ maxAmount: 100000 });
    expect(res.status).toBe(200);
    expect(res.body.data.max_amount).toBe(100000);
  });

  it('should delete an approval limit (main success path)', async () => {
    const listRes = await request(app)
      .get(`/api/v1/approval-limits/user/${userId}`)
      .set(authHeader(adminToken));
    const limitId = listRes.body.find((l: any) => l.module === 'purchase-orders').id;

    const res = await request(app)
      .delete(`/api/v1/approval-limits/${limitId}`)
      .set(authHeader(adminToken));
    expect(res.status).toBe(204);
  });

  it('should return 404 for non-existent approval limit (failure path)', async () => {
    const res = await request(app)
      .delete('/api/v1/approval-limits/00000000-0000-0000-0000-000000000999')
      .set(authHeader(adminToken));
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('NOT_FOUND');
  });
});
