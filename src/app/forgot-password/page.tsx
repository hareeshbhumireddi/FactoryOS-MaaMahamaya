'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Loader2, Mail, ArrowLeft } from 'lucide-react';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch('/api/v1/auth/password-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'request', email }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to process request.');
      setMessage(data.demoResetUrl
        ? `Reset link (demo only): ${data.demoResetUrl}`
        : data.message);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to process request.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-8 text-white">
        <Link href="/login" className="inline-flex items-center gap-2 text-xs text-slate-400 hover:text-white">
          <ArrowLeft className="h-4 w-4" /> Back to login
        </Link>
        <h1 className="mt-6 text-2xl font-bold">Forgot password</h1>
        <p className="mt-1 text-sm text-slate-400">Enter your work email to request a secure reset link.</p>
        {message && <div className="mt-5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300 break-all">{message}</div>}
        {error && <div className="mt-5 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">{error}</div>}
        <form onSubmit={submit} className="mt-6 space-y-4">
          <label className="block text-xs font-semibold text-slate-300">
            Work email
            <div className="relative mt-2">
              <Mail className="absolute left-3 top-3 h-4 w-4 text-slate-500" />
              <input
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 py-2.5 pl-9 pr-3 text-sm text-white"
              />
            </div>
          </label>
          <button disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold disabled:opacity-50">
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Request reset
          </button>
        </form>
      </div>
    </main>
  );
}
