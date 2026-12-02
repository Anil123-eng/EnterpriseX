import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Inter } from 'next/font/google';
import { AuthClientLayout } from '@/app/auth-client-layout';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'),
  title: {
    default: 'EnterpriseX | Integrated ERP for Growing Businesses',
    template: '%s | EnterpriseX',
  },
  description:
    'EnterpriseX unifies Finance, Procurement, Inventory, and Sales in one modern ERP platform built for operational control and growth.',
  keywords: [
    'ERP',
    'EnterpriseX',
    'procurement',
    'inventory',
    'sales',
    'finance',
    'business software',
  ],
  authors: [{ name: 'EnterpriseX' }],
  openGraph: {
    title: 'EnterpriseX | Integrated ERP for Growing Businesses',
    description:
      'One ERP platform for Finance, Procurement, Inventory, and Sales.',
    type: 'website',
    locale: 'en_US',
    siteName: 'EnterpriseX',
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: '/favicon.svg',
  },
};

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <html lang="en" className={inter.variable}>
      <body className={`${inter.className} min-h-screen font-sans`}>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-brand-blue focus:shadow-lg"
        >
          Skip to main content
        </a>
        <AuthClientLayout>{children}</AuthClientLayout>
      </body>
    </html>
  );
}
