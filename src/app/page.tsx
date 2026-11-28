'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  Factory,
  Cpu,
  Users,
  Layers,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  ArrowRight,
  Phone,
  Mail,
  MapPin,
  Clock,
  ExternalLink,
  Sparkles,
  BarChart3,
  Archive,
  Workflow,
  Search,
  Info,
} from 'lucide-react';
import { FactoryOSLogo } from '@/components/factoryos-logo';

type CompanyProduct = {
  id: string;
  name: string;
  sku: string;
  category: string;
  unit: string;
  price: number | null;
  materialGrade: string;
  qualityGrade: string;
  description: string;
  specifications: string;
  status: string;
  packaging: string;
};

export default function PublicHomePage() {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [activeCategory, setActiveCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<CompanyProduct | null>(null);

  const slides = [
    {
      id: 1,
      title: 'Maa Mahamaya Industries Pvt Ltd',
      subtitle: 'Steel Products Manufacturers & Suppliers',
      description:
        'Discover the company profile and steel product imagery for the works at L Kota, Vizianagaram, Andhra Pradesh.',
      badge: 'VIZIANAGARAM, ANDHRA PRADESH',
      image: '/images/maa-mahamaya/plant-aerial-overview.png',
      imageFit: 'cover',
      ctaText: 'About the Company',
      ctaHref: '#about',
      secondaryText: 'Employee Portal Login',
      secondaryHref: '/login',
    },
    {
      id: 2,
      title: 'Aerial View of the Plant',
      subtitle: 'Maa Mahamaya steel works',
      description:
        'Aerial plant image supplied for this company showcase.',
      badge: 'COMPANY-SUPPLIED IMAGE',
      image: 'https://static.wixstatic.com/media/889c9d_6f00345676204d179ea5355ce6c309fb~mv2.jpg/v1/fill/w_960,h_540,al_c/889c9d_6f00345676204d179ea5355ce6c309fb~mv2.jpg',
      imageFit: 'cover',
      ctaText: 'View Plant Information',
      ctaHref: '#infrastructure',
      secondaryText: 'Company Address',
      secondaryHref: '#contact',
    },
    {
      id: 3,
      title: 'Steel Product Range',
      subtitle: 'Product imagery',
      description:
        'Steel product image supplied for the company showcase. Confirm grades and dimensions with Maa Mahamaya Industries Pvt Ltd.',
      badge: 'PRODUCT DETAILS ON REQUEST',
      image: 'https://static.wixstatic.com/media/889c9d_2b4ccdaaa2d04bba9c0ab97316a8ecb0~mv2.jpg/v1/fill/w_960,h_540,al_c,q_85,enc_avif,quality_auto/889c9d_2b4ccdaaa2d04bba9c0ab97316a8ecb0~mv2.jpg',
      imageFit: 'cover',
      ctaText: 'Explore Steel Products',
      ctaHref: '#products',
      secondaryText: 'Company Address',
      secondaryHref: '#contact',
    },
    {
      id: 4,
      title: 'Steel Products at the Works',
      subtitle: 'Manufacturing and supply',
      description:
        'Steel products image supplied for this showcase. Availability, technical specifications and standards require confirmation.',
      badge: 'COMPANY-SUPPLIED IMAGE',
      image: 'https://static.wixstatic.com/media/4ff469_dacfa82ed4994cdca98bb9785f3351ea~mv2.png/v1/fill/w_980,h_653,al_c,q_90,usm_0.66_1.00_0.01,enc_avif,quality_auto/4ff469_dacfa82ed4994cdca98bb9785f3351ea~mv2.png',
      imageFit: 'cover',
      ctaText: 'View Product Information',
      ctaHref: '#products',
      secondaryText: 'Company Address',
      secondaryHref: '#contact',
    },
    {
      id: 5,
      title: 'Steel Processing',
      subtitle: 'Manufacturing floor',
      description:
        'A view of hot steel processing, included as supplied company imagery. Product grades and process specifications require confirmation.',
      badge: 'COMPANY-SUPPLIED IMAGE',
      image: 'https://static.wixstatic.com/media/889c9d_b25f25dcc6fc4e68979df5b5457eac60~mv2.jpg/v1/fill/w_960,h_540,al_c,q_85,enc_avif,quality_auto/Screenshot%20(142).jpg',
      imageFit: 'cover',
      ctaText: 'Explore Steel Products',
      ctaHref: '#products',
      secondaryText: 'Company Address',
      secondaryHref: '#contact',
    },
    {
      id: 6,
      title: 'Aerial View of the Works',
      subtitle: 'L Kota, Vizianagaram',
      description:
        'Plant photographs supplied for this project showcase. Operational capacity and plant details are not inferred from the images.',
      badge: 'COMPANY-SUPPLIED IMAGE',
      image: '/images/maa-mahamaya/plant-aerial-rolling-mill.png',
      imageFit: 'cover',
      ctaText: 'View Plant Information',
      ctaHref: '#infrastructure',
      secondaryText: 'Company Address',
      secondaryHref: '#contact',
    },
    {
      id: 7,
      title: 'Hot Steel Processing',
      subtitle: 'Manufacturing floor',
      description:
        'A view of hot steel processing, included as supplied company imagery. Product grades and process specifications require confirmation.',
      badge: 'STEEL PRODUCTS',
      image: '/images/maa-mahamaya/hot-steel-processing.png',
      imageFit: 'cover',
      ctaText: 'Explore Steel Products',
      ctaHref: '#products',
      secondaryText: 'Company Address',
      secondaryHref: '#contact',
    },
    {
      id: 8,
      title: 'Steel Products',
      subtitle: 'Product imagery',
      description:
        'The supplied images include TMT and bundled steel product visuals. Confirm specifications, sizes and availability with the company.',
      badge: 'PRODUCT DETAILS ON REQUEST',
      image: '/images/maa-mahamaya/steel-product-bundle.png',
      imageFit: 'cover',
      ctaText: 'View Product Information',
      ctaHref: '#products',
      secondaryText: 'Company Address',
      secondaryHref: '#contact',
    },
  ];

  // Only broad product categories are shown until approved specifications are supplied.
  const companyProducts: CompanyProduct[] = [
    {
      id: 'tmt-reinforcement',
      name: 'TMT Reinforcement Steel',
      sku: 'Specifications on request',
      category: 'TMT & Reinforcement',
      unit: 'As specified',
      price: null,
      materialGrade: 'Confirm with the company',
      qualityGrade: 'Confirm with the company',
      description: 'TMT product imagery was supplied for this company showcase. Confirm the offered range directly with Maa Mahamaya Industries Pvt Ltd.',
      specifications: 'Grades, diameters, lengths and applicable standards: to be confirmed.',
      status: 'Enquire',
      packaging: 'To be confirmed',
    },
    {
      id: 'hot-rolled-steel',
      name: 'Hot-Processed Steel Products',
      sku: 'Specifications on request',
      category: 'Steel Products',
      unit: 'As specified',
      price: null,
      materialGrade: 'Confirm with the company',
      qualityGrade: 'Confirm with the company',
      description: 'The supplied plant imagery depicts hot steel processing. Contact the company to confirm product types and current availability.',
      specifications: 'Product form, dimensions and standards: to be confirmed.',
      status: 'Enquire',
      packaging: 'To be confirmed',
    },
    {
      id: 'bundled-steel',
      name: 'Bundled Steel Products',
      sku: 'Specifications on request',
      category: 'Steel Products',
      unit: 'As specified',
      price: null,
      materialGrade: 'Confirm with the company',
      qualityGrade: 'Confirm with the company',
      description: 'Bundled steel product imagery was supplied for this showcase. Request confirmed product and order information from the company.',
      specifications: 'Grades, dimensions, quantities and availability: to be confirmed.',
      status: 'Enquire',
      packaging: 'To be confirmed',
    },
  ];

  const categories = ['All', 'TMT & Reinforcement', 'Steel Products'];
  const filteredProducts = companyProducts.filter((product) => {
    const matchesCategory = activeCategory === 'All' || product.category === activeCategory;
    const search = searchQuery.trim().toLowerCase();
    const matchesSearch = !search || [product.name, product.category, product.description]
      .some((value) => value.toLowerCase().includes(search));
    return matchesCategory && matchesSearch;
  });

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 4000);
    return () => clearInterval(timer);
  }, [slides.length]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans selection:bg-indigo-600 selection:text-white">
      {/* 1. Header Navigation */}
      <header className="sticky top-0 z-50 bg-slate-950/90 backdrop-blur-md border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 group">
            <FactoryOSLogo size={34} variant="light" />
            <Image
              src="https://bdenvirosystems.com/wp-content/uploads/2019/10/MAA-MAHAMAYA-INDUSTRIES.png"
              alt="Maa Mahamaya company logo"
              width={64}
              height={32}
              quality={90}
              sizes="64px"
              className="h-8 w-16 shrink-0 rounded bg-white object-contain p-0.5"
            />
            <div className="border-l border-slate-700 pl-3">
              <span className="block text-sm font-bold tracking-tight text-white group-hover:text-indigo-400 transition">
                MAA MAHAMAYA
              </span>
              <span className="block text-[10px] tracking-wider text-slate-400 uppercase font-mono">
                Steel Products Manufacturer & Supplier
              </span>
            </div>
          </Link>

          <nav aria-label="Main navigation" className="hidden lg:flex flex-1 items-center justify-center gap-3 xl:gap-5 text-xs font-medium text-slate-300">
            <a href="#about" className="whitespace-nowrap hover:text-indigo-400 transition">About</a>
            <a href="#products" className="whitespace-nowrap hover:text-indigo-400 transition">Products</a>
            <a href="#infrastructure" className="whitespace-nowrap hover:text-indigo-400 transition">Plant</a>
            <a href="#machinery" className="whitespace-nowrap hover:text-indigo-400 transition">Machines</a>
            <a href="#quality" className="whitespace-nowrap hover:text-indigo-400 transition">Product Details</a>
            <a href="#factoryos" className="whitespace-nowrap hover:text-indigo-400 transition">Platform</a>
            <a href="#announcements" className="whitespace-nowrap hover:text-indigo-400 transition">Updates</a>
            <a href="#contact" className="whitespace-nowrap hover:text-indigo-400 transition">Contact</a>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="shrink-0 whitespace-nowrap px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold uppercase tracking-wider rounded-lg shadow-md shadow-indigo-600/30 transition flex items-center gap-2"
            >
              <span>Employee Portal</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* 2. Hero Image Carousel */}
      <section className="relative h-[620px] md:h-[680px] w-full overflow-hidden bg-slate-900 border-b border-slate-800">
        {slides.map((slide, index) => (
          <div
            key={slide.id}
            data-slide-active={index === currentSlide ? 'true' : 'false'}
            aria-hidden={index !== currentSlide}
            className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${
              index === currentSlide ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
            }`}
          >
            {/* Background Image with Industrial Tint */}
            <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/85 to-slate-900/40 z-10" />
            <Image
              src={slide.image}
              alt={slide.title}
              fill
              priority={index === 0}
              quality={90}
              sizes="100vw"
              className={`w-full h-full filter brightness-[0.75] ${
                slide.imageFit === 'contain' ? 'object-contain object-right' : 'object-cover object-center'
              }`}
            />

            {/* Slide Content */}
            <div className="absolute inset-0 z-20 flex items-center">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
                <div className="max-w-2xl space-y-5 animate-fade-in">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-xs font-mono font-medium tracking-wide">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{slide.badge}</span>
                  </div>

                  <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-white tracking-tight leading-tight">
                    {slide.title}
                  </h1>

                  <p className="text-lg font-medium text-indigo-200">
                    {slide.subtitle}
                  </p>

                  <p className="text-sm md:text-base text-slate-300 leading-relaxed">
                    {slide.description}
                  </p>

                  <div className="pt-3 flex flex-wrap items-center gap-4">
                    <a
                      href={slide.ctaHref}
                      className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold rounded-lg shadow-lg shadow-indigo-600/30 transition flex items-center gap-2"
                    >
                      <span>{slide.ctaText}</span>
                      <ArrowRight className="w-4 h-4" />
                    </a>

                    <Link
                      href={slide.secondaryHref}
                      className="px-5 py-3 bg-slate-800/80 hover:bg-slate-700/80 text-slate-200 border border-slate-700 text-sm font-semibold rounded-lg backdrop-blur-md transition flex items-center gap-2"
                    >
                      <span>{slide.secondaryText}</span>
                      <ExternalLink className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ))}

        {/* Carousel Controls */}
        <div className="absolute bottom-6 right-8 z-30 flex items-center gap-3">
          <button
            onClick={() => setCurrentSlide((prev) => (prev === 0 ? slides.length - 1 : prev - 1))}
            className="p-2.5 rounded-full bg-slate-900/80 hover:bg-indigo-600 text-white border border-slate-700 transition"
            aria-label="Previous slide"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="flex gap-2">
            {slides.map((_, idx) => (
              <button
                key={idx}
                onClick={() => setCurrentSlide(idx)}
                className={`h-2 transition-all rounded-full ${
                  idx === currentSlide ? 'w-8 bg-indigo-500' : 'w-2 bg-slate-600 hover:bg-slate-400'
                }`}
                aria-label={`Go to slide ${idx + 1}`}
              />
            ))}
          </div>
          <button
            onClick={() => setCurrentSlide((prev) => (prev + 1) % slides.length)}
            className="p-2.5 rounded-full bg-slate-900/80 hover:bg-indigo-600 text-white border border-slate-700 transition"
            aria-label="Next slide"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </section>

      {/* 3. Verified Information & Transparent Governance Note */}
      <div className="bg-slate-900/90 border-b border-slate-800 py-3 px-4">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between text-xs text-slate-400 gap-2">
          <div className="flex items-center gap-2">
            <Info className="w-4 h-4 text-indigo-400 shrink-0" />
            <span>
              <strong>Company profile:</strong> Company name, steel products business category, supplied images and address are shown as provided. Product specifications, certifications, capacity and contact details are not published without confirmation.
            </span>
          </div>
          <div className="font-mono text-[11px] text-slate-500">
            Company: Maa Mahamaya Industries Pvt Ltd • Product certifications require confirmation
          </div>
        </div>
      </div>

      {/* 4. About Maa Mahamaya & Key Stats */}
      <section id="about" className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 text-indigo-400 font-mono text-xs font-semibold uppercase tracking-wider">
              <Factory className="w-4 h-4" />
              <span>About Maa Mahamaya</span>
            </div>

            <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
              Maa Mahamaya Industries Pvt Ltd
            </h2>

            <p className="text-slate-300 text-base leading-relaxed">
              Maa Mahamaya Industries Pvt Ltd is presented as a steel products manufacturer and supplier in L Kota, Vizianagaram, Andhra Pradesh. The plant and product photographs in this showcase were supplied for the project. Exact product specifications, capacity, certifications and commercial terms should be confirmed by the company before publication.
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-2">
              <div className="p-4 bg-slate-900/70 border border-slate-800 rounded-xl">
                <span className="block text-lg font-bold text-indigo-400">Steel products</span>
                <span className="text-xs text-slate-400 mt-1 block">Business category</span>
              </div>
              <div className="p-4 bg-slate-900/70 border border-slate-800 rounded-xl">
                <span className="block text-lg font-bold text-emerald-400">L Kota</span>
                <span className="text-xs text-slate-400 mt-1 block">Vizianagaram, Andhra Pradesh</span>
              </div>
              <div className="p-4 bg-slate-900/70 border border-slate-800 rounded-xl col-span-2 sm:col-span-1">
                <span className="block text-lg font-bold text-cyan-400">535161</span>
                <span className="text-xs text-slate-400 mt-1 block">Postal code</span>
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
                <p className="text-sm text-slate-300">
                  <strong>Steel products manufacturing and supply:</strong> This is the company business category provided for the public profile.
                </p>
              </div>
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
                <p className="text-sm text-slate-300">
                  <strong>Product information:</strong> Ask the company to confirm grades, sizes, applicable standards, availability and pricing.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 relative">
            <div className="rounded-2xl overflow-hidden border border-slate-800 shadow-2xl relative">
              <Image
                src="/images/maa-mahamaya/plant-aerial-overview.png"
                alt="Aerial plant image supplied for the Maa Mahamaya company showcase"
                width={960}
                height={540}
                sizes="(max-width: 1024px) 100vw, 42vw"
                className="w-full h-96 object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent" />
              <div className="absolute bottom-6 left-6 right-6 p-4 bg-slate-900/80 backdrop-blur-md rounded-xl border border-slate-700/60">
                <p className="text-xs font-semibold uppercase text-indigo-400 tracking-wider font-mono">Company-supplied plant image</p>
                <p className="text-sm font-bold text-white mt-1">L Kota, Vizianagaram</p>
                <p className="text-xs text-slate-400 mt-0.5">Address details are provided below.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Product Portfolio & Interactive Catalogue */}
      <section id="products" className="py-20 bg-slate-900/50 border-t border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
            <div>
              <div className="inline-flex items-center gap-2 text-indigo-400 font-mono text-xs font-semibold uppercase tracking-wider">
                <Layers className="w-4 h-4" />
                <span>Steel Products</span>
              </div>
              <h2 className="text-3xl font-extrabold text-white tracking-tight mt-1">
                Steel Products Manufacturers & Suppliers
              </h2>
              <p id="quality" className="text-sm text-slate-400 mt-1 max-w-xl">
                Product categories are based on the information and images supplied for this profile. Confirm grades, sizes, standards, availability and pricing with the company.
              </p>
            </div>

            {/* Search Bar */}
            <div className="w-full md:w-72 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                placeholder="Search steel products..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* Category Pills */}
          <div className="flex flex-wrap gap-2 mb-8 border-b border-slate-800 pb-4">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`px-4 py-2 rounded-lg text-xs font-medium transition ${
                  activeCategory === cat
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700/80'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Product Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProducts.map((p) => (
              <div
                key={p.id}
                className="bg-slate-900 border border-slate-800 hover:border-indigo-500/50 rounded-2xl p-6 transition duration-300 flex flex-col justify-between group shadow-lg shadow-black/40"
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-400 font-mono mb-2">
                    <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-indigo-300">
                      {p.sku}
                    </span>
                    <span className="text-amber-300 font-semibold">{p.status}</span>
                  </div>

                  <h3 className="text-lg font-bold text-white group-hover:text-indigo-300 transition">
                    {p.name}
                  </h3>

                  <p className="text-xs text-slate-400 mt-2 line-clamp-2 leading-relaxed">
                    {p.description}
                  </p>

                  <div className="mt-4 pt-4 border-t border-slate-800 space-y-1.5 text-xs text-slate-300">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Material Grade:</span>
                      <span className="font-mono text-slate-300">{p.materialGrade}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Quality:</span>
                      <span className="text-indigo-400">{p.qualityGrade}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">UOM:</span>
                      <span className="uppercase font-mono">{p.unit}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-800 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] uppercase font-mono text-slate-500 block">Pricing</span>
                    <span className="text-sm font-bold text-white">{p.price === null ? 'Pricing not provided' : `₹${p.price.toLocaleString()}`}</span>
                  </div>

                  <button
                    onClick={() => setSelectedProduct(p)}
                    className="px-3.5 py-1.5 bg-slate-800 hover:bg-indigo-600 text-white rounded-lg text-xs font-semibold transition flex items-center gap-1.5"
                  >
                    <span>Product Information</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {filteredProducts.length === 0 && (
            <div className="text-center py-12 text-slate-400">
              No products found matching your search. Please adjust the filters.
            </div>
          )}
        </div>
      </section>

      {/* Product Information */}
      {selectedProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-xl w-full p-6 shadow-2xl relative space-y-5">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-xs font-mono px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  {selectedProduct.sku}
                </span>
                <h3 className="text-xl font-bold text-white mt-1.5">{selectedProduct.name}</h3>
                <p className="text-xs text-slate-400">{selectedProduct.category}</p>
              </div>
              <button
                onClick={() => setSelectedProduct(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg bg-slate-800"
              >
                ✕
              </button>
            </div>

            <p className="text-sm text-slate-300">{selectedProduct.description}</p>

            <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 space-y-2 text-xs">
              <div className="flex justify-between border-b border-slate-800 pb-1.5">
                <span className="text-slate-500 font-semibold uppercase">Specifications:</span>
                <span className="text-slate-200 text-right font-mono max-w-xs">{selectedProduct.specifications}</span>
              </div>
              <div className="flex justify-between border-b border-slate-800 py-1.5">
                <span className="text-slate-500 font-semibold uppercase">Material Grade:</span>
                <span className="text-slate-200 font-mono">{selectedProduct.materialGrade}</span>
              </div>
              <div className="flex justify-between border-b border-slate-800 py-1.5">
                <span className="text-slate-500 font-semibold uppercase">Quality Assurance:</span>
                <span className="text-indigo-400">{selectedProduct.qualityGrade}</span>
              </div>
              <div className="flex justify-between pt-1.5">
                <span className="text-slate-500 font-semibold uppercase">Packaging Standards:</span>
                <span className="text-slate-300 text-right max-w-xs">{selectedProduct.packaging}</span>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                onClick={() => setSelectedProduct(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-lg"
              >
                Close
              </button>
              <a
                href="#contact"
                onClick={() => setSelectedProduct(null)}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg shadow-md shadow-indigo-600/30 flex items-center gap-1.5"
              >
                <span>View Company Address</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}

      {/* 6. Manufacturing Operations & Workflows */}
      <section id="infrastructure" className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-16 space-y-3">
          <div className="inline-flex items-center gap-2 text-indigo-400 font-mono text-xs font-semibold uppercase tracking-wider">
            <Workflow className="w-4 h-4" />
            <span>Manufacturing Overview</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            Steel Products Manufacturing & Supply
          </h2>
          <p className="text-slate-400 text-sm leading-relaxed">
            The supplied photographs show the plant, hot-steel processing and steel product imagery. Detailed process flow, product range, capacity and standards should be confirmed by Maa Mahamaya Industries Pvt Ltd.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="p-6 bg-slate-900 border border-slate-800 rounded-2xl relative overflow-hidden group hover:border-indigo-500/40 transition">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400 font-bold mb-4 font-mono">
              01
            </div>
            <h3 className="text-lg font-bold text-white mb-2">Company</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Maa Mahamaya Industries Pvt Ltd — steel products manufacturer and supplier.
            </p>
          </div>

          <div className="p-6 bg-slate-900 border border-slate-800 rounded-2xl relative overflow-hidden group hover:border-indigo-500/40 transition">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400 font-bold mb-4 font-mono">
              02
            </div>
            <h3 className="text-lg font-bold text-white mb-2">Business Location</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              R.G Peta Village, L Kota Mandal, Vizianagaram, Andhra Pradesh, India.
            </p>
          </div>

          <div className="p-6 bg-slate-900 border border-slate-800 rounded-2xl relative overflow-hidden group hover:border-indigo-500/40 transition">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400 font-bold mb-4 font-mono">
              03
            </div>
            <h3 className="text-lg font-bold text-white mb-2">Product Range</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              TMT and other steel product imagery is included. Confirm the products currently offered with the company.
            </p>
          </div>

          <div className="p-6 bg-slate-900 border border-slate-800 rounded-2xl relative overflow-hidden group hover:border-indigo-500/40 transition">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400 font-bold mb-4 font-mono">
              04
            </div>
            <h3 className="text-lg font-bold text-white mb-2">Specifications</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Grades, dimensions, certifications, capacity, pricing and delivery details are not stated until verified.
            </p>
          </div>
        </div>
      </section>

      {/* 7. Machinery & Technology Section */}
      <section id="machinery" className="py-20 bg-slate-900/60 border-t border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-5 space-y-6">
              <div className="inline-flex items-center gap-2 text-indigo-400 font-mono text-xs font-semibold uppercase tracking-wider">
                <Cpu className="w-4 h-4" />
                <span>Plant Images</span>
              </div>
              <h2 className="text-3xl font-extrabold text-white tracking-tight">
                Plant and Steel Processing
              </h2>
              <p className="text-slate-300 text-sm leading-relaxed">
                These company-supplied photographs provide a visual introduction to the works and steel processing. Specific machine models, maintenance arrangements and production capacity have not been independently verified and are intentionally not claimed here.
              </p>
              <div className="space-y-3 text-xs text-slate-300">
                <div className="p-3 bg-slate-800/80 rounded-xl border border-slate-700/60 flex items-center justify-between">
                  <span className="font-semibold text-white">Plant equipment details</span>
                  <span className="text-indigo-400 font-mono">Confirm with company</span>
                </div>
                <div className="p-3 bg-slate-800/80 rounded-xl border border-slate-700/60 flex items-center justify-between">
                  <span className="font-semibold text-white">Production capacity</span>
                  <span className="text-emerald-400 font-mono">Confirm with company</span>
                </div>
                <div className="p-3 bg-slate-800/80 rounded-xl border border-slate-700/60 flex items-center justify-between">
                  <span className="font-semibold text-white">Product standards</span>
                  <span className="text-cyan-400 font-mono">Confirm with company</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-xl overflow-hidden border border-slate-800 bg-slate-950 p-4">
                  <Image
                    src="/images/maa-mahamaya/plant-aerial-rolling-mill.png"
                    alt="Aerial view of the plant supplied for the company showcase"
                    width={960}
                    height={540}
                    sizes="(max-width: 640px) 100vw, 50vw"
                    className="w-full h-44 object-cover rounded-lg mb-3"
                  />
                  <h4 className="font-bold text-white text-sm">Plant Overview</h4>
                  <p className="text-xs text-slate-400 mt-1">Company-supplied aerial photograph.</p>
                </div>
                <div className="rounded-xl overflow-hidden border border-slate-800 bg-slate-950 p-4">
                  <Image
                    src="/images/maa-mahamaya/hot-steel-processing.png"
                    alt="Hot steel processing shown in a supplied plant photograph"
                    width={960}
                    height={540}
                    sizes="(max-width: 640px) 100vw, 50vw"
                    className="w-full h-44 object-cover rounded-lg mb-3"
                  />
                  <h4 className="font-bold text-white text-sm">Steel Processing</h4>
                  <p className="text-xs text-slate-400 mt-1">Company-supplied manufacturing-floor photograph.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 8. Why We Use FactoryOS AI */}
      <section id="factoryos" className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-16 space-y-3">
          <div className="inline-flex items-center gap-2 text-indigo-400 font-mono text-xs font-semibold uppercase tracking-wider">
            <Sparkles className="w-4 h-4" />
            <span>Integrated Operating System</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            FactoryOS for Maa Mahamaya Operations
          </h2>
          <p className="text-slate-400 text-sm leading-relaxed">
            This local demonstration brings together role-based HR, attendance, recruitment, inventory, production, machinery, safety and reporting workflows. Sample operational records in the application are demonstration data, not verified company performance.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="p-6 bg-slate-900 border border-slate-800 rounded-2xl space-y-4">
            <div className="w-12 h-12 rounded-xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <Users className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-white">Full HRMS & Isolated Payroll</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Complete employee lifecycle management from recruitment and digital onboarding invitations to shift attendance, leave approvals, and private, downloadable PDF payslips with strict role isolation.
            </p>
          </div>

          <div className="p-6 bg-slate-900 border border-slate-800 rounded-2xl space-y-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Archive className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-white">Strict BOM & Stock Controls</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Every production order requires valid raw materials backed by Bill of Materials formulas. No inventory is depleted without auditable stock movements and supervisor verification.
            </p>
          </div>

          <div className="p-6 bg-slate-900 border border-slate-800 rounded-2xl space-y-4">
            <div className="w-12 h-12 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400">
              <BarChart3 className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-white">AI Co-Pilot & Executive Reports</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Context-aware natural language assistant answers critical business questions on low stock, machine breakdowns, and monthly targets without exposing confidential payroll data to unauthorized roles.
            </p>
          </div>
        </div>
      </section>

      {/* 9. Company Announcements & Notices */}
      <section id="announcements" className="py-16 bg-slate-900/40 border-t border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-8">
            <div>
              <span className="text-xs font-mono uppercase text-indigo-400 font-semibold tracking-wider">Company Profile</span>
              <h2 className="text-2xl font-bold text-white mt-1">Maa Mahamaya Industries Pvt Ltd</h2>
            </div>
            <span className="text-xs text-slate-400">Company information provided for this showcase</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-5 bg-slate-900 border border-slate-800 rounded-xl space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
                <span className="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300">Business</span>
                <span>Provided</span>
              </div>
              <h4 className="font-bold text-white text-sm">Steel Products Manufacturer & Supplier</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                The business category supplied for the company profile is steel products manufacturing and supply.
              </p>
            </div>

            <div className="p-5 bg-slate-900 border border-slate-800 rounded-xl space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">Products</span>
                <span>Details on request</span>
              </div>
              <h4 className="font-bold text-white text-sm">Product range and specifications</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Confirm product grades, sizes, standards, availability and pricing with the company. No unverified values are listed here.
              </p>
            </div>

            <div className="p-5 bg-slate-900 border border-slate-800 rounded-xl space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
                <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300">Location</span>
                <span>Provided</span>
              </div>
              <h4 className="font-bold text-white text-sm">L Kota, Vizianagaram</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                The full works address and postal code are shown below.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 10. Contact & Plant Location */}
      <section id="contact" className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-5 space-y-6">
            <div className="inline-flex items-center gap-2 text-indigo-400 font-mono text-xs font-semibold uppercase tracking-wider">
              <MapPin className="w-4 h-4" />
              <span>Plant & Office Location</span>
            </div>

            <h2 className="text-3xl font-extrabold text-white tracking-tight">
              Maa Mahamaya Industries Pvt Ltd
            </h2>

            <p className="text-slate-300 text-sm leading-relaxed">
              Steel products manufacturing and supply. Use the works address below; no company email, phone number or business hours were supplied for publication.
            </p>

            <div className="space-y-4 text-sm text-slate-300 pt-2">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-white block">Works address:</strong>
                  <span>L Kota (Mandal), R.G Peta (Village), L Kota, Vizianagaram, Andhra Pradesh, India - 535161</span>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Mail className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-white block">Email:</strong>
                  <span>Not provided for this profile</span>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Phone className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-white block">Phone:</strong>
                  <span>Not provided for this profile</span>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Clock className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-white block">Business hours:</strong>
                  <span>Not provided for this profile</span>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-xl">
            <h3 className="text-xl font-bold text-white mb-2">Company details</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              For product enquiries, contact Maa Mahamaya Industries Pvt Ltd at its works address. A public phone number and email address were not supplied for this profile.
            </p>
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl border border-slate-800 bg-slate-950">
                <p className="text-xs font-semibold uppercase tracking-wide text-indigo-300">Business</p>
                <p className="mt-2 text-sm text-slate-200">Steel products manufacturing and supply</p>
              </div>
              <div className="p-4 rounded-xl border border-slate-800 bg-slate-950">
                <p className="text-xs font-semibold uppercase tracking-wide text-indigo-300">Product details</p>
                <p className="mt-2 text-sm text-slate-200">Confirm grades, dimensions, standards and availability directly with the company.</p>
              </div>
            </div>
            <a
              href="https://www.google.com/maps/search/?api=1&query=R.G+Peta%2C+L+Kota%2C+Vizianagaram%2C+Andhra+Pradesh+535161"
              target="_blank"
              rel="noreferrer"
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500"
            >
              <MapPin className="h-4 w-4" />
              View location on map
              <ExternalLink className="h-4 w-4" />
            </a>
          </div>
        </div>
      </section>

      {/* 11. Employee Portal Access Banner */}
      <section className="py-12 bg-gradient-to-r from-indigo-900 via-indigo-950 to-slate-950 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="space-y-1 text-center sm:text-left">
            <h3 className="text-xl font-bold text-white">Maa Mahamaya Employee Portal & Console</h3>
            <p className="text-xs text-indigo-200">
              Authorized personnel sign in to view personal attendance, payslips, shift schedules, and operational modules.
            </p>
          </div>
          <Link
            href="/login"
            className="px-6 py-3 bg-white text-indigo-950 hover:bg-slate-100 text-xs font-bold uppercase tracking-wider rounded-lg shadow-xl transition flex items-center gap-2 shrink-0"
          >
            <span>Access Employee Console</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* 12. Professional Industrial Footer */}
      <footer className="bg-slate-950 border-t border-slate-800/80 py-12 text-slate-400 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-4 gap-8 mb-10">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <FactoryOSLogo size={28} variant="light" />
              <span className="font-bold text-white text-sm">MAA MAHAMAYA</span>
            </div>
            <p className="text-slate-400 text-xs leading-relaxed">
              Maa Mahamaya Industries Pvt Ltd — steel products manufacturer and supplier in L Kota, Vizianagaram, Andhra Pradesh.
            </p>
          </div>

          <div>
            <h4 className="font-semibold text-white uppercase text-xs tracking-wider mb-3">Enterprise Links</h4>
            <ul className="space-y-2">
              <li><a href="#about" className="hover:text-white transition">About the Company</a></li>
              <li><a href="#products" className="hover:text-white transition">Product Catalogue</a></li>
              <li><a href="#infrastructure" className="hover:text-white transition">Plant Infrastructure</a></li>
              <li><a href="#machinery" className="hover:text-white transition">Machine Assets</a></li>
              <li><a href="#quality" className="hover:text-white transition">Product Specifications</a></li>
            </ul>
          </div>

          <div>
            <h4 className="font-semibold text-white uppercase text-xs tracking-wider mb-3">Operating Portals</h4>
            <ul className="space-y-2">
              <li><Link href="/login" className="hover:text-white transition">Employee Sign In</Link></li>
              <li><Link href="/activate" className="hover:text-white transition">Account Activation</Link></li>
              <li><Link href="/login" className="hover:text-white transition">HR & Payroll Portal</Link></li>
              <li><Link href="/login" className="hover:text-white transition">Shopfloor Supervisor Desk</Link></li>
              <li><Link href="/login" className="hover:text-white transition">Executive Dashboard</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-semibold text-white uppercase text-xs tracking-wider mb-3">Works Address</h4>
            <p className="leading-relaxed">
              L Kota (Mandal), R.G Peta (Village), L Kota, Vizianagaram, Andhra Pradesh, India - 535161
            </p>
            <div className="mt-3 inline-block px-2.5 py-1 rounded bg-slate-900 border border-slate-800 text-[10px] text-indigo-400 font-mono">
              Powered by FactoryOS AI
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 border-t border-slate-900 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-slate-500">
          <p>© {new Date().getFullYear()} Maa Mahamaya Industries Pvt Ltd.</p>
          <p>Product specifications and company contact details require confirmation.</p>
        </div>
      </footer>
    </div>
  );
}
