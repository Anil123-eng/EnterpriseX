'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '@/lib/auth-context';
import { queryClient } from '@/lib/query-client';
import { AppShell } from '@/components/layout';

const PUBLIC_PATHS = new Set(['/', '/login', '/register', '/forgot-password', '/reset-password']);

export function AuthClientLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <AuthProvider>
      <QueryClientProvider client={queryClient}>
        <RouteShell>{children}</RouteShell>
      </QueryClientProvider>
    </AuthProvider>
  );
}

function RouteShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isPublic = PUBLIC_PATHS.has(pathname);

  if (isPublic) {
    return <>{children}</>;
  }

  return <AppShell>{children}</AppShell>;
}
