import request from 'supertest';
import app from '../src/app';

describe('Finance API', () => {
  describe('GET /api/v1/finance', () => {
    it('should return 401 without authentication', async () => {
      const res = await request(app).get('/api/v1/finance');
      expect(res.status).toBe(401);
    });
  });

  describe('GET /api/v1/finance/code/:code', () => {
    it('should return 401 without authentication', async () => {
      const res = await request(app).get('/api/v1/finance/code/123');
      expect(res.status).toBe(401);
    });
  });

  describe('POST /api/v1/finance', () => {
    it('should return 401 without authentication', async () => {
      const res = await request(app).post('/api/v1/finance');
      expect(res.status).toBe(401);
    });

    it('should return 400 for invalid input', async () => {
      const res = await request(app)
        .post('/api/v1/finance')
        .set('Authorization', 'Bearer test-token')
        .send({ invalid: true });
      expect(res.status).toBe(400);
    });

    it('should return 403 for unauthorized role', async () => {
      const res = await request(app)
        .post('/api/v1/finance')
        .set('Authorization', 'Bearer test-token')
        .set('x-roles', 'finance_officer');
      expect(res.status).toBe(403);
    });
  });

  describe('GET /api/v1/finance/cash-flow', () => {
    it('should return 401 without authentication', async () => {
      const res = await request(app).get('/api/v1/finance/cash-flow');
      expect(res.status).toBe(401);
    });
  });

  describe('GET /api/v1/finance/payments', () => {
    it('should return 401 without authentication', async () => {
      const res = await request(app).get('/api/v1/finance/payments');
      expect(res.status).toBe(401);
    });
  });
});