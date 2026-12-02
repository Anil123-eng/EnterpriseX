'use client';

import { FormEvent, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { VendorSchema, type VendorFormValues } from '@/lib/validations';
import { apiFetch } from '@/lib/api-client';

interface Vendor {
  id: string;
  name: string;
  contact_name: string;
  email: string;
  phone: string;
  address: string;
  tax_id: string;
  payment_terms_days: number;
  is_active: boolean;
  created_at: string;
}

function emptyVendor(): VendorFormValues {
  return {
    name: '',
    contactName: '',
    email: '',
    phone: '',
    address: '',
    taxId: '',
    paymentTermsDays: 30,
  };
}

export default function VendorsPage() {
  const queryClient = useQueryClient();
  const [formMode, setFormMode] = useState<'list' | 'create'>('list');
  const [formValues, setFormValues] = useState<VendorFormValues>(emptyVendor());
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  const { data, isLoading, error } = useQuery<{ data: Vendor[] } | null>({
    queryKey: ['vendors'],
    queryFn: async () => apiFetch('/vendors'),
  });

  const createMutation = useMutation({
    mutationFn: async (values: VendorFormValues) => {
      return apiFetch('/vendors', {
        method: 'POST',
        body: {
          name: values.name,
          contact_name: values.contactName || undefined,
          email: values.email || undefined,
          phone: values.phone || undefined,
          address: values.address || undefined,
          tax_id: values.taxId || undefined,
          payment_terms_days: values.paymentTermsDays,
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendors'] });
      setFormMode('list');
      setFormValues(emptyVendor());
      setFormErrors({});
      setSubmitError(null);
    },
    onError: (err: Error) => {
      setSubmitError(err.message || 'Failed to create vendor');
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const parsed = VendorSchema.safeParse(formValues);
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

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto py-6">
        <div className="flex items-center justify-center py-10">Loading vendors...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-4xl mx-auto py-6 text-center text-red-600">
        Unable to load vendors. Please try again later.
      </div>
    );
  }

  const vendors = data?.data || [];

  return (
    <div className="max-w-6xl mx-auto py-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-brand-navy">Vendor Management</h1>
          <p className="text-slate-600">Manage procurement vendors and suppliers.</p>
        </div>
        <button
          onClick={() => setFormMode('create')}
          className="px-4 py-2 bg-brand-blue text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
          disabled={createMutation.isPending}
        >
          {createMutation.isPending ? 'Creating...' : 'Add Vendor'}
        </button>
      </div>

      {formMode === 'create' && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <h2 className="text-lg font-semibold text-brand-navy mb-4">Create Vendor</h2>
          <form onSubmit={handleSubmit} className="space-y-4 max-w-md">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Vendor Name *</label>
              <input
                type="text"
                value={formValues.name}
                onChange={(e) => setFormValues({ ...formValues, name: e.target.value })}
                className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-brand-blue focus:border-transparent ${
                  formErrors.name ? 'border-red-500' : 'border-slate-300'
                }`}
                placeholder="Vendor name"
              />
              {formErrors.name && <p className="mt-1 text-xs text-red-600">{formErrors.name}</p>}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Contact Name</label>
                <input
                  type="text"
                  value={formValues.contactName}
                  onChange={(e) => setFormValues({ ...formValues, contactName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md focus:ring-2 focus:ring-brand-blue focus:border-transparent"
                  placeholder="Contact person"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  value={formValues.email}
                  onChange={(e) => setFormValues({ ...formValues, email: e.target.value })}
                  className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-brand-blue focus:border-transparent ${
                    formErrors.email ? 'border-red-500' : 'border-slate-300'
                  }`}
                  placeholder="email@vendor.com"
                />
                {formErrors.email && <p className="mt-1 text-xs text-red-600">{formErrors.email}</p>}
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Phone</label>
              <input
                type="text"
                value={formValues.phone}
                onChange={(e) => setFormValues({ ...formValues, phone: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-md focus:ring-2 focus:ring-brand-blue focus:border-transparent"
                placeholder="+1-555-0000"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Payment Terms (Days)</label>
                <input
                  type="number"
                  value={formValues.paymentTermsDays}
                  onChange={(e) => setFormValues({ ...formValues, paymentTermsDays: parseInt(e.target.value) || 30 })}
                  className={`w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-brand-blue focus:border-transparent ${
                    formErrors.paymentTermsDays ? 'border-red-500' : 'border-slate-300'
                  }`}
                  placeholder="30"
                />
                {formErrors.paymentTermsDays && (
                  <p className="mt-1 text-xs text-red-600">{formErrors.paymentTermsDays}</p>
                )}
              </div>
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() => setFormMode('list')}
                  className="px-4 py-2 border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50"
                >
                  Cancel
                </button>
              </div>
            </div>
            <div className="pt-4 flex justify-end">
              <button
                type="submit"
                className="px-4 py-2 bg-brand-blue text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
                disabled={createMutation.isPending}
              >
                {createMutation.isPending ? 'Creating...' : 'Create Vendor'}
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
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Name</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Contact</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Email</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Payment Terms</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Status</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-slate-200">
            {vendors.length > 0 ? (
              vendors.map((vendor) => (
                <tr key={vendor.id} className="hover:bg-slate-50">
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-brand-navy">{vendor.name}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">{vendor.contact_name || '—'}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">{vendor.email || '—'}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">{vendor.payment_terms_days} days</td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                      vendor.is_active ? 'bg-green-100 text-green-800' : 'bg-slate-100 text-slate-600'
                    }`}>
                      {vendor.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={5} className="px-6 py-8 text-center text-slate-500">
                  No vendors found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 text-sm text-slate-500">
          Showing {vendors.length} vendor(s)
        </div>
      </div>
    </div>
  );
}
