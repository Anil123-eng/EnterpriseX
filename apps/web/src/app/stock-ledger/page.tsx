export default function StockLedgerPage() {
  return (
    <div className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-bold text-brand-navy mb-6">Stock Ledger</h1>
      <div className="bg-white overflow-hidden shadow sm:rounded-lg border border-slate-200">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">SKU</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Product</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Movement</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Quantity</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Date</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-slate-200">
            <tr>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-brand-navy">SKU-001</td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">Product A</td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">receipt</td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">0</td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">—</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
