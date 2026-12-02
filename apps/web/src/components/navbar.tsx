'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Menu, X, LogOut } from 'lucide-react';
import { Logo } from '@/components/logo';
import { useAuth } from '@/lib/auth-context';

const NAV_LINKS = [
  { label: 'Home', href: '/' },
  { label: 'Modules', href: '/#modules' },
  { label: 'About', href: '/#about' },
  { label: 'Contact', href: '/#contact' },
];

export function Navbar() {
  const { user, isAuthenticated, logout, isLoading } = useAuth();
  const [isOpen, setIsOpen] = useState(false);

  if (isLoading) {
    return null;
  }

  const authLinks = isAuthenticated ? (
    <>
      <Link
        href="/dashboard"
        className="text-sm font-semibold text-brand-navy transition-colors hover:text-brand-blue"
      >
        Dashboard
      </Link>
      <button
        onClick={logout}
        className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 transition"
      >
        <LogOut className="h-4 w-4" aria-hidden="true" />
        Logout
      </button>
    </>
  ) : (
    <>
      <Link
        href="/login"
        className="text-sm font-semibold text-brand-blue transition-colors hover:text-blue-700"
      >
        Login
      </Link>
      <Link
        href="/register"
        className="rounded-lg bg-brand-blue px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-blue-700 hover:shadow-md"
      >
        Get Started
      </Link>
    </>
  );

  const mobileAuthLinks = isAuthenticated ? (
    <>
      <Link
        href="/dashboard"
        onClick={() => setIsOpen(false)}
        className="block rounded-lg px-3 py-2.5 text-sm font-medium text-brand-navy hover:bg-slate-50 hover:text-brand-blue"
      >
        Dashboard
      </Link>
      <button
        onClick={() => { logout(); setIsOpen(false); }}
        className="mt-2 block rounded-lg px-3 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50"
      >
        <LogOut className="h-4 w-4 mr-2" aria-hidden="true" />
        Logout
      </button>
    </>
  ) : (
    <>
      <Link
        href="/login"
        onClick={() => setIsOpen(false)}
        className="block rounded-lg px-3 py-2.5 text-sm font-semibold text-brand-blue hover:bg-blue-50"
      >
        Login
      </Link>
      <Link
        href="/register"
        onClick={() => setIsOpen(false)}
        className="mt-2 block rounded-lg bg-brand-blue px-4 py-2.5 text-center text-sm font-semibold text-white shadow-sm"
      >
        Get Started
      </Link>
    </>
  );

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-slate-100 bg-white/95 backdrop-blur-md supports-[backdrop-filter]:bg-white/80">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between lg:h-[72px]">
          <Link href="/" className="flex items-center gap-3" aria-label="EnterpriseX home">
            <Logo size={32} />
            <span className="leading-tight">
              <span className="block text-lg font-bold tracking-tight text-brand-navy">
                EnterpriseX
              </span>
              <span className="hidden text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500 sm:block">
                Integrated ERP Solution
              </span>
            </span>
          </Link>

          <nav className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex" aria-label="Primary">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                className="transition-colors hover:text-brand-blue"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="hidden items-center gap-5 md:flex">{authLinks}</div>

          <button
            type="button"
            className="inline-flex items-center justify-center rounded-lg p-2 text-slate-600 hover:bg-slate-50 hover:text-brand-navy md:hidden"
            onClick={() => setIsOpen((open) => !open)}
            aria-expanded={isOpen}
            aria-controls="mobile-menu"
            aria-label={isOpen ? 'Close menu' : 'Open menu'}
          >
            {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {isOpen && (
        <div id="mobile-menu" className="border-t border-slate-100 bg-white md:hidden">
          <nav className="space-y-1 px-4 py-4" aria-label="Mobile">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                onClick={() => setIsOpen(false)}
                className="block rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-brand-blue"
              >
                {link.label}
              </Link>
            ))}
            {mobileAuthLinks}
          </nav>
        </div>
      )}
    </header>
  );
}
