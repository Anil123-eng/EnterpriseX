'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { Logo } from '@/components/logo';
import { API_BASE } from '@/lib/api';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState<'success' | 'error' | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setMessage('');
    setMessageType(null);

    if (!email) {
      setMessage('Email is required');
      setMessageType('error');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setMessage('Invalid email address');
      setMessageType('error');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to send reset link');
      }
      setMessage(data.message || 'If an account exists, a reset link has been sent');
      setMessageType('success');
    } catch (err: unknown) {
      if (err instanceof TypeError && err.message.includes('fetch')) {
        setMessage('Unable to connect to the server. Please try again later.');
        setMessageType('error');
      } else {
        setMessage(err instanceof Error ? err.message : 'Failed to send reset link');
        setMessageType('error');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md space-y-8 rounded-2xl border border-slate-200 bg-white p-8 shadow-card">
        <div className="flex flex-col items-center text-center">
          <Logo size={40} />
          <h1 className="mt-4 text-3xl font-extrabold text-brand-navy">Forgot Password</h1>
          <p className="mt-2 text-sm text-slate-600">
            Enter your email and we will send you a link to reset your password.
          </p>
        </div>
        <form className="space-y-5" onSubmit={handleSubmit}>
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-slate-700 mb-1">
              Email address
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-brand-navy placeholder:text-slate-400 focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/20"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="john@company.com"
            />
          </div>
          <button
            type="submit"
            disabled={isSubmitting}
            className="flex w-full justify-center rounded-lg bg-brand-blue px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? 'Sending…' : 'Send Reset Link'}
          </button>
          {message && (
            <p className={`text-center text-sm ${messageType === 'success' ? 'text-emerald-600' : 'text-red-600'}`}>
              {message}
            </p>
          )}
        </form>
        <p className="text-center text-sm text-slate-500">
          Remember your password?{' '}
          <Link href="/login" className="font-medium text-brand-blue hover:text-blue-700">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
