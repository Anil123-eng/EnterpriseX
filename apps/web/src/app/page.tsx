"use client";

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { Navbar } from '@/components/navbar';
import { Hero } from '@/components/hero';
import { KeyModules } from '@/components/key-modules';
import { Footer } from '@/components/footer';

export default function HomePage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const modulesRef = useRef<HTMLDivElement>(null);

  // Redirect already-authenticated users to the dashboard.
  useEffect(() => {
    if (!isLoading && user) {
      router.replace('/dashboard');
    }
  }, [user, isLoading, router]);

  const handleWatchDemo = () => {
    modulesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen bg-white text-brand-navy">
      <Navbar />
      <main>
        <Hero onWatchDemo={handleWatchDemo} />
        <div ref={modulesRef}>
          <KeyModules />
        </div>
      </main>
      <Footer />
    </div>
  );
}
