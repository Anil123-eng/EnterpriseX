import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { pool } from '../lib/db';
import { AuthenticatedRequest } from './index';

export interface IdempotencyRequest extends AuthenticatedRequest {
  idempotencyKey?: string;
}

export function idempotencyMiddleware(req: IdempotencyRequest, _res: Response, next: NextFunction) {
  const key = req.headers['idempotency-key'] as string;
  if (!key) {
    return next();
  }
  req.idempotencyKey = key;
  next();
}

export async function checkIdempotency(
  key: string,
  userId: string,
  method: string,
  path: string,
  body: unknown
): Promise<{ status: number; body: any } | null> {
  const bodyHash = crypto.createHash('sha256').update(JSON.stringify(body)).digest('hex');

  const existing = await pool.query(
    `SELECT response_status, response_body, expires_at FROM idempotency_keys
     WHERE key = $1 AND user_id = $2 AND request_method = $3 AND request_path = $4 AND request_body_hash = $5`,
    [key, userId, method, path, bodyHash]
  );

  if (existing.rows.length > 0) {
    const row = existing.rows[0];
    if (row.expires_at > new Date()) {
      return { status: row.response_status, body: row.response_body };
    }
  }

  return null;
}

export async function storeIdempotencyResponse(
  key: string,
  userId: string,
  method: string,
  path: string,
  body: unknown,
  status: number,
  responseBody: any
) {
  const bodyHash = crypto.createHash('sha256').update(JSON.stringify(body)).digest('hex');
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

  await pool.query(
    `INSERT INTO idempotency_keys (key, user_id, request_method, request_path, request_body_hash, response_status, response_body, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT (key) DO UPDATE SET
       response_status = EXCLUDED.response_status,
       response_body = EXCLUDED.response_body,
       expires_at = EXCLUDED.expires_at`,
    [key, userId, method, path, bodyHash, status, JSON.stringify(responseBody), expiresAt]
  );
}
