export default function ChartOfAccountsPage() {
  return (
    <div className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-bold text-brand-navy mb-6">Chart of Accounts</h1>
      <div className="bg-white overflow-hidden shadow sm:rounded-lg border border-slate-200">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Code</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Name</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Type</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-slate-200">
            <tr>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-brand-navy">1000</td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">Cash</td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">Asset</td>
            </tr>
            <tr>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-brand-navy">1100</td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">Accounts Receivable</td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">Asset</td>
            </tr>
            <tr>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-brand-navy">1200</td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">Inventory</td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">Asset</td>
            </tr>
            <tr>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-brand-navy">2000</td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">Accounts Payable</td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">Liability</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
