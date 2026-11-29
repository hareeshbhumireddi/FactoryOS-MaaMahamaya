'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Lock, CheckCircle2, AlertCircle, Loader2, ArrowRight, UserCheck, KeyRound } from 'lucide-react';
import { FactoryOSLogo } from '@/components/factoryos-logo';

interface InvitationData {
  employeeName: string;
  employeeCode: string;
  designation: string;
  department: string;
  email: string;
  role: string;
}

function ActivateContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const tokenFromUrl = searchParams.get('token') || '';

  const [inputToken, setInputToken] = useState(tokenFromUrl);
  const [activeToken, setActiveToken] = useState(tokenFromUrl);
  const [loading, setLoading] = useState(false);
  const [invitationInfo, setInvitationInfo] = useState<InvitationData | null>(null);
  const [error, setError] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (tokenFromUrl) {
      verifyToken(tokenFromUrl);
    }
  }, [tokenFromUrl]);

  async function verifyToken(tokenToVerify: string) {
    if (!tokenToVerify.trim()) {
      setError('Please enter your invitation or activation token.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/v1/auth/activate?token=${encodeURIComponent(tokenToVerify.trim())}`);
      const data = await res.json();
      if (res.ok) {
        setInvitationInfo(data);
        setActiveToken(tokenToVerify.trim());
      } else {
        setError(data.error || 'Failed to verify activation token.');
        setInvitationInfo(null);
      }
    } catch {
      setError('Network error verifying activation link.');
      setInvitationInfo(null);
    } finally {
      setLoading(false);
    }
  }

  const handleManualTokenSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputToken.trim()) {
      setError('Please provide an activation token.');
      return;
    }
    router.replace(`/activate?token=${encodeURIComponent(inputToken.trim())}`);
    verifyToken(inputToken.trim());
  };

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    setError('');
    setSubmitting(true);

    try {
      const res = await fetch('/api/v1/auth/activate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: activeToken, password }),
      });

      const data = await res.json();
      if (res.ok) {
        setSuccess(true);
      } else {
        setError(data.error || 'Failed to activate account.');
      }
    } catch {
      setError('Network error occurred during activation.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 text-white flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-900/90 border border-slate-700/80 rounded-2xl p-8 backdrop-blur-xl shadow-2xl">
        <div className="flex justify-center mb-6">
          <FactoryOSLogo size={36} variant="light" />
        </div>

        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-white">Employee Account Activation</h1>
          <p className="text-sm text-slate-400 mt-1">Maa Mahamaya Enterprise Management System</p>
        </div>

        {/* If no token or token not yet validated, show token input form */}
        {!invitationInfo && !loading && !success && (
          <div className="space-y-4">
            <div className="bg-slate-800/80 border border-slate-700/80 rounded-xl p-4 text-xs text-slate-300">
              <p className="font-semibold text-slate-200 mb-1 flex items-center gap-1.5">
                <KeyRound className="w-4 h-4 text-indigo-400" /> Enter Activation Token or Invitation Link
              </p>
              <p className="text-slate-400">
                If you received an onboarding email or token from HR, enter the token below to set your account password.
              </p>
            </div>

            {error && (
              <div className="bg-rose-500/10 border border-rose-500/30 rounded-xl p-3 text-center">
                <div className="flex items-center justify-center gap-2 text-rose-300 text-sm font-medium">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              </div>
            )}

            <form onSubmit={handleManualTokenSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                  Activation Token
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                  <input
                    type="text"
                    required
                    value={inputToken}
                    onChange={(e) => setInputToken(e.target.value)}
                    placeholder="e.g. inv-1795597823392"
                    className="w-full pl-9 pr-4 py-2.5 bg-slate-800/90 border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-semibold transition flex items-center justify-center gap-2 disabled:opacity-50 shadow-md shadow-indigo-600/30"
              >
                Validate Token & Proceed <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="text-center pt-3 border-t border-slate-800">
              <Link
                href="/login"
                className="text-xs font-semibold uppercase tracking-wider text-indigo-400 hover:text-indigo-300"
              >
                ← Return to Login
              </Link>
            </div>
          </div>
        )}

        {loading && (
          <div className="py-12 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-indigo-400" />
            <p className="text-sm text-slate-400">Verifying secure activation token...</p>
          </div>
        )}

        {success && (
          <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-6 text-center">
            <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto mb-3" />
            <h3 className="text-lg font-semibold text-emerald-200">Account Activated!</h3>
            <p className="text-sm text-slate-300 mt-2">
              Your credentials have been securely stored. You can now log in to the Maa Mahamaya portal.
            </p>
            <Link
              href="/login"
              className="mt-6 inline-flex items-center justify-center gap-2 w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg font-medium transition shadow-lg shadow-indigo-600/30"
            >
              Proceed to Login <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}

        {invitationInfo && !loading && !success && (
          <div>
            {/* Employee Summary Card */}
            <div className="bg-slate-800/80 border border-slate-700 rounded-xl p-4 mb-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-indigo-600/30 border border-indigo-500/40 flex items-center justify-center text-indigo-300 font-bold">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-semibold text-white">{invitationInfo?.employeeName}</h3>
                  <p className="text-xs text-slate-400">
                    {invitationInfo?.employeeCode} • {invitationInfo?.designation} ({invitationInfo?.department})
                  </p>
                </div>
              </div>
              <div className="mt-3 pt-3 border-t border-slate-700/60 flex justify-between text-xs text-slate-400">
                <span>Work Email:</span>
                <span className="text-slate-200 font-mono">{invitationInfo?.email}</span>
              </div>
              <div className="mt-1 flex justify-between text-xs text-slate-400">
                <span>Assigned Role:</span>
                <span className="text-indigo-400 font-semibold">{invitationInfo?.role}</span>
              </div>
            </div>

            {error && (
              <div className="bg-rose-500/10 border border-rose-500/30 rounded-lg p-3 text-sm text-rose-300 mb-4 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleActivate} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Set Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 8 characters"
                    className="w-full pl-9 pr-4 py-2.5 bg-slate-800 border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat password"
                    className="w-full pl-9 pr-4 py-2.5 bg-slate-800 border border-slate-700 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-semibold transition flex items-center justify-center gap-2 disabled:opacity-50 shadow-lg shadow-indigo-600/30"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Activating Account...
                  </>
                ) : (
                  <>
                    Activate My Account <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            <div className="text-center mt-4">
              <button
                type="button"
                onClick={() => {
                  setInvitationInfo(null);
                  setInputToken('');
                  router.replace('/activate');
                }}
                className="text-xs text-slate-400 hover:text-indigo-400 transition"
              >
                Use a different token
              </button>
            </div>
          </div>
        )}

        <div className="text-center mt-6 pt-4 border-t border-slate-800 text-xs text-slate-500">
          Need help? Contact Maa Mahamaya HR at <a href="mailto:hr@maamahamaya.com" className="text-indigo-400 hover:underline">hr@maamahamaya.com</a>
        </div>
      </div>
    </div>
  );
}

export default function ActivatePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
        </div>
      }
    >
      <ActivateContent />
    </Suspense>
  );
}
