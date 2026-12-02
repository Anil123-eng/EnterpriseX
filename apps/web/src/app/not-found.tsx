import Link from 'next/link';

const PUBLIC_ROUTES = [
  { label: 'Home', href: '/' },
  { label: 'Login', href: '/login' },
  { label: 'Dashboard', href: '/dashboard' },
];

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4">
      <div className="text-center space-y-2">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-brand-blue/10 text-brand-blue mb-6">
          <span className="text-2xl font-bold">404</span>
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-brand-navy sm:text-4xl">
          Page not found
        </h1>
        <p className="max-w-sm text-slate-600">
          The page you are looking for does not exist. It may have been moved
          or the URL may have been typed incorrectly.
        </p>
      </div>

      <nav className="mt-10 flex flex-col gap-3 sm:flex-row sm:justify-center sm:gap-6 text-sm">
        {PUBLIC_ROUTES.map((route) => (
          <Link
            key={route.label}
            href={route.href}
            className="rounded-lg px-4 py-2 font-medium transition-colors hover:bg-slate-100 hover:text-brand-blue"
          >
            {route.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
