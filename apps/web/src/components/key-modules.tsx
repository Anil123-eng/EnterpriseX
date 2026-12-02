'use client';

import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import { CreditCard, DollarSign, ExternalLink, Package, RefreshCw, ShoppingCart } from 'lucide-react';

const MODULES: Array<{
  label: string;
  description: string;
  href: string;
  icon: LucideIcon;
  color: string;
}> = [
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
    <section id="modules" className="scroll-mt-24 border-y border-slate-200 bg-slate-50 py-20 sm:py-28" aria-labelledby="modules-heading">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-16 text-center sm:mb-20">
          <h2 id="modules-heading" className="text-3xl font-extrabold tracking-tight text-brand-navy sm:text-4xl">
            Key Modules
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-slate-600">
            Everything you need to run your business, in one connected platform.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {MODULES.map((module) => (
            <Link key={module.label} href={module.href} className="group block h-full">
              <article className="card">
                <div className={`mb-5 flex h-11 w-11 items-center justify-center rounded-xl ${module.color}`}>
                  <module.icon className="h-6 w-6" />
                </div>
                <h3 className="mb-2 text-lg font-semibold text-brand-navy group-hover:text-brand-blue transition-colors">
                  {module.label}
                </h3>
                <p className="mb-8 flex-1 text-sm leading-relaxed text-slate-600">{module.description}</p>
                <div className="flex items-center justify-between border-t border-slate-100 pt-5">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-blue">
                    Explore module
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </span>
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-50 text-brand-blue transition-colors group-hover:bg-brand-blue group-hover:text-white">
                    <RefreshCw className="h-5 w-5" aria-hidden="true" />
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
