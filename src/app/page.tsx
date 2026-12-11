'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronRight,
  Factory,
  Flame,
  Leaf,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Wrench,
  ExternalLink,
} from 'lucide-react';
import { CorporateHeader } from '@/components/public/CorporateHeader';
import { CorporateFooter } from '@/components/public/CorporateFooter';

const MANUFACTURING_STEPS = [
  { step: '01', title: 'Raw Materials', desc: 'Iron ore, coal, and fluxing agents prepared for reduction.' },
  { step: '02', title: 'Sponge Iron / DRI', desc: 'Direct Reduced Iron produced in rotary kiln operations.' },
  { step: '03', title: 'Steel Melting Shop', desc: 'Controlled melting of sponge iron and scrap into liquid steel.' },
  { step: '04', title: 'Ladle Refining', desc: 'Metallurgical refining for chemical consistency.' },
  { step: '05', title: 'Continuous Casting', desc: 'Solidification of refined molten steel.' },
  { step: '06', title: 'MS Billets', desc: 'Uniform semi-finished billets for rolling.' },
  { step: '07', title: 'Rolling Mill', desc: 'Hot rolling and thermo-mechanical treatment.' },
  { step: '08', title: 'TMT Bars', desc: 'High-strength Mangal TMT reinforcement bars.' },
  { step: '09', title: 'Quality Inspection', desc: 'In-house laboratory verification and testing.' },
  { step: '10', title: 'Finished Goods / Dispatch', desc: 'Bundled and dispatched to project sites.' },
];

const PRODUCTS = [
  {
    name: 'Mangal TMT Rebars',
    tag: 'Primary Reinforcement Steel',
    image: '/images/maa-mahamaya/steel-product-bundle.png',
    desc: 'Thermo-mechanically treated reinforcement steel engineered for structural strength, bendability, and weldability.',
    applications: ['Residential construction', 'Commercial buildings', 'Infrastructure', 'Industrial projects'],
  },
  {
    name: 'MS Billets',
    tag: 'Semi-Finished Steel',
    image: '/images/maa-mahamaya/hot-steel-processing.png',
    desc: 'Continuous-cast mild steel billets serving as feedstock for rolling mills and downstream steel processing.',
    applications: ['TMT bar rolling', 'Structural sections', 'Industrial forging', 'Wire rod feedstock'],
  },
  {
    name: 'Sponge Iron (DRI)',
    tag: 'Iron-Bearing Feedstock',
    image: '/images/maa-mahamaya/plant-aerial-rolling-mill.png',
    desc: 'Direct Reduced Iron produced as a metallic iron-bearing raw material for steel melting operations.',
    applications: ['Steel melting shops', 'Induction furnaces', 'Electric arc furnaces', 'Billet production'],
  },
  {
    name: 'Fly Ash Bricks',
    tag: 'By-Product Construction Material',
    image: '/images/maa-mahamaya/plant-aerial-overview.png',
    desc: 'Associated masonry products manufactured using suitable industrial by-products from plant operations.',
    applications: ['Masonry walls', 'Industrial partitions', 'Commercial structures', 'Boundary works'],
  },
  {
    name: 'Bricks and Blocks',
    tag: 'Construction Products',
    image: '/images/maa-mahamaya/plant-aerial-overview.png',
    desc: 'Building blocks and bricks supporting civil construction and regional infrastructure works.',
    applications: ['Residential housing', 'Institutional buildings', 'Compound walls', 'Civil works'],
  },
];

const MILESTONES = [
  { era: 'Early 2000s', title: 'Company Establishment', desc: 'Maa Mahamaya Industries Limited was founded in Vizianagaram District, Andhra Pradesh.' },
  { era: 'Facility Setup', title: 'Manufacturing Plant Development', desc: 'Core iron-making and steel-processing units established at R.G. Peta Village, L. Kota Mandal.' },
  { era: 'Integration', title: 'Integrated Steel Operations', desc: 'Expanded into interconnected DRI, steel melting, continuous casting, rolling, and captive power.' },
  { era: 'Brand Growth', title: 'Mangal TMT Brand Development', desc: 'Launched Mangal TMT reinforcement bars serving construction and infrastructure projects.' },
  { era: 'Ongoing', title: 'Operational Modernization', desc: 'Continued focus on process monitoring, quality control, and capacity readiness.' },
];

const HERO_SLIDES = [
  { src: '/images/maa-mahamaya/plant-aerial-overview.png', alt: 'Maa Mahamaya Industries Limited Integrated Steel Plant Aerial View' },
  { src: '/images/maa-mahamaya/hot-steel-processing.png', alt: 'Hot steel rolling and processing at Maa Mahamaya Industries' },
  { src: '/images/maa-mahamaya/plant-aerial-rolling-mill.png', alt: 'Integrated rolling mill complex in Vizianagaram' },
  { src: '/images/maa-mahamaya/steel-product-bundle.png', alt: 'Mangal TMT reinforcement steel bar bundles' },
];

export default function PublicHomePage() {
  const [heroSlideIdx, setHeroSlideIdx] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setHeroSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 3000);
    return () => clearInterval(timer);
  }, []);
  const [enquiry, setEnquiry] = useState({
    name: '',
    email: '',
    phone: '',
    company: '',
    enquiryType: 'Product enquiry',
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleEnquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/v1/careers/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(enquiry),
      });
      const data = await res.json();
      if (res.ok) {
        setFeedback({ type: 'success', text: data.message });
        setEnquiry({ name: '', email: '', phone: '', company: '', enquiryType: 'Product enquiry', message: '' });
      } else {
        setFeedback({ type: 'error', text: data.error || 'Failed to submit enquiry.' });
      }
    } catch {
      setFeedback({ type: 'error', text: 'Network error. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  const orgJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Maa Mahamaya Industries Limited',
    alternateName: 'Mangal TMT',
    url: 'https://www.mangaltmt.in/',
    telephone: '+91-91009-26993',
    email: 'marketing@maamahamaya.com',
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'R.G. Peta Village, L. Kota Mandal',
      addressLocality: 'Vizianagaram District',
      addressRegion: 'Andhra Pradesh',
      postalCode: '535161',
      addressCountry: 'IN',
    },
  };

  return (
    <div className="min-h-screen bg-white text-zinc-900 flex flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd) }}
      />
      <CorporateHeader activePath="/" />

      <main className="flex-1">
        {/* B. HERO SECTION */}
        <section className="relative bg-zinc-950 text-white overflow-hidden">
          <div className="absolute inset-0">
            {HERO_SLIDES.map((slide, idx) => (
              <Image
                key={slide.src}
                src={slide.src}
                alt={slide.alt}
                fill
                priority={idx === 0}
                className={`object-cover transition-all duration-[3000ms] ease-in-out ${
                  idx === heroSlideIdx ? 'opacity-35 scale-105' : 'opacity-0 scale-100'
                }`}
              />
            ))}
            <div className="absolute inset-0 bg-gradient-to-r from-zinc-950 via-zinc-950/85 to-zinc-950/45" />
          </div>

          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28 grid lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-600/20 border border-red-500/40 text-red-300 text-xs font-bold tracking-wider uppercase">
                <Factory className="h-3.5 w-3.5" />
                Maa Mahamaya Industries Limited · Mangal TMT
              </div>
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-[1.08]">
                Building Strength. <span className="text-red-500">Shaping the Future.</span>
              </h1>
              <p className="text-base sm:text-lg text-zinc-300 max-w-2xl leading-relaxed">
                Maa Mahamaya Industries Limited combines integrated steel manufacturing, advanced technology
                and a commitment to quality to produce reliable steel solutions for infrastructure,
                construction and industrial development.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <a
                  href="#products"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm transition-colors shadow-lg shadow-red-950/40"
                >
                  Explore Our Products <ArrowRight className="h-4 w-4" />
                </a>
                <a
                  href="#about"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-700 text-white font-semibold text-sm transition-colors"
                >
                  About Maa Mahamaya
                </a>
                <Link
                  href="/careers"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-red-500/40 text-red-300 hover:bg-red-950/40 font-semibold text-sm transition-colors"
                >
                  Careers at MMIL
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6 grid grid-cols-2 gap-3">
              <div className="relative h-44 sm:h-52 rounded-2xl overflow-hidden border border-zinc-800 shadow-2xl">
                <Image src="/images/maa-mahamaya/hot-steel-processing.png" alt="Hot steel rolling and processing" fill className="object-cover" />
              </div>
              <div className="relative h-44 sm:h-52 rounded-2xl overflow-hidden border border-zinc-800 shadow-2xl">
                <Image src="/images/maa-mahamaya/steel-product-bundle.png" alt="Mangal TMT steel bar bundles" fill className="object-cover" />
              </div>
              <div className="col-span-2 relative h-48 sm:h-56 rounded-2xl overflow-hidden border border-zinc-800 shadow-2xl">
                <Image src="/images/maa-mahamaya/plant-aerial-rolling-mill.png" alt="Integrated rolling mill complex" fill className="object-cover" />
              </div>
            </div>
          </div>
        </section>

        {/* I. COMPANY HIGHLIGHTS (Verified Facts Only) */}
        <section className="bg-zinc-900 text-white border-y border-zinc-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <div className="text-xs uppercase tracking-wider text-zinc-400 font-semibold">Established</div>
              <div className="text-xl sm:text-2xl font-black text-white mt-1">Early 2000s</div>
            </div>
            <div>
              <div className="text-xs uppercase tracking-wider text-zinc-400 font-semibold">Plant Location</div>
              <div className="text-xl sm:text-2xl font-black text-white mt-1">Vizianagaram, AP</div>
            </div>
            <div>
              <div className="text-xs uppercase tracking-wider text-zinc-400 font-semibold">Flagship Brand</div>
              <div className="text-xl sm:text-2xl font-black text-red-500 mt-1">Mangal TMT</div>
            </div>
            <div>
              <div className="text-xs uppercase tracking-wider text-zinc-400 font-semibold">Operation Model</div>
              <div className="text-xl sm:text-2xl font-black text-white mt-1">Integrated Steel</div>
            </div>
          </div>
        </section>

        {/* C. ABOUT THE COMPANY */}
        <section id="about" className="py-16 lg:py-24 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6 space-y-5">
              <div className="text-xs font-bold uppercase tracking-widest text-red-600">About Maa Mahamaya Industries Limited</div>
              <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-zinc-900">
                Integrated Steel Manufacturing in Andhra Pradesh
              </h2>
              <p className="text-zinc-600 leading-relaxed">
                Maa Mahamaya Industries Limited (MMIL) is an integrated steel manufacturing company located at
                R.G. Peta Village, L. Kota Mandal, Vizianagaram District, Andhra Pradesh. Established in the
                early 2000s, the company has grown into a multi-unit steel complex marketing its reinforcement
                bars under the trusted <strong>Mangal TMT</strong> brand.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-sm">
                {[
                  'Sponge Iron / DRI Production',
                  'Steel Melting & Refining',
                  'MS Billet Production',
                  'TMT Bar Rolling Mill',
                  'Captive Power Generation',
                  'Quality Assurance & QC Lab',
                ].map((item) => (
                  <div key={item} className="flex items-center gap-2 text-zinc-800 font-medium">
                    <CheckCircle2 className="h-4 w-4 text-red-600 shrink-0" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="lg:col-span-6 relative h-80 sm:h-96 rounded-2xl overflow-hidden shadow-xl border border-zinc-200">
              <Image
                src="/images/maa-mahamaya/plant-aerial-rolling-mill.png"
                alt="Maa Mahamaya Industries Limited Plant Complex"
                fill
                className="object-cover"
              />
            </div>
          </div>
        </section>

        {/* D. COMPANY HISTORY / MILESTONES */}
        <section className="py-16 bg-zinc-50 border-y border-zinc-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-2xl">
              <div className="text-xs font-bold uppercase tracking-widest text-red-600">Our Journey</div>
              <h2 className="text-3xl font-black text-zinc-900 mt-1">Company Milestones</h2>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {MILESTONES.map((m) => (
                <div key={m.title} className="bg-white rounded-xl p-5 border border-zinc-200 shadow-sm space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-red-600">{m.era}</div>
                  <h3 className="font-bold text-zinc-900 text-sm">{m.title}</h3>
                  <p className="text-xs text-zinc-600 leading-relaxed">{m.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* E. MANUFACTURING CAPABILITIES */}
        <section id="manufacturing" className="py-16 lg:py-24 bg-zinc-950 text-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="max-w-3xl space-y-3">
              <div className="text-xs font-bold uppercase tracking-widest text-red-500">Integrated Workflow</div>
              <h2 className="text-3xl sm:text-4xl font-black">From Raw Materials to Finished Mangal TMT</h2>
              <p className="text-zinc-400 text-sm sm:text-base">
                Every stage—supported by captive power generation, waste heat recovery boilers, pollution-control
                systems, and our in-house QC laboratory—ensures end-to-end process control.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {MANUFACTURING_STEPS.map((s) => (
                <div key={s.step} className="rounded-xl bg-zinc-900 border border-zinc-800 p-4 space-y-2 hover:border-red-500/50 transition-colors">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-bold text-red-500">STAGE {s.step}</span>
                    <ChevronRight className="h-4 w-4 text-zinc-600" />
                  </div>
                  <h3 className="font-bold text-sm text-white">{s.title}</h3>
                  <p className="text-xs text-zinc-400 leading-relaxed">{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* F. PRODUCTS SECTION */}
        <section id="products" className="py-16 lg:py-24 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-widest text-red-600">Product Portfolio</div>
                <h2 className="text-3xl sm:text-4xl font-black text-zinc-900 mt-1">Steel &amp; Construction Solutions</h2>
              </div>
              <a href="#contact" className="inline-flex items-center gap-1.5 text-sm font-bold text-red-600 hover:text-red-700">
                Request Technical Specifications <ArrowRight className="h-4 w-4" />
              </a>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {PRODUCTS.map((p) => (
                <div key={p.name} className="rounded-2xl border border-zinc-200 overflow-hidden bg-white shadow-sm hover:shadow-md transition-shadow flex flex-col">
                  <div className="relative h-48 bg-zinc-100">
                    <Image src={p.image} alt={p.name} fill className="object-cover" />
                    <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-zinc-950/85 text-white text-[10px] font-bold uppercase tracking-wider">
                      {p.tag}
                    </span>
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-2">
                      <h3 className="text-lg font-bold text-zinc-900">{p.name}</h3>
                      <p className="text-xs text-zinc-600 leading-relaxed">{p.desc}</p>
                      <div className="pt-2 flex flex-wrap gap-1.5">
                        {p.applications.map((app) => (
                          <span key={app} className="px-2 py-0.5 rounded bg-zinc-100 text-zinc-700 text-[11px] font-medium">
                            {app}
                          </span>
                        ))}
                      </div>
                    </div>
                    <a
                      href="#contact"
                      className="inline-flex items-center gap-1 text-xs font-bold text-red-600 hover:text-red-700 pt-2 border-t border-zinc-100"
                    >
                      Enquire About {p.name} <ArrowRight className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* G. QUALITY & H. SUSTAINABILITY */}
        <section id="quality" className="py-16 bg-zinc-50 border-y border-zinc-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-3xl space-y-3">
              <div className="text-xs font-bold uppercase tracking-widest text-red-600">Quality &amp; Sustainability</div>
              <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-zinc-900">
                Precision Testing &amp; Responsible Manufacturing
              </h2>
            </div>

            <div className="grid lg:grid-cols-2 gap-8">
            <div className="bg-white rounded-2xl p-8 border border-zinc-200 space-y-4">
              <div className="inline-flex p-2.5 rounded-xl bg-red-50 text-red-600">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <h2 className="text-2xl font-black text-zinc-900">Quality &amp; Technology</h2>
              <p className="text-sm text-zinc-600 leading-relaxed">
                Our Quality Assurance Plan covers raw-material inspection, melt-shop chemical monitoring,
                rolling-mill process control, and finished-product testing to ensure reliable product
                consistency and customer trust across every batch.
              </p>
              <ul className="space-y-2 text-xs font-medium text-zinc-700">
                <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-red-600" /> Dedicated Quality Control Laboratory</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-red-600" /> Continuous Process Monitoring &amp; Testing</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-red-600" /> Batch Traceability &amp; Dispatch Inspection</li>
              </ul>
            </div>

            <div id="sustainability" className="bg-white rounded-2xl p-8 border border-zinc-200 space-y-4">
              <div className="inline-flex p-2.5 rounded-xl bg-emerald-50 text-emerald-700">
                <Leaf className="h-6 w-6" />
              </div>
              <h2 className="text-2xl font-black text-zinc-900">Sustainability &amp; Responsibility</h2>
              <p className="text-sm text-zinc-600 leading-relaxed">
                Maa Mahamaya Industries Limited prioritizes resource efficiency, responsible manufacturing,
                waste-heat recovery for captive power, industrial by-product reuse (including fly ash bricks),
                pollution-control systems, and green-belt development around the plant.
              </p>
              <ul className="space-y-2 text-xs font-medium text-zinc-700">
                <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-600" /> Waste Heat Recovery &amp; Energy Efficiency</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-600" /> Industrial By-Product Utilization</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-600" /> Pollution-Control Equipment &amp; Green Belt</li>
              </ul>
            </div>
          </div>
          </div>
        </section>

        {/* J. WHY CHOOSE MANGAL TMT & K. APPLICATIONS */}
        <section className="py-16 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="max-w-3xl space-y-3">
              <div className="text-xs font-bold uppercase tracking-widest text-red-600">Why Choose Mangal TMT</div>
              <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-zinc-900">
                Built for Strength, Consistency &amp; Trust
              </h2>
            </div>

            <div className="grid md:grid-cols-4 gap-5">
              {[
                { icon: Factory, title: 'Integrated Manufacturing', desc: 'In-house DRI, melting, casting, and rolling under one roof.' },
                { icon: ShieldCheck, title: 'Quality Assurance', desc: 'Strict laboratory testing and process verification.' },
                { icon: Flame, title: 'Controlled Metallurgy', desc: 'Consistent strength and structural reliability.' },
                { icon: Wrench, title: 'Customer Focus', desc: 'Responsive supply for residential and infrastructure projects.' },
              ].map((item) => (
                <div key={item.title} className="p-5 rounded-xl border border-zinc-200 bg-zinc-50/70 space-y-2">
                  <item.icon className="h-5 w-5 text-red-600" />
                  <h3 className="font-bold text-sm text-zinc-900">{item.title}</h3>
                  <p className="text-xs text-zinc-600 leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>

            <div className="rounded-2xl bg-zinc-950 text-white p-8 flex flex-col lg:flex-row items-center justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <div className="text-xs font-bold uppercase tracking-widest text-red-400">Applications &amp; Industries</div>
                <h3 className="text-2xl font-black">Trusted Across Construction &amp; Infrastructure</h3>
                <p className="text-xs sm:text-sm text-zinc-400">
                  Residential housing, commercial complexes, industrial facilities, roads, bridges, and regional real estate development.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {['Residential', 'Commercial', 'Infrastructure', 'Industrial', 'Roads & Bridges'].map((tag) => (
                  <span key={tag} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-semibold">
                    <Building2 className="h-3.5 w-3.5 text-red-500" /> {tag}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* L. CONTACT SECTION */}
        <section id="contact" className="py-16 lg:py-24 bg-zinc-50 border-t border-zinc-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-10">
            <div className="lg:col-span-5 space-y-6">
              <div>
                <div className="text-xs font-bold uppercase tracking-widest text-red-600">Contact Us</div>
                <h2 className="text-3xl font-black text-zinc-900 mt-1">Get in Touch With MMIL</h2>
                <p className="text-sm text-zinc-600 mt-2">
                  Reach our team for product enquiries, dealership opportunities, supplier registrations, or career inquiries.
                </p>
              </div>

              <div className="bg-white rounded-2xl p-6 border border-zinc-200 space-y-4 text-sm">
                <div className="flex items-start gap-3">
                  <MapPin className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-zinc-900">Maa Mahamaya Industries Limited (Mangal TMT)</div>
                    <div className="text-xs text-zinc-600 mt-0.5">
                      R.G. Peta Village, L. Kota Mandal, Vizianagaram District, Andhra Pradesh – 535161, India.
                    </div>
                    <a
                      href="https://maps.google.com/?q=R.G.+Peta+Village+L.+Kota+Mandal+Vizianagaram+Andhra+Pradesh+535161"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 mt-1 hover:underline"
                    >
                      Open in Google Maps <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Phone className="h-5 w-5 text-red-600 shrink-0" />
                  <a href="tel:+919100926993" className="font-semibold text-zinc-800 hover:text-red-600">
                    +91 91009 26993
                  </a>
                </div>
                <div className="flex items-center gap-3">
                  <Mail className="h-5 w-5 text-red-600 shrink-0" />
                  <a href="mailto:marketing@maamahamaya.com" className="font-semibold text-zinc-800 hover:text-red-600">
                    marketing@maamahamaya.com
                  </a>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 bg-white rounded-2xl p-6 sm:p-8 border border-zinc-200 shadow-sm">
              <h3 className="text-lg font-bold text-zinc-900 mb-4">Send an Enquiry</h3>
              <form onSubmit={handleEnquirySubmit} className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">Name *</label>
                    <input
                      required
                      type="text"
                      value={enquiry.name}
                      onChange={(e) => setEnquiry({ ...enquiry, name: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">Email *</label>
                    <input
                      required
                      type="email"
                      value={enquiry.email}
                      onChange={(e) => setEnquiry({ ...enquiry, email: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                    />
                  </div>
                </div>
                <div className="grid sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">Phone</label>
                    <input
                      type="tel"
                      value={enquiry.phone}
                      onChange={(e) => setEnquiry({ ...enquiry, phone: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">Company</label>
                    <input
                      type="text"
                      value={enquiry.company}
                      onChange={(e) => setEnquiry({ ...enquiry, company: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">Enquiry Type</label>
                    <select
                      value={enquiry.enquiryType}
                      onChange={(e) => setEnquiry({ ...enquiry, enquiryType: e.target.value })}
                      className="w-full px-3 py-2.5 rounded-lg border border-zinc-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-500"
                    >
                      <option value="Product enquiry">Product enquiry</option>
                      <option value="Dealer/distributor enquiry">Dealer/distributor enquiry</option>
                      <option value="Business enquiry">Business enquiry</option>
                      <option value="Supplier enquiry">Supplier enquiry</option>
                      <option value="Careers">Careers</option>
                      <option value="General enquiry">General enquiry</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Message *</label>
                  <textarea
                    required
                    rows={4}
                    value={enquiry.message}
                    onChange={(e) => setEnquiry({ ...enquiry, message: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                  />
                </div>
                {feedback && (
                  <div
                    className={`p-3 rounded-lg text-xs font-semibold ${
                      feedback.type === 'success'
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-red-50 text-red-800 border border-red-200'
                    }`}
                  >
                    {feedback.text}
                  </div>
                )}
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white font-bold text-sm transition-colors"
                >
                  {submitting ? 'Sending...' : 'Submit Enquiry'} <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            </div>
          </div>
        </section>
      </main>

      <CorporateFooter />
    </div>
  );
}
