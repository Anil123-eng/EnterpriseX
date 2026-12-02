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
  const { user } = useAuth();
  const roles = user?.roles || [];

  const visibleModules = MODULES.filter(m => m.roles.length === 0 || roles.some(r => m.roles.includes(r)));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Executive Dashboard</h1>
        <p className="text-gray-600">Welcome back, {user?.first_name}. Select a module to begin.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {visibleModules.map((module) => (
          <Link
            key={module.key}
            href={module.href}
            className="group relative block bg-white p-6 rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-all"
          >
            <div className="absolute top-0 right-0 p-2 opacity-0 group-hover:opacity-100 transition-opacity">
              <span className="text-xs font-medium text-gray-400 bg-gray-100 px-2 py-0.5 rounded">
                {module.roles.join(', ')}
              </span>
            </div>
            <h3 className="text-lg font-semibold text-gray-900">{module.label}</h3>
            <p className="mt-2 text-sm text-gray-500">{module.description}</p>
            <div className="mt-6 flex items-center text-indigo-600 text-sm font-medium">
              Open module <span>→</span>
            </div>
          </Link>
        ))}
      </div>

      <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
        <h3 className="text-sm font-semibold text-gray-900 mb-3">Your Permissions</h3>
        <div className="flex flex-wrap gap-2">
          {roles.map((role) => (
            <span key={role} className="px-2.5 py-1 rounded text-xs font-medium bg-indigo-100 text-indigo-700">
              {role}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
