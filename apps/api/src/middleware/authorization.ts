import { Request, Response, NextFunction } from 'express';
import { pool } from '../lib/db';

export interface AuthorizedRequest extends Request {
  user?: { id: string; email: string; roles: string[] };
  requestId?: string;
  organizationId?: string;
  branchId?: string;
  departmentId?: string;
  warehouseId?: string;
}

export interface ResourceContext {
  organizationId?: string;
  branchId?: string;
  departmentId?: string;
  warehouseId?: string;
}

// Check if user has permission for a module/action on a resource scope
export async function checkModuleAccess(
  userId: string,
  module: string,
  action: 'view' | 'create' | 'edit' | 'delete' | 'approve',
  ctx: ResourceContext = {}
): Promise<boolean> {
  const conditions: string[] = [];
  const params: unknown[] = [userId, module];

  let paramIndex = 3;

  if (ctx.organizationId) {
    conditions.push(`organization_id = $${paramIndex}`);
    params.push(ctx.organizationId);
    paramIndex++;
  } else {
    conditions.push(`organization_id IS NULL`);
  }

  if (ctx.branchId) {
    conditions.push(`branch_id = $${paramIndex}`);
    params.push(ctx.branchId);
    paramIndex++;
  } else {
    conditions.push(`branch_id IS NULL`);
  }

  if (ctx.departmentId) {
    conditions.push(`department_id = $${paramIndex}`);
    params.push(ctx.departmentId);
    paramIndex++;
  } else {
    conditions.push(`department_id IS NULL`);
  }

  if (ctx.warehouseId) {
    conditions.push(`warehouse_id = $${paramIndex}`);
    params.push(ctx.warehouseId);
    paramIndex++;
  } else {
    conditions.push(`warehouse_id IS NULL`);
  }

  const actionColumn = `can_${action}`;
  conditions.push(`can_${action} = true`);
  conditions.push(`is_active = true`);

  const query = `
    SELECT 1 FROM module_access
    WHERE user_id = $1
      AND module = $2
      AND ${conditions.join(' AND ')}
    LIMIT 1
  `;

  const result = await pool.query(query, params);
  return result.rows.length > 0;
}

// Check approval limit for a user on a module
export async function checkApprovalLimit(
  userId: string,
  module: string,
  amount: number,
  currency: string = 'USD'
): Promise<boolean> {
  const result = await pool.query(
    `SELECT max_amount FROM approval_limits
     WHERE user_id = $1 AND module = $2 AND currency = $3 AND is_active = true`,
    [userId, module, currency]
  );

  if (result.rows.length === 0) {
    return false;
  }

  const maxAmount = parseFloat(result.rows[0].max_amount);
  return amount <= maxAmount;
}

// Middleware factory: enforce module access on a resource
export function requireModuleAccess(
  module: string,
  action: 'view' | 'create' | 'edit' | 'delete' | 'approve',
  getCtx: (req: AuthorizedRequest) => ResourceContext
) {
  return async (req: AuthorizedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized', code: 'UNAUTHORIZED', requestId: req.requestId });
    }

    const ctx = getCtx(req);

    try {
      const hasAccess = await checkModuleAccess(req.user.id, module, action, ctx);
      if (!hasAccess) {
        return res.status(403).json({
          error: `Insufficient permissions for ${action} on ${module}`,
          code: 'FORBIDDEN',
          requestId: req.requestId,
        });
      }
      next();
    } catch (err: any) {
      return res.status(500).json({ error: err.message || 'Internal Server Error', code: 'INTERNAL_ERROR', requestId: req.requestId });
    }
  };
}
