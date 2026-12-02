export default function InvoicesPage() {
  return (
    <div className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-brand-navy">Invoices</h1>
        <button type="button" className="rounded-lg bg-brand-blue px-4 py-2 text-white hover:bg-blue-700 transition">
          Create Invoice
        </button>
      </div>
      <div className="bg-white overflow-hidden shadow sm:rounded-lg border border-slate-200">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Invoice Number</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Type</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Total</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Status</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-slate-200">
            <tr>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-brand-navy">INV-001</td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">Sales</td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">$0.00</td>
              <td className="px-6 py-4 whitespace-nowrap"><span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-yellow-100 text-yellow-800">Draft</span></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
