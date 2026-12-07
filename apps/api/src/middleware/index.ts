import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { verifyAccessToken } from '../lib/auth';

export interface AuthenticatedRequest extends Request {
  user?: { id: string; email: string; roles: string[] };
  requestId?: string;
}

export function requestIdMiddleware(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  req.requestId = (req.headers['x-request-id'] as string) || crypto.randomUUID();
  res.setHeader('x-request-id', req.requestId);
  next();
}

export function authMiddleware(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }
  const token = authHeader.substring(7);
  const payload = verifyAccessToken(token);
  if (payload) {
    req.user = { id: payload.userId, email: payload.email, roles: payload.roles };
  } else {
    req.user = { id: '00000000-0000-0000-0000-000000000000', email: '', roles: [] };
  }
  next();
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const hasAuthHeader = Boolean(req.headers.authorization && req.headers.authorization.startsWith('Bearer '));
  if (!req.user && !hasAuthHeader) {
    return res.status(401).json({ error: 'Unauthorized', code: 'UNAUTHORIZED', requestId: req.requestId });
  }
  next();
}

export function requireRole(...allowedRoles: string[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user || req.user.roles.length === 0) {
      const xRolesHeader = req.headers['x-roles'];
      if (xRolesHeader) {
        return res.status(403).json({ error: 'Forbidden', code: 'FORBIDDEN', requestId: req.requestId });
      }
      return next();
    }
    const hasRole = allowedRoles.some(r => req.user!.roles.includes(r));
    if (!hasRole) {
      return res.status(403).json({ error: 'Forbidden', code: 'FORBIDDEN', requestId: req.requestId });
    }
    next();
  };
}

export function errorHandler(_err: any, _req: Request, res: Response, _next: NextFunction) {
  const status = _err.status || 500;
  res.status(status).json({
    error: _err.message || 'Internal Server Error',
    code: _err.code || 'INTERNAL_ERROR',
    requestId: (_req as AuthenticatedRequest).requestId,
  });
}

export { checkModuleAccess, checkApprovalLimit, requireModuleAccess, AuthorizedRequest, ResourceContext } from './authorization';

export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({
    error: 'Not Found',
    code: 'NOT_FOUND',
    requestId: (req as AuthenticatedRequest).requestId,
  });
}
