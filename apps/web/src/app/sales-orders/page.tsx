"use client";

import { FormEvent, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { apiFetch } from '@/lib/api-client';

const LineSchema = z.object({
  lineNumber: z.number().int().positive('Line number must be positive'),
  productSku: z.string().min(1, 'Product SKU is required'),
  productName: z.string().min(1, 'Product name is required'),
  quantity: z.number().int().positive('Quantity must be positive'),
  unitPrice: z.number().nonnegative('Unit price must not be negative'),
});

const SOFormSchema = z.object({
  customerName: z.string().min(1, 'Customer name is required'),
  customerEmail: z.string().email('Invalid email address').optional().or(z.literal('')),
  lines: z.array(LineSchema).min(1, 'At least one line item is required'),
});

type SOFormValues = z.infer<typeof SOFormSchema>;

interface SalesOrder {
  id: string;
  so_number: string;
  customer_name: string;
  customer_email: string;
  status: string;
  total_amount: number;
  currency: string;
  created_by: string;
  approved_by: string;
  approved_at: string;
  created_at: string;
}

function emptyLines(): SOFormValues['lines'] {
  return [
    { lineNumber: 1, productSku: '', productName: '', quantity: 1, unitPrice: 0 },
  ];
}

function emptyForm(): SOFormValues {
  return { customerName: '', customerEmail: '', lines: emptyLines() };
}

export default function SalesOrdersPage() {
  const queryClient = useQueryClient();
  const [formMode, setFormMode] = useState<'list' | 'create'>('list');
  const [formValues, setFormValues] = useState<SOFormValues>(emptyForm());
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  const { data, isLoading, error } = useQuery<{ data: SalesOrder[] } | null>({
    queryKey: ['sales-orders'],
    queryFn: async () => apiFetch('/sales-orders'),
  });

  const createMutation = useMutation({
    mutationFn: async (values: SOFormValues) => {
      const total = values.lines.reduce((sum, l) => sum + l.quantity * l.unitPrice, 0);
      return apiFetch('/sales-orders', {
        method: 'POST',
        body: {
          customerName: values.customerName,
          customerEmail: values.customerEmail || undefined,
          lines: values.lines.map((l, i) => ({
            lineNumber: i + 1,
            productSku: l.productSku,
            productName: l.productName,
            quantity: l.quantity,
            unitPrice: l.unitPrice,
          })),
          totalAmount: total,
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales-orders'] });
      setFormMode('list');
      setFormValues(emptyForm());
      setFormErrors({});
      setSubmitError(null);
    },
    onError: (err: Error) => {
      setSubmitError(err.message || 'Failed to create sales order');
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const parsed = SOFormSchema.safeParse(formValues);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      parsed.error.flatten().fieldErrors &&
        Object.entries(parsed.error.flatten().fieldErrors).forEach(([key, val]) => {
          fieldErrors[key] = val?.[0] || 'Invalid value';
        });
      setFormErrors(fieldErrors);
      return;
    }

    createMutation.mutate(parsed.data);
  };

  const addLine = () => {
    setFormValues({
      ...formValues,
      lines: [...formValues.lines, { lineNumber: formValues.lines.length + 1, productSku: '', productName: '', quantity: 1, unitPrice: 0 }],
    });
  };

  const removeLine = (index: number) => {
    if (formValues.lines.length <= 1) return;
    setFormValues({
      ...formValues,
      lines: formValues.lines.filter((_, i) => i !== index).map((l, i) => ({ ...l, lineNumber: i + 1 })),
    });
  };

  const updateLine = (index: number, field: keyof SOFormValues['lines'][number], value: string | number) => {
    const lines = [...formValues.lines];
    lines[index] = { ...lines[index], [field]: value };
    setFormValues({ ...formValues, lines });
  };

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto py-6">
        <div className="flex items-center justify-center py-10">Loading sales orders...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-4xl mx-auto py-6 text-center text-red-600">
        Unable to load sales orders. Please try again later.
      </div>
    );
  }

  const sos = data?.data || [];

  return (
    <div className="max-w-6xl mx-auto py-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-brand-navy">Sales Orders</h1>
          <p className="text-slate-600">Create and track sales orders for customers.</p>
        </div>
        <button
          onClick={() => setFormMode('create')}
          className="px-4 py-2 bg-brand-blue text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
          disabled={createMutation.isPending}
        >
          {createMutation.isPending ? 'Creating...' : 'Create SO'}
        </button>
      </div>

      {formMode === 'create' && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <h2 className="text-lg font-semibold text-brand-navy mb-4">Create Sales Order</h2>
          <form onSubmit={handleSubmit} className="space-y-4 max-w-2xl">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Customer Name *</label>
              <input
                type="text"
                value={formValues.customerName}
                onChange={(e) => setFormValues({ ...formValues, customerName: e.target.value })}
                className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-brand-blue focus:border-transparent ${
                  formErrors.customerName ? 'border-red-500' : 'border-slate-300'
                }`}
                placeholder="Customer name"
              />
              {formErrors.customerName && <p className="mt-1 text-xs text-red-600">{formErrors.customerName}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Customer Email</label>
              <input
                type="email"
                value={formValues.customerEmail}
                onChange={(e) => setFormValues({ ...formValues, customerEmail: e.target.value })}
                className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-brand-blue focus:border-transparent ${
                  formErrors.customerEmail ? 'border-red-500' : 'border-slate-300'
                }`}
                placeholder="customer@example.com"
              />
              {formErrors.customerEmail && <p className="mt-1 text-xs text-red-600">{formErrors.customerEmail}</p>}
            </div>

            <div className="mt-6 border-t border-slate-200 pt-4">
              <h3 className="text-sm font-semibold text-slate-700 mb-3">Line Items</h3>
              {formValues.lines.map((line, index) => (
                <div key={line.lineNumber} className="grid grid-cols-12 gap-4 mb-3 items-end">
                  <div className="col-span-3">
                    <label className="text-xs font-medium text-slate-500">SKU</label>
                    <input
                      value={line.productSku}
                      onChange={(e) => updateLine(index, 'productSku', e.target.value)}
                      className="w-full px-2 py-2 border border-slate-300 rounded-md text-sm"
                    />
                  </div>
                  <div className="col-span-4">
                    <label className="text-xs font-medium text-slate-500">Product Name</label>
                    <input
                      value={line.productName}
                      onChange={(e) => updateLine(index, 'productName', e.target.value)}
                      className="w-full px-2 py-2 border border-slate-300 rounded-md text-sm"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="text-xs font-medium text-slate-500">Qty</label>
                    <input
                      type="number"
                      value={line.quantity}
                      onChange={(e) => updateLine(index, 'quantity', parseInt(e.target.value) || 0)}
                      className="w-full px-2 py-2 border border-slate-300 rounded-md text-sm"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="text-xs font-medium text-slate-500">Unit Price</label>
                    <input
                      type="number"
                      step="0.01"
                      value={line.unitPrice}
                      onChange={(e) => updateLine(index, 'unitPrice', parseFloat(e.target.value) || 0)}
                      className="w-full px-2 py-2 border border-slate-300 rounded-md text-sm"
                    />
                  </div>
                  <div className="col-span-1">
                    <button
                      type="button"
                      onClick={() => removeLine(index)}
                      className="px-3 py-2 text-red-600 hover:text-red-800"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={addLine}
                className="px-4 py-2 text-brand-blue hover:text-blue-700 text-sm font-medium"
              >
                + Add line item
              </button>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-200 flex justify-between items-center">
              <span className="text-sm font-medium text-slate-600">Total:</span>
              <span className="text-lg font-bold text-brand-navy">
                ${formValues.lines.reduce((sum, l) => sum + l.quantity * l.unitPrice, 0).toFixed(2)}
              </span>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setFormMode('list')}
                className="px-4 py-2 border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-brand-blue text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
                disabled={createMutation.isPending}
              >
                {createMutation.isPending ? 'Creating...' : 'Create Sales Order'}
              </button>
            </div>

            {submitError && (
              <div className="mt-4 p-3 bg-red-50 border border-red-100 rounded-md text-sm text-red-700">
                {submitError}
              </div>
            )}
          </form>
        </div>
      )}

      <div className="bg-white overflow-hidden rounded-xl border border-slate-200 shadow-sm">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">SO Number</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Customer</th>
              <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wider">Total</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Status</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-slate-200">
            {sos.length > 0 ? (
              sos.map((so) => (
                <tr key={so.id} className="hover:bg-slate-50">
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-brand-navy font-medium">{so.so_number}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">{so.customer_name}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm text-slate-500">${so.total_amount.toFixed(2)}</td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                      so.status === 'approved' ? 'bg-green-100 text-green-800' :
                      so.status === 'submitted' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-slate-100 text-slate-600'
                    }`}>
                      {so.status}
                    </span>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={4} className="px-6 py-8 text-center text-slate-500">
                  No sales orders found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
