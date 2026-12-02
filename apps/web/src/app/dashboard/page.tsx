import { useAuth } from '@/lib/auth-context';

export default function DashboardPage() {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex">
              <div className="flex-shrink-0 flex items-center">
                <span className="font-bold text-xl text-indigo-600">EnterpriseX ERP</span>
              </div>
            </div>
            <div className="hidden sm:ml-6 sm:flex sm:items-center space-x-4">
              <a href="/dashboard" className="text-gray-600 hover:text-indigo-500">Dashboard</a>
              <a href="/vendors" className="text-gray-600 hover:text-indigo-500">Vendors</a>
              <a href="/purchase-orders" className="text-gray-600 hover:text-indigo-500">Purchase Orders</a>
              <a href="/sales-orders" className="text-gray-600 hover:text-indigo-500">Sales Orders</a>
              <a href="/invoices" className="text-gray-600 hover:text-indigo-500">Invoices</a>
            </div>
            <div className="hidden sm:ml-6 sm:flex sm:items-center">
              <button
                onClick={logout}
                className="text-gray-600 hover:text-indigo-500"
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      </nav>
      <main className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-6">Dashboard</h1>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white p-6 rounded-lg shadow border">
            <h3 className="text-sm font-medium text-gray-500 mb-2">Total Revenue</h3>
            <p className="text-2xl font-bold text-gray-900">$0.00</p>
          </div>
          <div className="bg-white p-6 rounded-lg shadow border">
            <h3 className="text-sm font-medium text-gray-500 mb-2">Active Vendors</h3>
            <p className="text-2xl font-bold text-gray-900">0</p>
          </div>
          <div className="bg-white p-6 rounded-lg shadow border">
            <h3 className="text-sm font-medium text-gray-500 mb-2">Pending Approvals</h3>
            <p className="text-2xl font-bold text-gray-900">0</p>
          </div>
        </div>
        <div className="mt-8 bg-white p-6 rounded-lg shadow border">
          <h3 className="text-sm font-medium text-gray-500 mb-4">Welcome, {user?.first_name || 'User'}</h3>
          <p className="text-gray-600">Roles: {(user?.roles || []).join(', ')}</p>
        </div>
      </main>
    </div>
  );
}
