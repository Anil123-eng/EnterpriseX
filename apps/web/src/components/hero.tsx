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
  gradient: string;
}> = [
  {
    label: 'Procurement',
    icon: ShoppingCart,
    color: 'bg-blue-50 border-blue-200',
    gradient: 'from-blue-500 to-blue-600',
  },
  {
    label: 'Inventory',
    icon: Package,
    color: 'bg-indigo-50 border-indigo-200',
    gradient: 'from-indigo-500 to-indigo-600',
  },
  {
    label: 'Sales',
    icon: DollarSign,
    color: 'bg-emerald-50 border-emerald-200',
    gradient: 'from-emerald-500 to-emerald-600',
  },
  {
    label: 'Finance',
    icon: CreditCard,
    color: 'bg-amber-50 border-amber-200',
    gradient: 'from-amber-500 to-amber-600',
  },
];

export function Hero({ onWatchDemo }: HeroProps) {
  return (
    <section className="relative overflow-hidden pt-24 pb-32 sm:pt-32 lg:pt-48 lg:pb-40" aria-labelledby="hero-heading">
      {/* Background glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-[400px] bg-brand-blue/10 rounded-full blur-[120px] -z-10" />
      <div className="absolute top-1/4 right-0 w-[600px] h-[300px] bg-brand-blue/5 rounded-full blur-[120px] -z-10" />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          {/* Left: Content */}
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-brand-blue text-xs font-semibold tracking-wide uppercase animate-fade-up">
              One ERP platform
            </div>
            <h1
              id="hero-heading"
              className="text-balance text-5xl font-extrabold leading-[1.05] tracking-tight text-brand-navy sm:text-6xl lg:text-7xl animate-fade-up"
              style={{ animationDelay: '0.1s' }}
            >
              One ERP.{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand-blue via-blue-600 to-blue-500">
                Complete Business Control.
              </span>
            </h1>
            <p className="max-w-lg text-base leading-relaxed text-slate-600 sm:text-lg animate-fade-up" style={{ animationDelay: '0.2s' }}>
              Integrate Finance, Procurement, Inventory and Sales with a powerful, modern ERP
              system built for growing businesses. One source of truth for every transaction.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 animate-fade-up" style={{ animationDelay: '0.3s' }}>
              <Link href="/login" className="btn-primary">
                Get Started
              </Link>
              <button type="button" onClick={onWatchDemo} className="btn-secondary">
                Watch Demo
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                <ArrowRight className="h-4 w-4 ml-1" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Right: Illustration */}
          <div className="relative h-[560px] w-full flex items-center justify-center animate-fade-up" style={{ animationDelay: '0.4s' }}>
            {/* Connection lines from center to cards */}
            <svg className="absolute inset-0 w-full h-full" width="100%" height="100%" viewBox="0 0 560 560" preserveAspectRatio="none">
              <line x1="280" y1="280" x2="120" y2="120" stroke="#1d4ed8" strokeWidth="2" strokeOpacity="0.2" />
              <line x1="280" y1="280" x2="440" y2="120" stroke="#1d4ed8" strokeWidth="2" strokeOpacity="0.2" />
              <line x1="280" y1="280" x2="120" y2="440" stroke="#1d4ed8" strokeWidth="2" strokeOpacity="0.2" />
              <line x1="280" y1="280" x2="440" y2="440" stroke="#1d4ed8" strokeWidth="2" strokeOpacity="0.2" />
              <circle cx="280" cy="280" r="8" fill="#1d4ed8" />
            </svg>

            {/* Center logo */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10">
              <div className="rounded-2xl bg-white p-8 shadow-xl shadow-brand-blue/20 ring-1 ring-slate-100">
                <Logo size={72} className="drop-shadow-lg" />
              </div>
              <span className="mt-4 block text-xs font-semibold uppercase tracking-wider text-brand-navy/60">
                EnterpriseX Core
              </span>
            </div>

            {/* Module cards positioned around center */}
            <div className="absolute top-8 left-8 z-10 group">
              <ModuleCard icon={ShoppingCart} color="bg-blue-50 border-blue-200 text-blue-600" gradient="from-blue-500 to-blue-600" label="Procurement" />
            </div>
            <div className="absolute top-8 right-8 z-10 group">
              <ModuleCard icon={Package} color="bg-indigo-50 border-indigo-200 text-indigo-600" gradient="from-indigo-500 to-indigo-600" label="Inventory" />
            </div>
            <div className="absolute bottom-8 left-8 z-10 group">
              <ModuleCard icon={DollarSign} color="bg-emerald-50 border-emerald-200 text-emerald-600" gradient="from-emerald-500 to-emerald-600" label="Sales" />
            </div>
            <div className="absolute bottom-8 right-8 z-10 group">
              <ModuleCard icon={CreditCard} color="bg-amber-50 border-amber-200 text-amber-600" gradient="from-amber-500 to-amber-600" label="Finance" />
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
  gradient: string;
  label: string;
}

function ModuleCard({ icon: Icon, color, gradient, label }: ModuleCardProps) {
  return (
    <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200 shadow-lg drop-shadow-xl group-hover:shadow-brand-blue/20 transition-all duration-300">
      <div className={`p-1.5 rounded-xl ${color} group-hover:bg-brand-blue group-hover:text-white transition-colors duration-300`}>
        <Icon className="h-4 w-4" />
      </div>
      <span className="text-xs font-semibold text-brand-navy group-hover:text-brand-blue transition-colors duration-300">
        {label}
      </span>
    </div>
  );
}
