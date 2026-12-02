"use client";

import Link from 'next/link';
import { useRef, useEffect } from 'react';
import {
  ShoppingCart,
  Package,
  DollarSign,
  CreditCard,
  Play,
  ArrowRight,
} from 'lucide-react';
import { Logo } from '@/components/logo';

const MODULES = [
  { label: 'Procurement', icon: ShoppingCart, color: 'bg-blue-100 text-blue-600' },
  { label: 'Inventory', icon: Package, color: 'bg-indigo-100 text-indigo-600' },
  { label: 'Sales', icon: DollarSign, color: 'bg-emerald-100 text-emerald-600' },
  { label: 'Finance', icon: CreditCard, color: 'bg-amber-100 text-amber-600' },
];

interface HeroProps {
  onWatchDemo?: () => void;
}

export function Hero({ onWatchDemo }: HeroProps = {}) {
  const modulesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (onWatchDemo && modulesRef.current) {
      // noop; kept for potential future scroll behavior
    }
  }, [onWatchDemo]);

  return (
    <section className="relative pt-32 pb-20 lg:pt-48 lg:pb-32 overflow-hidden">
      {/* Background glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-[400px] bg-blue-50/40 rounded-full blur-[120px] -z-10" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          {/* Left: Content */}
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-brand-blue text-xs font-semibold tracking-wide uppercase">
              One ERP platform
            </div>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-brand-navy tracking-tight leading-tight">
              One ERP.{' '}
              <span className="text-brand-blue">Complete Business Control.</span>
            </h1>
            <p className="text-lg text-gray-600 leading-relaxed max-w-lg">
              Integrate Finance, Procurement, Inventory and Sales with a powerful, modern ERP
              system built for growing businesses.
            </p>
            <div className="flex flex-col sm:flex-row gap-4">
              <Link
                href="/login"
                className="px-6 py-3.5 text-sm font-semibold text-white bg-brand-blue rounded-xl hover:bg-blue-600 transition-colors shadow-lg hover:shadow-xl transform hover:-translate-y-0.5"
              >
                Get Started
              </Link>
              <button
                onClick={onWatchDemo}
                className="px-6 py-3.5 text-sm font-semibold text-gray-700 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors shadow-md hover:shadow-lg flex items-center gap-2"
              >
                Watch Demo <Play className="w-4 h-4" /> <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Right: Illustration */}
          <div ref={modulesRef} className="relative h-[520px] w-full flex items-center justify-center">
            <svg
              className="absolute inset-0 w-full h-full"
              width="100%"
              height="100%"
              viewBox="0 0 560 520"
              preserveAspectRatio="none"
            >
              {/* Connections from center to each card */}
              <line x1="280" y1="260" x2="120" y2="120" stroke="#1d4ed8" strokeWidth="2" strokeOpacity="0.35" />
              <line x1="280" y1="260" x2="440" y2="120" stroke="#1d4ed8" strokeWidth="2" strokeOpacity="0.35" />
              <line x1="280" y1="260" x2="120" y2="400" stroke="#1d4ed8" strokeWidth="2" strokeOpacity="0.35" />
              <line x1="280" y1="260" x2="440" y2="400" stroke="#1d4ed8" strokeWidth="2" strokeOpacity="0.35" />
              <circle cx="280" cy="260" r="6" fill="#1d4ed8" />
            </svg>

            {/* Center logo */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10">
              <Logo size={64} className="drop-shadow-lg" />
              <span className="mt-3 block text-xs font-semibold text-brand-navy uppercase tracking-wider opacity-80">
                EnterpriseX Core
              </span>
            </div>

            {/* Module cards positioned around center */}
            <div className="absolute top-8 left-8 z-10">
              <ModuleCard icon={ShoppingCart} color="bg-blue-100 text-blue-600" label="Procurement" />
            </div>
            <div className="absolute top-8 right-8 z-10">
              <ModuleCard icon={Package} color="bg-indigo-100 text-indigo-600" label="Inventory" />
            </div>
            <div className="absolute bottom-8 left-8 z-10">
              <ModuleCard icon={DollarSign} color="bg-emerald-100 text-emerald-600" label="Sales" />
            </div>
            <div className="absolute bottom-8 right-8 z-10">
              <ModuleCard icon={CreditCard} color="bg-amber-100 text-amber-600" label="Finance" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

interface ModuleCardProps {
  icon: any;
  color: string;
  label: string;
}

function ModuleCard({ icon: Icon, color, label }: ModuleCardProps) {
  return (
    <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-gray-200 shadow-lg drop-shadow-xl">
      <div className={`p-1.5 rounded-lg ${color}`}>
        <Icon className="h-4 w-4" />
      </div>
      <span className="text-xs font-semibold text-brand-navy">{label}</span>
    </div>
  );
}

export default Hero;
