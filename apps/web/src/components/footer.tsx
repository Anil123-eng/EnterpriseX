import Link from 'next/link';
import { Github, Linkedin, Youtube } from 'lucide-react';
import { Logo } from '@/components/logo';

const FOOTER_LINKS = [
  { label: 'Home', href: '/' },
  { label: 'About', href: '/#about' },
  { label: 'Contact', href: '/#contact' },
  { label: 'Login', href: '/login' },
  { label: 'Register', href: '/register' },
];

const SOCIALS = [
  { label: 'GitHub', href: 'https://github.com/Anil123-eng/EnterpriseX', icon: Github },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/', icon: Linkedin },
  { label: 'YouTube', href: 'https://www.youtube.com/', icon: Youtube },
];

export function Footer() {
  return (
    <footer className="bg-brand-navy border-t border-slate-700" role="contentinfo">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-12 py-12 md:grid-cols-3 md:items-start">
          <div className="flex items-center gap-3">
            <Logo size={30} />
            <div>
              <span className="block text-lg font-bold tracking-tight text-white">EnterpriseX</span>
              <span className="block text-xs font-medium uppercase tracking-wider text-slate-400">
                Integrated ERP Solution
              </span>
            </div>
          </div>

          <nav className="flex flex-col gap-3 text-sm text-slate-300 md:flex-row md:items-center md:justify-center md:gap-8" aria-label="Footer links">
            {FOOTER_LINKS.map((link) => (
              <Link key={link.label} href={link.href} className="transition-colors hover:text-blue-300">
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-3 md:justify-end">
            {SOCIALS.map((social) => (
              <a
                key={social.label}
                href={social.href}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-800 hover:text-white"
                aria-label={social.label}
              >
                <social.icon className="h-4 w-4" />
              </a>
            ))}
          </div>
        </div>

        <div className="grid gap-8 border-t border-slate-700 py-8 sm:grid-cols-2">
          <div>
            <h2 className="text-sm font-semibold text-white">Talk with us</h2>
            <p className="mt-2 text-sm text-slate-400">
              Talk with our team about rolling out EnterpriseX across procurement, inventory, sales, and finance.
            </p>
            <a href="mailto:hello@enterprisex.app" className="mt-3 inline-block text-sm font-medium text-blue-300 hover:text-white">
              hello@enterprisex.app
            </a>
          </div>
          <div id="support" className="scroll-mt-24">
            <h2 className="text-sm font-semibold text-white">Need help</h2>
            <p className="mt-2 text-sm text-slate-400">
              Implementation guidance, role setup, and operational support for live ERP teams.
            </p>
            <a href="mailto:support@enterprisex.app" className="mt-3 inline-block text-sm font-medium text-blue-300 hover:text-white">
              support@enterprisex.app
            </a>
          </div>
        </div>

        <div className="border-t border-slate-700 py-8 mt-8">
          <p className="text-center text-xs text-slate-500 sm:text-left">
            © 2026 EnterpriseX. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
