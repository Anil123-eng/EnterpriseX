import Link from 'next/link';

export default function NotFoundPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="text-center">
        <h1 className="text-6xl font-bold text-gray-900">404</h1>
        <p className="mt-4 text-xl text-gray-600">Page not found</p>
        <Link href="/dashboard" className="mt-8 inline-block text-indigo-600 hover:text-indigo-500 font-medium">
          Go back to dashboard
        </Link>
      </div>
    </div>
  );
}
