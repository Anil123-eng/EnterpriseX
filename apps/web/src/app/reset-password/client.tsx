'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Logo } from '@/components/logo';
import { API_BASE } from '@/lib/api';

export function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState<'success' | 'error' | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setMessage('');
    setMessageType(null);

    if (!token) {
      setMessage('Invalid or missing reset token');
      setMessageType('error');
      return;
    }
    if (!password || !confirmPassword) {
      setMessage('All fields are required');
      setMessageType('error');
      return;
    }
    if (password.length < 8) {
      setMessage('Password must be at least 8 characters');
      setMessageType('error');
      return;
    }
    if (password !== confirmPassword) {
      setMessage('Passwords do not match');
      setMessageType('error');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to reset password');
      }
      setMessage(data.message || 'Password reset successful');
      setMessageType('success');
      setTimeout(() => {
        router.push('/login');
      }, 2000);
    } catch (err: unknown) {
      if (err instanceof TypeError && err.message.includes('fetch')) {
        setMessage('Unable to connect to the server. Please try again later.');
        setMessageType('error');
      } else {
        setMessage(err instanceof Error ? err.message : 'Failed to reset password');
        setMessageType('error');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!token) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="text-center">
          <h1 className="text-3xl font-extrabold text-brand-navy">Invalid Request</h1>
          <p className="mt-2 text-sm text-slate-600">Missing or invalid reset token.</p>
          <Link href="/login" className="mt-4 inline-block font-medium text-brand-blue hover:text-blue-700">
            Go to Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md space-y-8 rounded-2xl border border-slate-200 bg-white p-8 shadow-card">
        <div className="flex flex-col items-center text-center">
          <Logo size={40} />
          <h1 className="mt-4 text-3xl font-extrabold text-brand-navy">Reset Password</h1>
          <p className="mt-2 text-sm text-slate-600">Enter your new password below.</p>
        </div>
        <form className="space-y-5" onSubmit={handleSubmit}>
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-slate-700 mb-1">
              New Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="new-password"
              required
              className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-brand-navy placeholder:text-slate-400 focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/20"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>
          <div>
            <label htmlFor="confirmPassword" className="block text-sm font-medium text-slate-700 mb-1">
              Confirm New Password
            </label>
            <input
              id="confirmPassword"
              type="password"
              autoComplete="new-password"
              required
              className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-brand-navy placeholder:text-slate-400 focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/20"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>
          <button
            type="submit"
            disabled={isSubmitting}
            className="flex w-full justify-center rounded-lg bg-brand-blue px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? 'Resetting…' : 'Reset Password'}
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
