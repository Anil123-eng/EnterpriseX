'use client';

import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import { CreditCard, DollarSign, ExternalLink, Package, ShoppingCart } from 'lucide-react';

const MODULES: Array<{
  label: string;
  description: string;
  href: string;
  icon: LucideIcon;
  color: string;
  gradient: string;
}> = [
  {
    label: 'Procurement',
    description: 'Manage vendors, purchase orders, and goods receipts.',
    href: '/purchase-orders',
    icon: ShoppingCart,
    color: 'bg-blue-50 border-blue-200 text-blue-600',
    gradient: 'from-blue-400 to-blue-600',
  },
  {
    label: 'Inventory',
    description: 'Track stock levels, movements, and ledger entries.',
    href: '/stock-ledger',
    icon: Package,
    color: 'bg-indigo-50 border-indigo-200 text-indigo-600',
    gradient: 'from-indigo-400 to-indigo-600',
  },
  {
    label: 'Sales',
    description: 'Process orders, invoices, and customer payments.',
    href: '/sales-orders',
    icon: DollarSign,
    color: 'bg-emerald-50 border-emerald-200 text-emerald-600',
    gradient: 'from-emerald-400 to-emerald-600',
  },
  {
    label: 'Finance',
    description: 'Chart of accounts, journal entries, and financial reporting.',
    href: '/chart-of-accounts',
    icon: CreditCard,
    color: 'bg-amber-50 border-amber-200 text-amber-600',
    gradient: 'from-amber-400 to-amber-600',
  },
];

export function KeyModules() {
  return (
    <section id="modules" className="scroll-mt-24 border-y border-slate-200 bg-slate-50 py-20 sm:py-28 lg:py-32" aria-labelledby="modules-heading">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-16 text-center sm:mb-24">
          <h2 id="modules-heading" className="text-3xl font-extrabold tracking-tight text-brand-navy sm:text-4xl lg:text-5xl">
            Key Modules
          </h2>
          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
            Everything you need to run your business, in one connected platform.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {MODULES.map((module) => (
            <Link key={module.label} href={module.href} className="group block h-full">
              <article className="card h-full">
                <div className={`mb-6 flex h-12 w-12 items-center justify-center rounded-xl ${module.color}`}>
                  <module.icon className="h-6 w-6" />
                </div>
                <h3 className="mb-3 text-lg font-semibold text-brand-navy group-hover:text-brand-blue transition-colors duration-300">
                  {module.label}
                </h3>
                <p className="mb-8 flex-1 text-sm leading-relaxed text-slate-600">
                  {module.description}
                </p>
                <div className="flex items-center justify-between border-t border-slate-100 pt-5">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-blue group-hover:underline decoration-brand-blue/30 underline-offset-4">
                    Explore module
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </span>
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-blue/5 text-brand-blue transition-all duration-300 group-hover:bg-brand-blue group-hover:text-white group-hover:scale-110">
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                  </div>
                </div>
              </article>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
