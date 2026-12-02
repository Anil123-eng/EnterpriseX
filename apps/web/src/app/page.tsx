'use client';

import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { Navbar } from '@/components/navbar';
import { Hero } from '@/components/hero';
import { KeyModules } from '@/components/key-modules';
import { About } from '@/components/about';
import { Contact } from '@/components/contact';
import { Footer } from '@/components/footer';

export default function HomePage() {
  const { isLoading } = useAuth();

  if (isLoading) {
    return null;
  }

  return (
    <div className="min-h-screen bg-white text-brand-navy">
      <Navbar />
      <main id="main-content">
        <Hero />
        <KeyModules />
        <About />
        <Contact />
      </main>
      <Footer />
    </div>
  );
}
