'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { CorporateHeader } from '@/components/public/CorporateHeader';
import { CorporateFooter } from '@/components/public/CorporateFooter';
import { CheckCircle2, Clock, Calendar, AlertCircle, Mail, Search, ArrowLeft } from 'lucide-react';

interface TrackingData {
  application: {
    referenceNumber: string | null;
    fullName: string;
    position: string;
    department: string | null;
    status: string;
    appliedAt: string;
    nextAction: string | null;
    rejectionCategory: string | null;
    rejectionReason: string | null;
    rejectedAt: string | null;
  };
  interviews: Array<{
    id: string;
    title: string;
    interviewType: string;
    roundNumber: number;
    scheduledAt: string;
    durationMinutes: number;
    locationOrLink: string | null;
    candidateInstructions: string | null;
    status: string;
  }>;
  timeline: Array<{
    id: string;
    previousStatus: string | null;
    newStatus: string;
    reason: string | null;
    createdAt: string;
  }>;
  communications: Array<{
    id: string;
    eventType: string;
    subject: string;
    message: string;
    deliveryStatus: string;
    sentAt: string | null;
    createdAt: string;
  }>;
}

function TrackContent() {
  const searchParams = useSearchParams();
  const initialToken = searchParams.get('token') || '';
  const [tokenInput, setTokenInput] = useState(initialToken);
  const [loading, setLoading] = useState(Boolean(initialToken));
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<TrackingData | null>(null);

  const fetchStatus = async (rawToken: string) => {
    const cleaned = rawToken.includes('token=') ? rawToken.split('token=').pop() || '' : rawToken;
    if (!cleaned.trim()) {
      setError('Please enter your application tracking token.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/careers/track?token=${encodeURIComponent(cleaned.trim())}`);
      const json = await res.json();
      if (!res.ok) {
        setData(null);
        setError(json.error || 'Unable to verify tracking link.');
        return;
      }
      setData(json);
    } catch {
      setError('Network error while checking application status.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!initialToken) return;
    let cancelled = false;
    (async () => {
      try {
        const cleaned = initialToken.includes('token=')
          ? initialToken.split('token=').pop() || ''
          : initialToken;
        const res = await fetch(`/api/v1/careers/track?token=${encodeURIComponent(cleaned.trim())}`);
        const json = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setData(null);
          setError(json.error || 'Unable to verify tracking link.');
        } else {
          setData(json);
        }
      } catch {
        if (!cancelled) setError('Network error while checking application status.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [initialToken]);

  return (
    <main className="flex-1 bg-zinc-950 text-zinc-100 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="flex items-center justify-between gap-4">
          <div>
            <Link
              href="/careers"
              className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-red-400 mb-2"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Careers
            </Link>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              Application Status Tracker
            </h1>
            <p className="text-xs sm:text-sm text-zinc-400 mt-1">
              Maa Mahamaya Industries Limited (Mangal TMT) — Secure Candidate Portal
            </p>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchStatus(tokenInput);
          }}
          className="flex flex-col sm:flex-row gap-3 bg-zinc-900 border border-zinc-800 rounded-2xl p-4"
        >
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-zinc-500 absolute left-3.5 top-3" />
            <input
              type="text"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="Paste your secure tracking token or full tracking URL..."
              className="w-full h-10 rounded-xl border border-zinc-700 bg-zinc-950 pl-10 pr-4 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-red-500"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="h-10 px-5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold transition-colors disabled:opacity-50"
          >
            {loading ? 'Checking...' : 'Check Status'}
          </button>
        </form>

        {error && (
          <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 flex items-start gap-3 text-xs text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {data && (
          <div className="space-y-6">
            {/* Summary Card */}
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800 pb-4">
                <div>
                  <div className="text-[11px] font-mono text-zinc-400">
                    Ref: {data.application.referenceNumber || 'MMIL-APP'}
                  </div>
                  <h2 className="text-xl font-bold text-white mt-0.5">{data.application.fullName}</h2>
                  <p className="text-xs text-zinc-400">
                    {data.application.position}
                    {data.application.department ? ` • ${data.application.department}` : ''}
                  </p>
                </div>
                <span
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold self-start sm:self-center ${
                    data.application.status === 'Rejected'
                      ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                      : data.application.status === 'Hired' || data.application.status === 'Selected'
                        ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                        : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                  }`}
                >
                  {data.application.status}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-zinc-500 block">Applied On</span>
                  <span className="font-semibold text-zinc-200">
                    {new Date(data.application.appliedAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-500 block">Next Steps</span>
                  <span className="font-semibold text-zinc-200">
                    {data.application.nextAction || 'Our HR team will keep you updated.'}
                  </span>
                </div>
              </div>

              {data.application.status === 'Rejected' && data.application.rejectionReason && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-4 space-y-1 text-xs">
                  <div className="font-bold text-rose-300">
                    Decision Explanation ({data.application.rejectionCategory || 'Feedback'})
                  </div>
                  <p className="text-zinc-300 leading-relaxed">{data.application.rejectionReason}</p>
                </div>
              )}
            </div>

            {/* Interviews */}
            {data.interviews.length > 0 && (
              <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6 space-y-4">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-red-500" /> Scheduled Interviews
                </h3>
                <div className="space-y-3">
                  {data.interviews.map((iv) => (
                    <div
                      key={iv.id}
                      className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-4 text-xs space-y-1.5"
                    >
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-white">
                          Round {iv.roundNumber}: {iv.title} ({iv.interviewType})
                        </span>
                        <span className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 font-semibold">
                          {iv.status}
                        </span>
                      </div>
                      <div className="text-zinc-400">
                        {new Date(iv.scheduledAt).toLocaleString('en-IN')} • {iv.durationMinutes} mins
                      </div>
                      {iv.locationOrLink && (
                        <div className="text-zinc-300">Location / Link: {iv.locationOrLink}</div>
                      )}
                      {iv.candidateInstructions && (
                        <div className="text-zinc-400 italic">Instructions: {iv.candidateInstructions}</div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Timeline */}
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6 space-y-4">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Clock className="h-4 w-4 text-red-500" /> Application Timeline
              </h3>
              <div className="space-y-3">
                {data.timeline.map((step) => (
                  <div key={step.id} className="flex items-start gap-3 text-xs">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold text-white">
                        {step.newStatus}{' '}
                        <span className="text-[11px] font-normal text-zinc-500">
                          • {new Date(step.createdAt).toLocaleString('en-IN')}
                        </span>
                      </div>
                      {step.reason && <div className="text-zinc-400 mt-0.5">{step.reason}</div>}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Communications */}
            {data.communications.length > 0 && (
              <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6 space-y-4">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Mail className="h-4 w-4 text-red-500" /> Official Updates
                </h3>
                <div className="space-y-3">
                  {data.communications.map((msg) => (
                    <div
                      key={msg.id}
                      className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-4 text-xs space-y-1"
                    >
                      <div className="font-bold text-white">{msg.subject}</div>
                      <p className="text-zinc-400 whitespace-pre-line">{msg.message}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}

export default function CandidateTrackPage() {
  return (
    <div className="min-h-screen flex flex-col bg-zinc-950">
      <CorporateHeader />
      <Suspense fallback={<div className="flex-1 p-12 text-center text-zinc-400 text-xs">Loading tracker...</div>}>
        <TrackContent />
      </Suspense>
      <CorporateFooter />
    </div>
  );
}
