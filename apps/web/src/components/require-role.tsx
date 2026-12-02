"use client";

import { useAuth } from '@/lib/auth-context';

interface RequireRoleProps {
  roles: string[];
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

export function RequireRole({ roles, fallback, children }: RequireRoleProps) {
  const { user } = useAuth();

  if (!user) {
    return fallback || <div className="p-8 text-center">Loading...</div>;
  }

  const hasRole = roles.some(r => user.roles.includes(r));
  if (!hasRole) {
    return fallback || (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-gray-900">403 Forbidden</h1>
          <p className="mt-4 text-gray-600">You do not have permission to access this module.</p>
          <p className="text-sm text-gray-500 mt-2">Required roles: {roles.join(', ')}</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
