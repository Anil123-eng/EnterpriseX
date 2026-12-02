import request from 'supertest';
import app from '../src/app';

describe('Inventory API', () => {
  describe('GET /api/v1/inventory', () => {
    it('should return 401 without authentication', async () => {
      const res = await request(app).get('/api/v1/inventory');
      expect(res.status).toBe(401);
    });
  });

  describe('GET /api/v1/inventory/sku/:sku', () => {
    it('should return 401 without authentication', async () => {
      const res = await request(app).get('/api/v1/inventory/sku/TEST');
      expect(res.status).toBe(401);
    });
  });

  describe('POST /api/v1/inventory/adjust', () => {
    it('should return 401 without authentication', async () => {
      const res = await request(app).post('/api/v1/inventory/adjust');
      expect(res.status).toBe(401);
    });

    it('should return 403 for unauthorized role', async () => {
      const res = await request(app)
        .post('/api/v1/inventory/adjust')
        .set('Authorization', 'Bearer test-token')
        .set('x-roles', 'warehouse_operator');
      expect(res.status).toBe(403);
    });

    it('should return 400 for invalid input', async () => {
      const res = await request(app)
        .post('/api/v1/inventory/adjust')
        .set('Authorization', 'Bearer test-token')
        .send({ invalid: true });
      expect(res.status).toBe(400);
    });
  });

  describe('POST /api/v1/inventory/transfer', () => {
    it('should return 401 without authentication', async () => {
      const res = await request(app).post('/api/v1/inventory/transfer');
      expect(res.status).toBe(401);
    });

    it('should return 403 for unauthorized role', async () => {
      const res = await request(app)
        .post('/api/v1/inventory/transfer')
        .set('Authorization', 'Bearer test-token')
        .set('x-roles', 'warehouse_operator');
      expect(res.status).toBe(403);
    });

    it('should return 400 for insufficient stock', async () => {
      const res = await request(app)
        .post('/api/v1/inventory/transfer')
        .set('Authorization', 'Bearer test-token')
        .send({ fromSku: 'NONEXISTENT', toSku: 'SKU001', quantity: 100 });
      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/v1/inventory/valuation', () => {
    it('should return 401 without authentication', async () => {
      const res = await request(app).get('/api/v1/inventory/valuation');
      expect(res.status).toBe(401);
    });
  });
});