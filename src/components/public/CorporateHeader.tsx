'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Menu, X, ArrowRight, ShieldCheck, Factory } from 'lucide-react';

interface CorporateHeaderProps {
  activePath?: '/' | '/careers' | '/complaints';
}

const NAV_LINKS = [
  { label: 'Home', href: '/' },
  { label: 'About Us', href: '/#about' },
  { label: 'Manufacturing', href: '/#manufacturing' },
  { label: 'Products', href: '/#products' },
  { label: 'Quality', href: '/#quality' },
  { label: 'Careers', href: '/careers' },
  { label: 'Complaint', href: '/complaints' },
  { label: 'Contact Us', href: '/#contact' },
];

export function CorporateHeader({ activePath = '/' }: CorporateHeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeHref, setActiveHref] = useState<string>(activePath);

  useEffect(() => {
    if (activePath === '/careers' || activePath === '/complaints') {
      setActiveHref(activePath);
      return;
    }
    const syncHash = () => {
      const h = window.location.hash;
      setActiveHref(h ? `/${h}` : '/');
    };
    syncHash();
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, [activePath]);

  return (
    <header className="sticky top-0 z-50 border-b border-zinc-800/80 bg-zinc-950/95 backdrop-blur-md text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2.5 shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500 rounded-lg">
          <div className="h-9 w-9 rounded-lg bg-red-600 flex items-center justify-center shrink-0 shadow-sm">
            <Factory className="h-5 w-5 text-white" />
          </div>
          <div className="leading-tight whitespace-nowrap">
            <div className="text-sm sm:text-base font-extrabold tracking-tight text-white">
              MANGAL <span className="text-red-500">TMT</span>
            </div>
            <div className="text-[10px] font-medium tracking-wider uppercase text-zinc-400">
              Maa Mahamaya Industries Ltd.
            </div>
          </div>
        </Link>

        <nav aria-label="Primary Navigation" className="hidden lg:flex items-center gap-4 xl:gap-5 text-xs font-semibold tracking-wide text-zinc-300 whitespace-nowrap">
          {NAV_LINKS.map((item) => {
            const isActive = item.href === activeHref;
            return (
              <Link
                key={item.label}
                href={item.href}
                onClick={() => setActiveHref(item.href)}
                className={`transition-colors hover:text-white py-1 whitespace-nowrap ${
                  isActive ? 'text-red-400 border-b-2 border-red-500' : ''
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden md:flex items-center gap-2 shrink-0 whitespace-nowrap">
          <Link
            href="/#products"
            className="px-3 py-1.5 rounded-lg border border-zinc-700 text-xs font-semibold text-zinc-200 hover:bg-zinc-900 transition-colors"
          >
            Explore Products
          </Link>
          <Link
            href="/careers"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-xs font-bold text-white transition-colors shadow-sm"
          >
            Join Our Team <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            href="/login"
            title="FactoryOS Internal Portal"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-[11px] font-semibold text-zinc-300"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-red-400" />
            Portal
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
          className="lg:hidden p-2 rounded-lg border border-zinc-800 text-zinc-300 hover:text-white hover:bg-zinc-900"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="lg:hidden border-t border-zinc-800 bg-zinc-950 px-4 py-4 space-y-2">
          {NAV_LINKS.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm font-semibold text-zinc-200 hover:bg-zinc-900 hover:text-white"
            >
              {item.label}
            </Link>
          ))}
          <div className="pt-2 border-t border-zinc-800 flex flex-col gap-2">
            <Link
              href="/careers"
              onClick={() => setMobileOpen(false)}
              className="w-full text-center px-4 py-2.5 rounded-lg bg-red-600 text-white text-sm font-bold"
            >
              Join Our Team
            </Link>
            <Link
              href="/login"
              onClick={() => setMobileOpen(false)}
              className="w-full text-center px-4 py-2 rounded-lg border border-zinc-700 text-zinc-300 text-sm font-semibold"
            >
              Employee Portal Login
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
