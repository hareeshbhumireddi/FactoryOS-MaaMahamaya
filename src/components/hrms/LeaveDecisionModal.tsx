'use client';

import React, { useState } from 'react';

export type LeaveDecisionMode = 'Approved' | 'Partially Approved' | 'Rejected';

export interface LeaveRequestSummary {
  id: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  reason?: string | null;
  leaveType?: { name?: string } | null;
  employee?: {
    fullName?: string;
    dept?: { name?: string } | null;
  } | null;
}

const DECISION_REASONS = [
  'Insufficient leave balance',
  'Critical production requirements',
  'Department staffing shortage',
  'Operational requirements',
  'Conflicting leave schedules',
  'Incomplete application',
  'Policy-related reason',
  'Other',
];

function toInputDate(iso: string): string {
  if (!iso) return '';
  return iso.split('T')[0];
}

function calcInclusiveDays(start: string, end: string): number {
  if (!start || !end) return 0;
  const s = new Date(start);
  const e = new Date(end);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) return 0;
  return Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1;
}

export default function LeaveDecisionModal({
  request,
  mode,
  onClose,
  onSuccess,
}: {
  request: LeaveRequestSummary | null;
  mode: LeaveDecisionMode;
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const [decisionReason, setDecisionReason] = useState('');
  const [remarks, setRemarks] = useState('');
  const [approvedStartDate, setApprovedStartDate] = useState(() =>
    request ? toInputDate(request.startDate) : '',
  );
  const [approvedEndDate, setApprovedEndDate] = useState(() =>
    request ? toInputDate(request.endDate) : '',
  );
  const [approvedDays, setApprovedDays] = useState<number>(() =>
    request ? Math.max(0.5, request.totalDays > 1 ? request.totalDays - 1 : 0.5) : 1,
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!request) return null;

  const requiresReason = mode === 'Rejected' || mode === 'Partially Approved';
  const requiresOtherDetails = requiresReason && decisionReason === 'Other';
  const unapprovedDays = mode === 'Partially Approved' ? Math.max(0, Number((request.totalDays - approvedDays).toFixed(2))) : 0;

  const handleDateChange = (nextStart: string, nextEnd: string) => {
    setApprovedStartDate(nextStart);
    setApprovedEndDate(nextEnd);
    const days = calcInclusiveDays(nextStart, nextEnd);
    if (days > 0 && days < request.totalDays) {
      setApprovedDays(days);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (requiresReason && !decisionReason) {
      setError(`Please select a ${mode === 'Rejected' ? 'rejection' : 'partial approval'} reason.`);
      return;
    }
    if (requiresOtherDetails && !remarks.trim()) {
      setError('Please provide a detailed explanation when selecting "Other".');
      return;
    }
    if (mode === 'Partially Approved') {
      if (!approvedStartDate || !approvedEndDate || approvedEndDate < approvedStartDate) {
        setError('Please enter a valid approved start and end date.');
        return;
      }
      if (!Number.isFinite(approvedDays) || approvedDays <= 0 || approvedDays >= request.totalDays) {
        setError(`Approved days must be greater than 0 and less than ${request.totalDays}.`);
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/v1/leaves', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'review',
          requestId: request.id,
          decision: mode,
          decisionReason: decisionReason || undefined,
          remarks: remarks.trim() || undefined,
          ...(mode === 'Partially Approved'
            ? { approvedStartDate, approvedEndDate, approvedDays }
            : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to process leave decision.');
        return;
      }
      onSuccess(data.message || `Leave request ${mode}.`);
      onClose();
    } catch {
      setError('Network error while submitting leave decision.');
    } finally {
      setSubmitting(false);
    }
  };

  const title =
    mode === 'Approved'
      ? 'Approve Full Leave Request'
      : mode === 'Partially Approved'
        ? 'Partially Approve Leave Request'
        : 'Reject Leave Request';

  const submitLabel =
    mode === 'Approved'
      ? 'Confirm Full Approval'
      : mode === 'Partially Approved'
        ? 'Confirm Partial Approval'
        : 'Confirm Rejection';

  const submitClass =
    mode === 'Approved'
      ? 'bg-emerald-600 hover:bg-emerald-500'
      : mode === 'Partially Approved'
        ? 'bg-amber-600 hover:bg-amber-500'
        : 'bg-rose-600 hover:bg-rose-500';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 className="text-base font-bold text-white">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white text-sm font-semibold"
          >
            ✕
          </button>
        </div>

        <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 text-xs space-y-1">
          <div className="flex justify-between">
            <span className="text-slate-400">Applicant</span>
            <span className="font-semibold text-white">
              {request.employee?.fullName || 'Employee'} ({request.employee?.dept?.name || 'Department'})
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Leave Type</span>
            <span className="font-mono text-indigo-400">{request.leaveType?.name || 'Leave'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Requested Dates</span>
            <span className="font-mono text-slate-200">
              {toInputDate(request.startDate)} → {toInputDate(request.endDate)} ({request.totalDays} d)
            </span>
          </div>
          {request.reason && (
            <div className="pt-1 border-t border-slate-800/80 text-slate-300">
              <span className="text-slate-400">Applicant Reason: </span>
              {request.reason}
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4 text-xs">
          {mode === 'Partially Approved' && (
            <div className="space-y-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    Approved Start Date
                  </label>
                  <input
                    type="date"
                    value={approvedStartDate}
                    onChange={(e) => handleDateChange(e.target.value, approvedEndDate)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    Approved End Date
                  </label>
                  <input
                    type="date"
                    value={approvedEndDate}
                    onChange={(e) => handleDateChange(approvedStartDate, e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white"
                    required
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 items-center">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    Approved Days (max &lt; {request.totalDays})
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    max={Math.max(0.5, request.totalDays - 0.5)}
                    value={approvedDays}
                    onChange={(e) => setApprovedDays(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white font-mono"
                    required
                  />
                </div>
                <div className="rounded-lg bg-slate-950/80 border border-slate-800 px-3 py-2 text-[11px]">
                  <span className="text-slate-400">Days Not Approved: </span>
                  <span className="font-mono font-bold text-amber-400">{unapprovedDays} d</span>
                </div>
              </div>
            </div>
          )}

          {requiresReason && (
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                {mode === 'Rejected' ? 'Rejection Reason' : 'Partial Approval Reason'}{' '}
                <span className="text-rose-400">*</span>
              </label>
              <select
                value={decisionReason}
                onChange={(e) => setDecisionReason(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                required
              >
                <option value="">Select a reason...</option>
                {DECISION_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold text-slate-300 mb-1">
              {requiresOtherDetails ? (
                <>
                  Detailed Explanation <span className="text-rose-400">*</span>
                </>
              ) : (
                'Reviewer Comments (Optional)'
              )}
            </label>
            <textarea
              rows={3}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder={
                requiresOtherDetails
                  ? 'Please provide a clear explanation for the employee...'
                  : 'Optional comments visible to the employee...'
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white placeholder-slate-500"
              required={requiresOtherDetails}
            />
          </div>

          {error && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-rose-300">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-lg border border-slate-700 px-3.5 py-2 text-slate-300 hover:bg-slate-800 font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`rounded-lg px-4 py-2 text-white font-semibold disabled:opacity-50 ${submitClass}`}
            >
              {submitting ? 'Submitting...' : submitLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
