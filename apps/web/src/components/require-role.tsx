'use client';

import type { ReactNode } from 'react';
import { useAuth } from '@/lib/auth-context';

interface RequireRoleProps {
  roles: string[];
  fallback?: ReactNode;
  children: ReactNode;
}

export function RequireRole({ roles, fallback, children }: RequireRoleProps) {
  const { user } = useAuth();

  if (!user) {
    return fallback || <div className="p-8 text-center">Loading...</div>;
  }

  const hasRole = roles.some((role) => user.roles.includes(role));
  if (!hasRole) {
    return (
      fallback || (
        <div className="flex min-h-[50vh] items-center justify-center">
          <div className="text-center">
            <h1 className="text-3xl font-bold text-brand-navy">403 Forbidden</h1>
            <p className="mt-4 text-slate-600">You do not have permission to access this module.</p>
            <p className="mt-2 text-sm text-slate-500">Required roles: {roles.join(', ')}</p>
          </div>
        </div>
      )
    );
  }

  return <>{children}</>;
}
