import Link from 'next/link';
import { Logo } from '@/components/logo';
import { Github, Linkedin, Youtube } from 'lucide-react';

const FOOTER_LINKS = [
  { label: 'About', href: '#about' },
  { label: 'Contact', href: '#contact' },
  { label: 'Support', href: '#support' },
];

const SOCIALS = [
  { label: 'GitHub', href: 'https://github.com/Anil123-eng/EnterpriseX', icon: Github },
  { label: 'LinkedIn', href: '#', icon: Linkedin },
  { label: 'YouTube', href: '#', icon: Youtube },
];

export function Footer() {
  return (
    <footer className="bg-brand-navy border-t border-slate-700">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="pt-12 pb-8 md:flex md:items-center md:justify-between gap-6">
          {/* Brand */}
          <div className="flex items-center gap-3 mb-6 md:mb-0">
            <Logo size={30} />
            <div>
              <span className="block font-bold text-white text-lg tracking-tight">
                EnterpriseX
              </span>
              <span className="block text-xs text-slate-400 font-medium uppercase tracking-wider">
                Integrated ERP Solution
              </span>
            </div>
          </div>

          {/* Links */}
          <div className="hidden md:flex gap-8 text-sm text-slate-300">
            {FOOTER_LINKS.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                className="transition-colors hover:text-brand-blue/80"
              >
                {link.label}
              </Link>
            ))}
          </div>

          {/* Socials */}
          <div className="flex items-center gap-4 mb-6 md:mb-0">
            {SOCIALS.map((social) => (
              <a
                key={social.label}
                href={social.href}
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-brand-blue/80 hover:bg-slate-700 transition-colors"
                aria-label={social.label}
              >
                <social.icon className="w-4 h-4" />
              </a>
            ))}
          </div>
        </div>

        <div className="border-t border-slate-700 pt-8 pb-12 text-center sm:text-left">
          <p className="text-xs text-slate-500">
            © 2026 EnterpriseX. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
