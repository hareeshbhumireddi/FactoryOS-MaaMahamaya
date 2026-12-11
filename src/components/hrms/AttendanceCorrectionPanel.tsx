'use client';

import React, { useState } from 'react';
import {
  ShieldAlert,
  CheckCircle2,
  XCircle,
  MessageSquare,
  History,
  MapPin,
} from 'lucide-react';

interface CorrectionItem {
  id: string;
  employeeId: string;
  attendanceDate: string;
  requestedClockIn: string | null;
  requestedClockOut: string | null;
  requestedStatus?: string;
  reason: string;
  supportingEvidence?: string | null;
  status: string;
  reviewNotes?: string | null;
  reviewedByRole?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
  employee?: {
    id: string;
    fullName: string;
    employeeCode: string;
    dept?: { name: string } | null;
    siteLocation?: { name: string } | null;
  };
}

interface AuditEntry {
  id: string;
  action: string;
  modifiedByName: string;
  modifiedByRole: string;
  reason: string | null;
  approvalDetails: string | null;
  verificationStatus: string | null;
  originalValues: string | null;
  newValues: string | null;
  createdAt: string;
  employee?: { fullName: string; employeeCode: string } | null;
}

interface AttendanceCorrectionPanelProps {
  corrections: CorrectionItem[];
  auditLogs: AuditEntry[];
  canApproveCorrections: boolean;
  currentEmployeeId?: string;
  onRefresh: () => void;
}

function formatAuditPayload(raw: string): string {
  try {
    const obj = JSON.parse(raw);
    if (!obj || typeof obj !== 'object') return raw;
    const parts: string[] = [];
    if (obj.latitude != null && obj.longitude != null) {
      parts.push(`GPS: ${Number(obj.latitude).toFixed(4)}, ${Number(obj.longitude).toFixed(4)}`);
    } else if ('latitude' in obj) {
      parts.push('GPS: Not captured');
    }
    if (obj.accuracyMeters != null) parts.push(`Accuracy: ${obj.accuracyMeters}m`);
    if (obj.distanceMeters != null) parts.push(`Distance: ${obj.distanceMeters}m`);
    if (obj.status) parts.push(`Status: ${obj.status}`);
    if (obj.clockIn) parts.push(`Clock In: ${new Date(obj.clockIn).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`);
    if (obj.clockOut) parts.push(`Clock Out: ${new Date(obj.clockOut).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`);
    if (obj.clientTimestamp) parts.push(`Time: ${new Date(obj.clientTimestamp).toLocaleTimeString('en-IN')}`);
    return parts.length > 0 ? parts.join(' · ') : raw;
  } catch {
    return raw;
  }
}

export function AttendanceCorrectionPanel({
  corrections,
  auditLogs,
  canApproveCorrections,
  currentEmployeeId,
  onRefresh,
}: AttendanceCorrectionPanelProps) {
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleReview = async (correctionId: string, decision: 'Approved' | 'Rejected' | 'InfoRequested') => {
    setSubmittingId(correctionId);
    setFeedback(null);
    try {
      const res = await fetch('/api/v1/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'reviewCorrection',
          correctionId,
          decision,
          reviewNotes: notesById[correctionId] || '',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not process correction decision.');
      setFeedback({ type: 'success', text: data.message || `Correction ${decision}.` });
      onRefresh();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not update correction.',
      });
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div className="space-y-6 text-xs">
      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 font-medium ${
            feedback.type === 'success'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
              : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Correction Requests Queue */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900 overflow-hidden">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <h4 className="font-bold text-white text-sm flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-amber-400" />
            Attendance Correction Requests ({corrections.length})
          </h4>
        </div>

        {corrections.length === 0 ? (
          <div className="p-6 text-center text-slate-500">
            No attendance correction requests found in your scope.
          </div>
        ) : (
          <div className="divide-y divide-slate-800">
            {corrections.map((c) => {
              const isSelfRequest = Boolean(currentEmployeeId && c.employeeId === currentEmployeeId);
              const isPending = c.status === 'Pending' || c.status === 'InfoRequested';

              return (
                <div key={c.id} className="p-4 space-y-2.5 hover:bg-slate-800/30">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-white">
                          {c.employee?.fullName || 'Employee'}
                        </span>
                        {c.employee?.employeeCode && (
                          <span className="font-mono text-[10px] text-indigo-400">
                            {c.employee.employeeCode}
                          </span>
                        )}
                        {c.employee?.siteLocation?.name && (
                          <span className="inline-flex items-center gap-1 text-[10px] text-slate-400">
                            <MapPin className="h-3 w-3" /> {c.employee.siteLocation.name}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        Date: <strong className="text-slate-200">{new Date(c.attendanceDate).toLocaleDateString('en-IN')}</strong>
                        {c.requestedClockIn && ` · In: ${new Date(c.requestedClockIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
                        {c.requestedClockOut && ` · Out: ${new Date(c.requestedClockOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
                      </div>
                    </div>

                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                        c.status === 'Approved'
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                          : c.status === 'Rejected'
                          ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                          : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                      }`}
                    >
                      {c.status === 'InfoRequested' ? 'Info Requested' : c.status}
                    </span>
                  </div>

                  <p className="text-slate-300 bg-slate-950/70 rounded-lg px-3 py-2 border border-slate-800">
                    <strong>Reason:</strong> {c.reason}
                    {c.supportingEvidence && (
                      <span className="block text-slate-400 mt-1">
                        <strong>Evidence:</strong> {c.supportingEvidence}
                      </span>
                    )}
                  </p>

                  {c.reviewNotes && (
                    <p className="text-[11px] text-sky-300 italic">
                      Reviewer Notes ({c.reviewedByRole || 'Approver'}): {c.reviewNotes}
                    </p>
                  )}

                  {canApproveCorrections && isPending && (
                    <div className="pt-1 flex flex-col sm:flex-row gap-2">
                      {isSelfRequest ? (
                        <span className="text-[11px] text-amber-300 italic">
                          Self-approval is blocked by governance policy. Another authorized approver must review.
                        </span>
                      ) : (
                        <>
                          <input
                            type="text"
                            placeholder="Review notes / approval remarks..."
                            value={notesById[c.id] || ''}
                            onChange={(e) => setNotesById({ ...notesById, [c.id]: e.target.value })}
                            className="flex-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white"
                          />
                          <div className="flex gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={submittingId === c.id}
                              onClick={() => handleReview(c.id, 'Approved')}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 font-semibold text-white disabled:opacity-50"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                            </button>
                            <button
                              type="button"
                              disabled={submittingId === c.id}
                              onClick={() => handleReview(c.id, 'InfoRequested')}
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 px-3 py-1.5 font-semibold text-amber-300 disabled:opacity-50"
                            >
                              <MessageSquare className="h-3.5 w-3.5" /> Request Info
                            </button>
                            <button
                              type="button"
                              disabled={submittingId === c.id}
                              onClick={() => handleReview(c.id, 'Rejected')}
                              className="inline-flex items-center gap-1 rounded-lg bg-rose-600/20 border border-rose-500/30 hover:bg-rose-600/30 px-3 py-1.5 font-semibold text-rose-300 disabled:opacity-50"
                            >
                              <XCircle className="h-3.5 w-3.5" /> Reject
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Immutable Attendance Audit History */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900 overflow-hidden">
        <div className="p-4 border-b border-slate-800">
          <h4 className="font-bold text-white text-sm flex items-center gap-2">
            <History className="h-4 w-4 text-indigo-400" />
            Immutable Attendance Audit History ({auditLogs.length})
          </h4>
        </div>
        {auditLogs.length === 0 ? (
          <div className="p-6 text-center text-slate-500">No attendance audit entries recorded yet.</div>
        ) : (
          <div className="divide-y divide-slate-800 max-h-96 overflow-y-auto">
            {auditLogs.map((log) => (
              <div key={log.id} className="p-3.5 space-y-1 text-[11px]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-indigo-300 font-mono">{log.action}</span>
                    {log.employee && (
                      <span className="text-white font-semibold">
                        {log.employee.fullName} ({log.employee.employeeCode})
                      </span>
                    )}
                    {log.verificationStatus && (
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-200">
                        {log.verificationStatus}
                      </span>
                    )}
                  </div>
                  <span className="text-slate-500 font-mono">
                    {new Date(log.createdAt).toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="text-slate-400">
                  Actor: <strong className="text-slate-200">{log.modifiedByName}</strong> ({log.modifiedByRole})
                  {log.reason && <span> · {log.reason}</span>}
                </div>
                {(log.originalValues || log.newValues) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1 font-mono text-[10px]">
                    {log.originalValues && (
                      <div className="rounded bg-slate-950 border border-slate-800 p-2 text-slate-400">
                        Before: {formatAuditPayload(log.originalValues)}
                      </div>
                    )}
                    {log.newValues && (
                      <div className="rounded bg-slate-950 border border-slate-800 p-2 text-emerald-300/90">
                        After: {formatAuditPayload(log.newValues)}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
