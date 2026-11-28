'use client';

import React, { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Eye, EyeOff, Lock, Mail, ArrowRight, Loader2, ShieldCheck, UserCheck, Briefcase, Factory, User, Sun, Moon } from 'lucide-react';
import { FactoryOSLogo } from '@/components/factoryos-logo';
import { useTheme } from '@/components/theme-context';

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { theme, toggleTheme } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>('');

  const demoAccounts = [
    { role: 'Company Admin', email: 'admin@maa-mahamaya.demo', desc: 'Full ERP Control', icon: ShieldCheck, color: 'border-indigo-500/30 hover:border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/20 text-indigo-700 dark:text-indigo-300' },
    { role: 'HR Admin', email: 'hr@maa-mahamaya.demo', desc: 'HRMS, Recruitment, Payroll', icon: UserCheck, color: 'border-pink-500/30 hover:border-pink-500 bg-pink-50/50 dark:bg-pink-950/20 text-pink-700 dark:text-pink-300' },
    { role: 'Dept Manager', email: 'manager@maa-mahamaya.demo', desc: 'Operations & Approvals', icon: Briefcase, color: 'border-amber-500/30 hover:border-amber-500 bg-amber-50/50 dark:bg-amber-950/20 text-amber-700 dark:text-amber-300' },
    { role: 'Supervisor', email: 'supervisor@maa-mahamaya.demo', desc: 'Shopfloor & Shift Tracking', icon: Factory, color: 'border-emerald-500/30 hover:border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-300' },
    { role: 'Employee', email: 'employee@maa-mahamaya.demo', desc: 'Self-Service & Payslips', icon: User, color: 'border-cyan-500/30 hover:border-cyan-500 bg-cyan-50/50 dark:bg-cyan-950/20 text-cyan-700 dark:text-cyan-300' },
    { role: 'Super Admin', email: 'superadmin@factoryos.demo', desc: 'Platform Administration', icon: ShieldCheck, color: 'border-purple-500/30 hover:border-purple-500 bg-purple-50/50 dark:bg-purple-950/20 text-purple-700 dark:text-purple-300' },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/v1/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (res.ok) {
        const destination = data.redirectUrl || '/app/dashboard';
        router.push(destination);
        router.refresh();
      } else {
        setError(data.error || 'Invalid credentials. Please try again.');
      }
    } catch {
      setError('A connection error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword('controlled-synthetic-password-2026');
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/v1/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: demoEmail, password: 'controlled-synthetic-password-2026' }),
      });

      const data = await res.json();

      if (res.ok) {
        const destination = data.redirectUrl || '/app/dashboard';
        router.push(destination);
        router.refresh();
      } else {
        setError(data.error || 'Failed to authenticate demo account. Please ensure DB is seeded.');
      }
    } catch {
      setError('Network error connecting to demo account.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <Link href="/" className="inline-flex items-center gap-2 group">
          <FactoryOSLogo size={32} variant={theme === 'dark' ? 'light' : 'dark'} />
        </Link>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle Dark/Light Mode"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
          </button>
          <Link
            href="/"
            className="text-xs font-medium text-slate-500 hover:text-indigo-600 transition flex items-center gap-1"
          >
            ← Public Website
          </Link>
        </div>
      </div>

      <div>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Enterprise Console Sign In</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Maa Mahamaya Enterprise Management System</p>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium animate-shake">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
            Work Email
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@maamahamaya.com"
              className="w-full pl-9 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 transition"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Password
            </label>
            <div className="flex items-center gap-3">
              <Link href="/forgot-password" className="text-xs text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 font-medium">
                Forgot password?
              </Link>
              <Link href="/activate" className="text-xs text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 font-medium">
                Activate Account?
              </Link>
            </div>
          </div>
          <div className="relative">
            <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
            <input
              type={showPassword ? 'text' : 'password'}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="w-full pl-9 pr-10 py-2.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 transition"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-semibold transition shadow-md shadow-indigo-600/20 flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" /> Authenticating...
            </>
          ) : (
            <>
              Sign In to Console <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>

      {/* Role Demonstration Quick Access */}
      <div className="pt-4 border-t border-slate-200/80 dark:border-slate-800">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5 text-center">
          1-Click Role-Based Demo Accounts
        </p>
        <div className="grid grid-cols-2 gap-2">
          {demoAccounts.map((acc) => {
            const Icon = acc.icon;
            return (
              <button
                key={acc.role}
                type="button"
                onClick={() => handleDemoLogin(acc.email)}
                className={`flex flex-col text-left p-2.5 rounded-lg border text-xs transition ${acc.color}`}
              >
                <div className="flex items-center gap-1.5 font-semibold">
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{acc.role}</span>
                </div>
                <span className="text-[10px] opacity-75 truncate mt-0.5">{acc.desc}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="text-center pt-2">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Have an invitation link?{' '}
          <Link href="/activate" className="font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300">
            Activate your account here
          </Link>
        </p>
      </div>
    </div>
  );
}
