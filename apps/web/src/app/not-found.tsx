import Link from 'next/link';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="text-center">
        <h1 className="text-6xl font-bold text-brand-navy">404</h1>
        <p className="mt-4 text-xl text-slate-600">Page not found</p>
        <div className="mt-8 flex items-center justify-center gap-4">
          <Link href="/" className="font-medium text-brand-blue hover:text-blue-700">
            Go back home
          </Link>
          <Link href="/dashboard" className="font-medium text-slate-600 hover:text-brand-navy">
            Go to dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
