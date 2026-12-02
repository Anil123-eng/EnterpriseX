import request from 'supertest';
import app from '../src/app';

describe('Invoicing API', () => {
  describe('POST /api/v1/invoicing', () => {
    it('should return 401 without authentication', async () => {
      const res = await request(app).post('/api/v1/invoicing');
      expect(res.status).toBe(401);
    });

    it('should return 400 for invalid input', async () => {
      const res = await request(app)
        .post('/api/v1/invoicing')
        .set('Authorization', 'Bearer test-token')
        .send({ invalid: true });
      expect(res.status).toBe(400);
    });
  });

  describe('POST /api/v1/invoicing/:id/issue', () => {
    it('should return 401 without authentication', async () => {
      const res = await request(app).post('/api/v1/invoicing/1/issue');
      expect(res.status).toBe(401);
    });

    it('should return 403 for unauthorized role', async () => {
      const res = await request(app)
        .post('/api/v1/invoicing/1/issue')
        .set('Authorization', 'Bearer test-token')
        .set('x-roles', 'finance_officer');
      expect(res.status).toBe(403);
    });

    it('should return 404 for invoice not in draft status', async () => {
      const res = await request(app)
        .post('/api/v1/invoicing/999/issue')
        .set('Authorization', 'Bearer test-token');
      expect(res.status).toBe(404);
    });
  });

  describe('POST /api/v1/invoicing/:id/pay', () => {
    it('should return 401 without authentication', async () => {
      const res = await request(app).post('/api/v1/invoicing/1/pay');
      expect(res.status).toBe(401);
    });

    it('should return 400 for invalid payment', async () => {
      const res = await request(app)
        .post('/api/v1/invoicing/1/pay')
        .set('Authorization', 'Bearer test-token')
        .send({ invalid: true });
      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/v1/invoicing', () => {
    it('should return 401 without authentication', async () => {
      const res = await request(app).get('/api/v1/invoicing');
      expect(res.status).toBe(401);
    });
  });
});