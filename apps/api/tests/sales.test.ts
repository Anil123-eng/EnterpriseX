import request from 'supertest';
import app from '../src/app';

describe('Sales API', () => {
  describe('GET /api/v1/sales-orders', () => {
    it('should return 401 without authentication', async () => {
      const res = await request(app).get('/api/v1/sales-orders');
      expect(res.status).toBe(401);
    });
  });

  describe('POST /api/v1/sales-orders', () => {
    it('should return 401 without authentication', async () => {
      const res = await request(app).post('/api/v1/sales-orders');
      expect(res.status).toBe(401);
    });

    it('should return 400 for invalid input', async () => {
      const res = await request(app)
        .post('/api/v1/sales-orders')
        .set('Authorization', 'Bearer test-token')
        .send({ invalid: true });
      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/v1/sales-orders/:id', () => {
    it('should return 401 without authentication', async () => {
      const res = await request(app).get('/api/v1/sales-orders/1');
      expect(res.status).toBe(401);
    });
  });

  describe('POST /api/v1/sales-orders/:id/submit', () => {
    it('should return 401 without authentication', async () => {
      const res = await request(app).post('/api/v1/sales-orders/1/submit');
      expect(res.status).toBe(401);
    });

    it('should return 403 for unauthorized role', async () => {
      const res = await request(app)
        .post('/api/v1/sales-orders/1/submit')
        .set('Authorization', 'Bearer test-token')
        .set('x-roles', 'warehouse_operator');
      expect(res.status).toBe(403);
    });
  });

  describe('POST /api/v1/sales-orders/:id/validate-lines', () => {
    it('should return 401 without authentication', async () => {
      const res = await request(app).post('/api/v1/sales-orders/1/validate-lines');
      expect(res.status).toBe(401);
    });

    it('should validate line items', async () => {
      const res = await request(app)
        .post('/api/v1/sales-orders/1/validate-lines')
        .set('Authorization', 'Bearer test-token')
        .send({
          lines: [
            {
              lineNumber: 1,
              productSku: 'SKU001',
              productName: 'Test Product',
              quantity: 10,
              unitPrice: 5.99,
            },
          ],
        });
      expect(res.status).toBe(200);
      expect(res.body.valid).toBe(true);
    });

    it('should return 400 for invalid line items', async () => {
      const res = await request(app)
        .post('/api/v1/sales-orders/1/validate-lines')
        .set('Authorization', 'Bearer test-token')
        .send({ invalid: true });
      expect(res.status).toBe(400);
    });
  });
});