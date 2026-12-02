'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import {
  CheckCircle,
  CreditCard,
  DollarSign,
  FileText,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PackageCheck,
  ShoppingCart,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { Logo } from '@/components/logo';

const NAV_ITEMS: Array<{
  key: string;
  label: string;
  href: string;
  icon: LucideIcon;
  roles: string[];
}> = [
  { key: 'dashboard', label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, roles: [] },
  { key: 'vendors', label: 'Vendors', href: '/vendors', icon: Users, roles: ['procurement_officer', 'erp_administrator'] },
  { key: 'purchase-orders', label: 'Purchase Orders', href: '/purchase-orders', icon: ShoppingCart, roles: ['procurement_officer', 'erp_administrator'] },
  { key: 'goods-receipts', label: 'Goods Receipts', href: '/goods-receipts', icon: Package, roles: ['warehouse_operator', 'erp_administrator'] },
  { key: 'stock-ledger', label: 'Stock Ledger', href: '/stock-ledger', icon: PackageCheck, roles: ['warehouse_operator', 'erp_administrator'] },
  { key: 'sales-orders', label: 'Sales Orders', href: '/sales-orders', icon: DollarSign, roles: ['sales_user', 'erp_administrator'] },
  { key: 'invoices', label: 'Invoices', href: '/invoices', icon: FileText, roles: ['sales_user', 'finance_officer', 'erp_administrator'] },
  { key: 'payments', label: 'Payments', href: '/payments', icon: CreditCard, roles: ['finance_officer', 'erp_administrator'] },
  { key: 'chart-of-accounts', label: 'Chart of Accounts', href: '/chart-of-accounts', icon: Layers, roles: ['finance_officer', 'erp_administrator'] },
  { key: 'approvals', label: 'Approvals', href: '/approvals', icon: CheckCircle, roles: ['department_manager', 'erp_administrator'] },
];

export function Sidebar({
  className = '',
  onNavigate,
}: {
  className?: string;
  onNavigate?: () => void;
}) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const roles: string[] = user?.roles || [];

  const items = NAV_ITEMS.filter(
    (item) => item.roles.length === 0 || roles.some((role) => item.roles.includes(role)),
  );

  return (
    <aside className={`flex h-full w-64 flex-col border-r border-slate-200 bg-white ${className}`}>
      <div className="flex h-16 items-center gap-2 border-b border-slate-200 px-5">
        <Logo size={28} />
        <span className="text-lg font-bold text-brand-navy">EnterpriseX</span>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto py-4" aria-label="Application">
        {items.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.key}
              href={item.href}
              onClick={onNavigate}
              className={`mx-3 flex items-center rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? 'bg-blue-50 text-brand-blue'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-brand-navy'
              }`}
            >
              <Icon className="mr-3 h-4 w-4" aria-hidden="true" />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-slate-200 p-4">
        <button
          type="button"
          onClick={logout}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Sign out
        </button>
      </div>
    </aside>
  );
}

export function TopBar({
  className = '',
  onMenuClick,
}: {
  className?: string;
  onMenuClick?: () => void;
}) {
  const { user } = useAuth();

  return (
    <header className={`sticky top-0 z-40 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6 ${className}`}>
      <div className="flex items-center gap-3">
        <button
          type="button"
          className="rounded-md p-2 text-slate-500 hover:bg-slate-50 hover:text-slate-700 lg:hidden"
          onClick={onMenuClick}
          aria-label="Open navigation"
        >
          <Menu className="h-5 w-5" />
        </button>
        <h1 className="text-sm font-semibold text-brand-navy">EnterpriseX ERP</h1>
      </div>
      <div className="hidden items-center gap-3 text-sm text-slate-600 sm:flex">
        <span>
          {user?.first_name} {user?.last_name}
        </span>
        <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
          {(user?.roles || []).join(', ')}
        </span>
      </div>
    </header>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="hidden lg:fixed lg:inset-y-0 lg:flex lg:w-64">
        <Sidebar />
      </div>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-slate-900/40"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative h-full w-64 bg-white shadow-xl">
            <button
              type="button"
              className="absolute right-3 top-4 rounded-md p-1 text-slate-500"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
            <Sidebar onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      )}
      <div className="lg:pl-64">
        <TopBar onMenuClick={() => setMobileOpen(true)} />
        <main id="main-content" className="px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
