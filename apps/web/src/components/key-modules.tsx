"use client";

import Link from 'next/link';
import {
  ShoppingCart,
  Package,
  DollarSign,
  CreditCard,
  RefreshCw,
  ExternalLink,
} from 'lucide-react';

const MODULES = [
  {
    label: 'Procurement',
    description: 'Manage purchases and vendors efficiently.',
    href: '/purchase-orders',
    icon: ShoppingCart,
    color: 'bg-blue-100 text-blue-600 border-blue-200',
  },
  {
    label: 'Inventory',
    description: 'Track stock and manage inventory.',
    href: '/stock-ledger',
    icon: Package,
    color: 'bg-indigo-100 text-indigo-600 border-indigo-200',
  },
  {
    label: 'Sales',
    description: 'Process orders and grow your business.',
    href: '/sales-orders',
    icon: DollarSign,
    color: 'bg-emerald-100 text-emerald-600 border-emerald-200',
  },
  {
    label: 'Finance',
    description: 'Handle accounts and financial transactions.',
    href: '/chart-of-accounts',
    icon: CreditCard,
    color: 'bg-amber-100 text-amber-600 border-amber-200',
  },
];

export function KeyModules() {
  return (
    <section id="modules" className="py-24 bg-slate-50/50 border-y border-gray-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-brand-navy tracking-tight">
            Key Modules
          </h2>
          <p className="mt-4 text-gray-600">
            Everything you need to run your business, in one connected platform.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {MODULES.map((module) => (
            <Link
              key={module.label}
              href={module.href}
              className="group block"
            >
              <div className="p-6 bg-white rounded-2xl border border-gray-200 shadow-sm hover:shadow-md transition-all hover:border-brand-blue/50">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-4 ${module.color}`}>
                  <module.icon className="h-5 w-5" />
                </div>
                <h3 className="text-lg font-semibold text-brand-navy mb-2">{module.label}</h3>
                <p className="text-sm text-gray-600 leading-relaxed mb-6">{module.description}</p>
                <div className="flex items-center justify-between pt-4 border-t border-gray-100">
                  <span className="text-xs font-semibold text-brand-blue flex items-center gap-1">
                    Explore module
                    <ExternalLink className="w-3 h-3" />
                  </span>
                  <div className="w-8 h-8 rounded-full flex items-center justify-center text-brand-blue bg-blue-50 group-hover:bg-brand-blue group-hover:text-white transition-colors">
                    <RefreshCw className="w-4 h-4" />
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

export default KeyModules;
