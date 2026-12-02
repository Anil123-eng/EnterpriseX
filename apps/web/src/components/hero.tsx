'use client';

import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import { ArrowRight, CreditCard, DollarSign, Package, Play, ShoppingCart } from 'lucide-react';
import { Logo } from '@/components/logo';

interface HeroProps {
  onWatchDemo?: () => void;
}

const MODULE_CARDS: Array<{
  label: string;
  icon: LucideIcon;
  color: string;
}> = [
  { label: 'Procurement', icon: ShoppingCart, color: 'bg-blue-100 text-blue-600 border-blue-200' },
  { label: 'Inventory', icon: Package, color: 'bg-indigo-100 text-indigo-600 border-indigo-200' },
  { label: 'Sales', icon: DollarSign, color: 'bg-emerald-100 text-emerald-600 border-emerald-200' },
  { label: 'Finance', icon: CreditCard, color: 'bg-amber-100 text-amber-600 border-amber-200' },
];

export function Hero({ onWatchDemo }: HeroProps) {
  return (
    <section className="relative overflow-hidden pt-24 pb-20 sm:pt-32 lg:pt-48 lg:pb-32" aria-labelledby="hero-heading">
      {/* Background glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-[400px] bg-blue-50/60 rounded-full blur-[120px] -z-10" />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          {/* Left: Content */}
          <div className="space-y-6 animate-fade-up">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-brand-blue text-xs font-semibold tracking-wide uppercase">
              One ERP platform
            </div>
            <h1
              id="hero-heading"
              className="text-balance text-4xl font-extrabold leading-[1.1] tracking-tight text-brand-navy sm:text-5xl lg:text-6xl"
            >
              One ERP.{' '}
              <span className="text-brand-blue">Complete Business Control.</span>
            </h1>
            <p className="max-w-lg text-base leading-relaxed text-slate-600 sm:text-lg">
              Integrate Finance, Procurement, Inventory and Sales with a powerful, modern ERP
              system built for growing businesses.
            </p>
            <div className="flex flex-col sm:flex-row gap-4">
              <Link
                href="/login"
                className="btn-primary"
              >
                Get Started
              </Link>
              <button
                type="button"
                onClick={onWatchDemo}
                className="btn-secondary"
              >
                Watch Demo
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Right: Illustration */}
          <div className="relative h-[520px] w-full flex items-center justify-center animate-fade-up" style={{ animationDelay: '0.2s' }}>
            {/* Connection lines from center to cards */}
            <svg
              className="absolute inset-0 w-full h-full"
              width="100%"
              height="100%"
              viewBox="0 0 560 520"
              preserveAspectRatio="none"
            >
              <line x1="280" y1="260" x2="120" y2="120" stroke="#1d4ed8" strokeWidth="2" strokeOpacity="0.3" />
              <line x1="280" y1="260" x2="440" y2="120" stroke="#1d4ed8" strokeWidth="2" strokeOpacity="0.3" />
              <line x1="280" y1="260" x2="120" y2="400" stroke="#1d4ed8" strokeWidth="2" strokeOpacity="0.3" />
              <line x1="280" y1="260" x2="440" y2="400" stroke="#1d4ed8" strokeWidth="2" strokeOpacity="0.3" />
              <circle cx="280" cy="260" r="6" fill="#1d4ed8" />
            </svg>

            {/* Center logo */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10">
              <div className="rounded-2xl bg-white p-6 shadow-xl ring-1 ring-slate-100">
                <Logo size={64} className="drop-shadow-lg" />
              </div>
              <span className="mt-3 block text-xs font-semibold uppercase tracking-wider text-brand-navy/70">
                EnterpriseX Core
              </span>
            </div>

            {/* Module cards positioned around center */}
            <div className="absolute top-8 left-8 z-10">
              <ModuleCard icon={ShoppingCart} color="bg-blue-100 text-blue-600 border-blue-200" label="Procurement" />
            </div>
            <div className="absolute top-8 right-8 z-10">
              <ModuleCard icon={Package} color="bg-indigo-100 text-indigo-600 border-indigo-200" label="Inventory" />
            </div>
            <div className="absolute bottom-8 left-8 z-10">
              <ModuleCard icon={DollarSign} color="bg-emerald-100 text-emerald-600 border-emerald-200" label="Sales" />
            </div>
            <div className="absolute bottom-8 right-8 z-10">
              <ModuleCard icon={CreditCard} color="bg-amber-100 text-amber-600 border-amber-200" label="Finance" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

interface ModuleCardProps {
  icon: LucideIcon;
  color: string;
  label: string;
}

function ModuleCard({ icon: Icon, color, label }: ModuleCardProps) {
  return (
    <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200 shadow-lg drop-shadow-xl">
      <div className={`p-1.5 rounded-lg ${color}`}>
        <Icon className="h-4 w-4" />
      </div>
      <span className="text-xs font-semibold text-brand-navy">{label}</span>
    </div>
  );
}
