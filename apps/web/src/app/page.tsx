'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { Navbar } from '@/components/navbar';
import { Hero } from '@/components/hero';
import { KeyModules } from '@/components/key-modules';
import { About } from '@/components/about';
import { Contact } from '@/components/contact';
import { Footer } from '@/components/footer';

export default function HomePage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const modulesRef = useRef<HTMLDivElement>(null);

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
      <main id="main-content">
        <Hero onWatchDemo={handleWatchDemo} />
        <div ref={modulesRef}>
          <KeyModules />
        </div>
        <About />
        <Contact />
      </main>
      <Footer />
    </div>
  );
}
