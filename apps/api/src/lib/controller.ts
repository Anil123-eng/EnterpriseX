import { Request, Response } from 'express';
import { z } from 'zod';
import { BaseService } from '../services/base.service';
import { pool } from '../lib/db';
import { AuthenticatedRequest } from '../middleware';

export const PaginationSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});

export function paginateResponse<T>(result: { data: T[]; total: number; page: number; limit: number; totalPages: number }) {
  return {
    data: result.data,
    meta: {
      total: result.total,
      page: result.page,
      limit: result.limit,
      totalPages: result.totalPages,
    },
  };
}

export function handleError(res: Response, err: any, requestId?: string) {
  const status = err.status || 500;
  res.status(status).json({
    error: err.message || 'Internal Server Error',
    code: err.code || 'INTERNAL_ERROR',
    requestId,
  });
}
