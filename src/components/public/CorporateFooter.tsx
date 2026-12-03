'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { MapPin, Phone, Mail, ExternalLink, X, Factory } from 'lucide-react';

export function CorporateFooter() {
  const pathname = usePathname();
  const [policyModal, setPolicyModal] = useState<'privacy' | 'terms' | null>(null);

  return (
    <footer className="bg-zinc-950 text-zinc-300 border-t border-zinc-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-red-600 flex items-center justify-center shrink-0 shadow-sm">
              <Factory className="h-5 w-5 text-white" />
            </div>
            <div>
              <div className="text-base font-extrabold text-white tracking-tight">
                MANGAL <span className="text-red-500">TMT</span>
              </div>
              <div className="text-[11px] uppercase tracking-wider text-zinc-400">
                Maa Mahamaya Industries Limited
              </div>
            </div>
          </div>
          <p className="text-xs text-zinc-400 leading-relaxed">
            Integrated steel manufacturing operations producing Mangal TMT reinforcement bars, MS Billets,
            Sponge Iron, and associated construction materials in Andhra Pradesh.
          </p>
        </div>

        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-white mb-3">Quick Links</h3>
          <ul className="space-y-2 text-xs">
            <li><Link href="/" className="hover:text-red-400 transition-colors">Home</Link></li>
            <li><Link href="/#about" className="hover:text-red-400 transition-colors">About Us</Link></li>
            <li><Link href="/#manufacturing" className="hover:text-red-400 transition-colors">Manufacturing</Link></li>
            <li><Link href="/#products" className="hover:text-red-400 transition-colors">Products</Link></li>
            <li><Link href="/#quality" className="hover:text-red-400 transition-colors">Quality &amp; Technology</Link></li>
            <li><Link href="/#sustainability" className="hover:text-red-400 transition-colors">Sustainability</Link></li>
            <li>
              <Link
                href="/careers"
                className={
                  pathname === '/careers'
                    ? 'text-red-400 font-semibold hover:text-red-300 transition-colors'
                    : 'hover:text-red-400 transition-colors'
                }
              >
                Careers
              </Link>
            </li>
            <li><Link href="/#contact" className="hover:text-red-400 transition-colors">Contact Us</Link></li>
          </ul>
        </div>

        <div className="lg:col-span-2 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-white">Factory &amp; Corporate Contact</h3>
          <div className="space-y-2.5 text-xs text-zinc-400">
            <div className="flex items-start gap-2.5">
              <MapPin className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />
              <span>
                R.G. Peta Village, L. Kota Mandal, Vizianagaram District, Andhra Pradesh – 535161, India.
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <Phone className="h-4 w-4 text-red-500 shrink-0" />
              <a href="tel:+919100926993" className="hover:text-white transition-colors">
                +91 91009 26993
              </a>
            </div>
            <div className="flex items-center gap-2.5">
              <Mail className="h-4 w-4 text-red-500 shrink-0" />
              <a href="mailto:marketing@maamahamaya.com" className="hover:text-white transition-colors">
                marketing@maamahamaya.com
              </a>
            </div>
            <div className="flex items-center gap-2.5">
              <ExternalLink className="h-4 w-4 text-red-500 shrink-0" />
              <a
                href="https://www.mangaltmt.in/"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white transition-colors"
              >
                https://www.mangaltmt.in/
              </a>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-zinc-900 bg-black/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-zinc-500">
          <div>
            &copy; {new Date().getFullYear()} Maa Mahamaya Industries Limited (Mangal TMT). All rights reserved.
          </div>
          <div className="flex items-center gap-4">
            <button type="button" onClick={() => setPolicyModal('privacy')} className="hover:text-zinc-300">
              Privacy Policy
            </button>
            <button type="button" onClick={() => setPolicyModal('terms')} className="hover:text-zinc-300">
              Terms &amp; Conditions
            </button>
            <Link href="/careers" className="hover:text-zinc-300">
              Careers
            </Link>
          </div>
        </div>
      </div>

      {policyModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl max-w-lg w-full p-6 space-y-4 text-zinc-200">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-bold text-white">
                {policyModal === 'privacy' ? 'Privacy Policy' : 'Terms & Conditions'}
              </h4>
              <button
                type="button"
                onClick={() => setPolicyModal(null)}
                aria-label="Close modal"
                className="p-1 rounded-lg hover:bg-zinc-800 text-zinc-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              {policyModal === 'privacy'
                ? 'Maa Mahamaya Industries Limited collects contact enquiry and job application data solely for business communication and recruitment evaluation. Uploaded resumes are encrypted at rest and accessible only to authorized recruitment personnel.'
                : 'Information published on this website is provided by Maa Mahamaya Industries Limited for general corporate, product, and recruitment reference. Product specifications and availability are subject to formal commercial confirmation.'}
            </p>
          </div>
        </div>
      )}
    </footer>
  );
}
