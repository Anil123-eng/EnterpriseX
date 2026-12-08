import { Router } from 'express';
import { pool } from '../lib/db';
import { BaseService } from '../services/base.service';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
} from '../lib/auth';

interface UserRow {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  password_hash?: string;
}

const router = Router();
const service = new BaseService(pool);

// Register user
router.post('/register', async (req, res) => {
  const schema = z.object({
    email: z.string().email(),
    password: z.string().min(8),
    firstName: z.string().min(1),
    lastName: z.string().min(1),
    role: z.string(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Validation error', code: 'VALIDATION_ERROR', details: parsed.error.flatten() });
  }
  const { email, password, firstName, lastName, role } = parsed.data;
  const passwordHash = await bcrypt.hash(password, 10);

  try {
    const existing = await service.query<UserRow>('SELECT id, email, first_name, last_name FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      const user = existing.rows[0];
      const roleResult = await service.query<{ id: string }>('SELECT id FROM roles WHERE name = $1', [role]);
      if (roleResult.rows.length > 0) {
        const existingRole = await service.query<{ exists: boolean }>('SELECT 1 AS exists FROM user_roles WHERE user_id = $1 AND role_id = $2 LIMIT 1', [user.id, roleResult.rows[0].id]);
        if (existingRole.rows.length === 0) {
          await service.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2)', [user.id, roleResult.rows[0].id]);
        }
      }
      res.status(200).json({ user: { id: user.id, email: user.email, firstName: user.first_name, lastName: user.last_name } });
      return;
    }

    const result = await service.query<UserRow>(
      `INSERT INTO users (email, password_hash, first_name, last_name) VALUES ($1, $2, $3, $4) RETURNING id, email, first_name, last_name`,
      [email, passwordHash, firstName, lastName]
    );
    const user = result.rows[0];

    const roleResult = await service.query<{ id: string }>('SELECT id FROM roles WHERE name = $1', [role]);
    if (roleResult.rows.length > 0) {
      await service.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2)', [user.id, roleResult.rows[0].id]);
    }

    res.status(201).json({ user: { id: user.id, email: user.email, firstName: user.first_name, lastName: user.last_name } });
  } catch (err: any) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Email already exists', code: 'DUPLICATE_EMAIL' });
    }
    res.status(500).json({ error: err.message, code: 'INTERNAL_ERROR' });
  }
});

// Login
router.post('/login', async (req, res) => {
  const schema = z.object({
    email: z.string().email(),
    password: z.string(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Validation error', code: 'VALIDATION_ERROR' });
  }
  const { email, password } = parsed.data;

  try {
    const result = await service.query<UserRow>('SELECT id, email, password_hash FROM users WHERE email = $1 AND is_active = true', [email]);
    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials', code: 'INVALID_CREDENTIALS' });
    }

    const user = result.rows[0];
    const valid = await bcrypt.compare(password, user.password_hash!);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid credentials', code: 'INVALID_CREDENTIALS' });
    }

    const rolesResult = await service.query<{ name: string }>(
      `SELECT r.name FROM roles r JOIN user_roles ur ON ur.role_id = r.id WHERE ur.user_id = $1`,
      [user.id]
    );
    const roles = rolesResult.rows.map((r) => r.name);

    const payload = { userId: user.id, email: user.email, roles };
    const accessToken = generateAccessToken(payload);
    const refreshToken = generateRefreshToken(payload);

    const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await service.query(
      'INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)',
      [user.id, tokenHash, expiresAt]
    );

    res.json({ accessToken, refreshToken, user: { id: user.id, email: user.email, roles } });
  } catch (err: any) {
    res.status(500).json({ error: err.message, code: 'INTERNAL_ERROR' });
  }
});

// Logout
router.post('/logout', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
      await service.query('DELETE FROM refresh_tokens WHERE token_hash = $1', [tokenHash]);
    }
    res.json({ message: 'Logged out' });
  } catch (err: any) {
    res.status(500).json({ error: err.message, code: 'INTERNAL_ERROR' });
  }
});

// Refresh token
router.post('/refresh', async (req, res) => {
  const { refreshToken } = req.body;
  if (!refreshToken) {
    return res.status(401).json({ error: 'Refresh token required', code: 'MISSING_REFRESH_TOKEN' });
  }
  const payload = verifyRefreshToken(refreshToken);
  if (!payload) {
    return res.status(401).json({ error: 'Invalid refresh token', code: 'INVALID_REFRESH_TOKEN' });
  }

  try {
    const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
    const existing = await service.query<{ id: string; revoked_at: Date | null }>('SELECT id, revoked_at FROM refresh_tokens WHERE token_hash = $1', [tokenHash]);
    if (existing.rows.length === 0 || existing.rows[0].revoked_at) {
      return res.status(401).json({ error: 'Refresh token revoked', code: 'TOKEN_REVOKED' });
    }

    const newAccessToken = generateAccessToken({ userId: payload.userId, email: payload.email, roles: payload.roles });
    const newRefreshToken = generateRefreshToken({ userId: payload.userId, email: payload.email, roles: payload.roles });

    const newTokenHash = crypto.createHash('sha256').update(newRefreshToken).digest('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await service.query('UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = $1', [tokenHash]);
    await service.query('INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)', [payload.userId, newTokenHash, expiresAt]);

    res.json({ accessToken: newAccessToken, refreshToken: newRefreshToken });
  } catch (err: any) {
    res.status(500).json({ error: err.message, code: 'INTERNAL_ERROR' });
  }
});

// Me
router.get('/me', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const result = await service.query<UserRow>(
      `SELECT u.id, u.email, u.first_name, u.last_name, u.is_active, u.created_at
       FROM users u WHERE u.id = $1`,
      [req.user!.id]
    );
    res.json({ user: result.rows[0] });
  } catch (err: any) {
    res.status(500).json({ error: err.message, code: 'INTERNAL_ERROR' });
  }
});

// Forgot password
router.post('/forgot-password', async (req, res) => {
  const schema = z.object({
    email: z.string().email(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Validation error', code: 'VALIDATION_ERROR' });
  }
  const { email } = parsed.data;

  try {
    const result = await service.query<UserRow>('SELECT id FROM users WHERE email = $1 AND is_active = true', [email]);
    if (result.rows.length === 0) {
      // Don't reveal whether email exists
      return res.json({ message: 'If an account exists, a reset link has been sent', code: 'PASSWORD_RESET_INITIATED' });
    }

    const user = result.rows[0];
    const resetToken = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await service.query(
      `INSERT INTO password_reset_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)
       ON CONFLICT (user_id) DO UPDATE SET token = $2, expires_at = $3, used = false`,
      [user.id, resetToken, expiresAt]
    );

    // In production, send email here. For dev, return token (remove in production)
    res.json({
      message: 'If an account exists, a reset link has been sent',
      code: 'PASSWORD_RESET_INITIATED',
      resetToken: process.env.NODE_ENV === 'development' ? resetToken : undefined,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message, code: 'INTERNAL_ERROR' });
  }
});

// Reset password
router.post('/reset-password', async (req, res) => {
  const schema = z.object({
    token: z.string().min(1),
    password: z.string().min(8),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Validation error', code: 'VALIDATION_ERROR' });
  }
  const { token, password } = parsed.data;

  try {
    const result = await service.query<{ id: string; user_id: string; used: boolean; expires_at: Date }>(
      'SELECT id, user_id, used, expires_at FROM password_reset_tokens WHERE token = $1',
      [token]
    );

    if (result.rows.length === 0) {
      return res.status(400).json({ error: 'Invalid or expired reset token', code: 'INVALID_RESET_TOKEN' });
    }

    const resetRecord = result.rows[0];
    if (resetRecord.used) {
      return res.status(400).json({ error: 'Reset token already used', code: 'RESET_TOKEN_USED' });
    }
    if (new Date(resetRecord.expires_at) < new Date()) {
      return res.status(400).json({ error: 'Reset token expired', code: 'RESET_TOKEN_EXPIRED' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    await service.query('UPDATE users SET password_hash = $1 WHERE id = $2', [passwordHash, resetRecord.user_id]);
    await service.query('UPDATE password_reset_tokens SET used = true WHERE id = $1', [resetRecord.id]);

    res.json({ message: 'Password reset successful', code: 'PASSWORD_RESET_SUCCESS' });
  } catch (err: any) {
    res.status(500).json({ error: err.message, code: 'INTERNAL_ERROR' });
  }
});

export default router;
