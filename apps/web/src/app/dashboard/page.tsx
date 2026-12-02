'use client';

import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';

const MODULES = [
  { key: 'vendors', label: 'Vendor Management', href: '/vendors', description: 'Manage vendors and procurement partners', roles: ['procurement_officer', 'erp_administrator'] },
  { key: 'purchase-orders', label: 'Purchase Orders', href: '/purchase-orders', description: 'Create and approve purchase orders', roles: ['procurement_officer', 'erp_administrator'] },
  { key: 'goods-receipts', label: 'Goods Receipts', href: '/goods-receipts', description: 'Receive goods against purchase orders', roles: ['warehouse_operator', 'erp_administrator'] },
  { key: 'stock-ledger', label: 'Stock Ledger', href: '/stock-ledger', description: 'Track inventory movements and adjustments', roles: ['warehouse_operator', 'erp_administrator'] },
  { key: 'sales-orders', label: 'Sales Orders', href: '/sales-orders', description: 'Create and manage sales orders', roles: ['sales_user', 'erp_administrator'] },
  { key: 'invoices', label: 'Invoices', href: '/invoices', description: 'Generate and track invoices', roles: ['sales_user', 'finance_officer', 'erp_administrator'] },
  { key: 'payments', label: 'Payments', href: '/payments', description: 'Record payments against invoices', roles: ['finance_officer', 'erp_administrator'] },
  { key: 'chart-of-accounts', label: 'Chart of Accounts', href: '/chart-of-accounts', description: 'Manage financial accounts', roles: ['finance_officer', 'erp_administrator'] },
  { key: 'approvals', label: 'Approvals', href: '/approvals', description: 'Review and approve transactions', roles: ['department_manager', 'erp_administrator'] },
];

export default function DashboardPage() {
  const { user, isLoading, isAuthenticated } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-blue"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-brand-navy">Access Denied</h1>
          <p className="mt-2 text-sm text-slate-600">Please sign in to access the dashboard.</p>
          <Link
            href="/login"
            className="mt-4 inline-block px-4 py-2 rounded-lg bg-brand-blue text-white font-medium hover:bg-blue-700 transition"
          >
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  const roles: string[] = user?.roles || [];
  const visibleModules = MODULES.filter(
    (module) => module.roles.length === 0 || roles.some((role) => module.roles.includes(role)),
  );

  return (
    <div className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-brand-navy">Executive Dashboard</h1>
        <p className="text-slate-600">Welcome back, {user?.first_name}. Select a module to begin.</p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {visibleModules.map((module) => (
          <Link
            key={module.key}
            href={module.href}
            className="group relative block rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-card"
          >
            <h2 className="text-lg font-semibold text-brand-navy">{module.label}</h2>
            <p className="mt-2 text-sm text-slate-500">{module.description}</p>
            <div className="mt-6 text-sm font-medium text-brand-blue">Open module →</div>
          </Link>
        ))}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-3 text-sm font-semibold text-brand-navy">Your Permissions</h2>
        <div className="flex flex-wrap gap-2">
          {roles.map((role) => (
            <span key={role} className="rounded bg-blue-50 px-2.5 py-1 text-xs font-medium text-brand-blue">
              {role}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
