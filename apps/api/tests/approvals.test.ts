import request from 'supertest';
import app from '../src/app';

describe('Approvals API', () => {
  describe('POST /api/v1/approvals/submit', () => {
    it('should return 401 without authentication', async () => {
      const res = await request(app).post('/api/v1/approvals/submit');
      expect(res.status).toBe(401);
    });

    it('should return 400 for invalid input', async () => {
      const res = await request(app)
        .post('/api/v1/approvals/submit')
        .set('Authorization', 'Bearer test-token')
        .send({ invalid: true });
      expect(res.status).toBe(400);
    });

    it('should return 403 for unauthorized role', async () => {
      const res = await request(app)
        .post('/api/v1/approvals/submit')
        .set('Authorization', 'Bearer test-token')
        .set('x-roles', 'warehouse_operator');
      expect(res.status).toBe(403);
    });
  });

  describe('GET /api/v1/approvals/pending', () => {
    it('should return 401 without authentication', async () => {
      const res = await request(app).get('/api/v1/approvals/pending');
      expect(res.status).toBe(401);
    });
  });

  describe('POST /api/v1/approvals/:id/approve', () => {
    it('should return 401 without authentication', async () => {
      const res = await request(app).post('/api/v1/approvals/1/approve');
      expect(res.status).toBe(401);
    });

    it('should return 403 for unauthorized role', async () => {
      const res = await request(app)
        .post('/api/v1/approvals/1/approve')
        .set('Authorization', 'Bearer test-token')
        .set('x-roles', 'department_manager');
      expect(res.status).toBe(403);
    });

    it('should return 404 for approval not found', async () => {
      const res = await request(app)
        .post('/api/v1/approvals/999/approve')
        .set('Authorization', 'Bearer test-token');
      expect(res.status).toBe(404);
    });
  });

  describe('POST /api/v1/approvals/:id/reject', () => {
    it('should return 401 without authentication', async () => {
      const res = await request(app).post('/api/v1/approvals/1/reject');
      expect(res.status).toBe(401);
    });

    it('should return 403 for unauthorized role', async () => {
      const res = await request(app)
        .post('/api/v1/approvals/1/reject')
        .set('Authorization', 'Bearer test-token')
        .set('x-roles', 'department_manager');
      expect(res.status).toBe(403);
    });

    it('should return 404 for approval not found', async () => {
      const res = await request(app)
        .post('/api/v1/approvals/999/reject')
        .set('Authorization', 'Bearer test-token');
      expect(res.status).toBe(404);
    });
  });
});