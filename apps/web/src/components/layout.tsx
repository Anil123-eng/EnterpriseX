import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';

const NAV_ITEMS = [
  { key: 'dashboard', label: 'Dashboard', href: '/dashboard', icon: 'Dashboard', roles: [] },
  { key: 'vendors', label: 'Vendors', href: '/vendors', icon: 'Users', roles: ['procurement_officer', 'erp_administrator'] },
  { key: 'purchase-orders', label: 'Purchase Orders', href: '/purchase-orders', icon: 'ShoppingCart', roles: ['procurement_officer', 'erp_administrator'] },
  { key: 'goods-receipts', label: 'Goods Receipts', href: '/goods-receipts', icon: 'Package', roles: ['warehouse_operator', 'erp_administrator'] },
  { key: 'stock-ledger', label: 'Stock Ledger', href: '/stock-ledger', icon: 'PackageCheck', roles: ['warehouse_operator', 'erp_administrator'] },
  { key: 'sales-orders', label: 'Sales Orders', href: '/sales-orders', icon: 'DollarSign', roles: ['sales_user', 'erp_administrator'] },
  { key: 'invoices', label: 'Invoices', href: '/invoices', icon: 'FileText', roles: ['sales_user', 'finance_officer', 'erp_administrator'] },
  { key: 'payments', label: 'Payments', href: '/payments', icon: 'CreditCard', roles: ['finance_officer', 'erp_administrator'] },
  { key: 'chart-of-accounts', label: 'Chart of Accounts', href: '/chart-of-accounts', icon: 'Layers', roles: ['finance_officer', 'erp_administrator'] },
  { key: 'approvals', label: 'Approvals', href: '/approvals', icon: 'CheckCircle', roles: ['department_manager', 'erp_administrator'] },
];

export function Sidebar({ className = '' }: { className?: string }) {
  const { user, logout } = useAuth();
  const roles = user?.roles || [];

  return (
    <aside className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-gray-200 ${className}`}>
      <div className="flex h-16 items-center justify-between px-6 border-b border-gray-200">
        <span className="font-bold text-indigo-600 text-xl">EnterpriseX</span>
      </div>
      <nav className="mt-6 space-y-1">
        {NAV_ITEMS.filter(item => item.roles.length === 0 || roles.some(r => item.roles.includes(r))).map((item) => (
          <Link
            key={item.key}
            href={item.href}
            className="flex items-center px-6 py-3 text-sm font-medium transition-colors rounded-l-md border-l-3 border-transparent text-gray-600 hover:bg-indigo-50 hover:text-indigo-600"
          >
            <span className="mr-3">{item.icon}</span>
            {item.label}
          </Link>
        ))}
      </nav>
      <div className="absolute bottom-0 left-0 w-full p-4 border-t border-gray-200">
        <button
          onClick={logout}
          className="flex w-full items-center gap-2 px-4 py-2 text-sm text-red-600 hover:text-red-800"
        >
          <span>SignOut</span>
          Sign out
        </button>
      </div>
    </aside>
  );
}

export function TopBar({ className = '' }: { className?: string }) {
  const { user } = useAuth();

  return (
    <header className={`sticky top-0 z-40 flex h-16 items-center justify-between px-6 border-b border-gray-200 bg-white ${className}`}>
      <div className="flex items-center gap-4">
        <button className="-mr-2 flex items-center justify-center p-2 rounded-md text-gray-400 hover:text-gray-600">
          <span>Menu</span>
        </button>
        <h1 className="text-sm font-semibold text-gray-900">EnterpriseX ERP</h1>
      </div>
      <div className="flex items-center gap-4">
        <div className="hidden sm:flex items-center gap-4 text-sm text-gray-600">
          <span>{user?.first_name} {user?.last_name}</span>
          <span className="px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-700">
            {(user?.roles || []).join(', ')}
          </span>
        </div>
      </div>
    </header>
  );
}
