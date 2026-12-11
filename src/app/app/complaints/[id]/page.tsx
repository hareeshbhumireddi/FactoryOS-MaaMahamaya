'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { COMPLAINT_PRIORITIES, COMPLAINT_STATUSES } from '@/lib/complaints';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  FileText,
  Lock,
  Send,
  ShieldAlert,
  Upload,
} from 'lucide-react';

interface Attachment {
  id: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  createdAt: string;
}

interface StatusHistoryItem {
  id: string;
  previousStatus: string | null;
  newStatus: string;
  changedByName: string;
  changedByRole: string | null;
  reason: string | null;
  comments: string | null;
  createdAt: string;
}

interface CommentItem {
  id: string;
  authorName: string;
  authorRole: string | null;
  body: string;
  isInternal: boolean;
  createdAt: string;
}

interface ComplaintDetail {
  id: string;
  complaintNumber: string;
  title: string;
  category: string;
  priority: string;
  status: string;
  description: string;
  incidentDate: string;
  involvedParty: string | null;
  isConfidential: boolean;
  confidentialityLevel: string;
  resolutionSummary: string | null;
  rejectionReason: string | null;
  submittedAt: string;
  attachments: Attachment[];
  statusHistory: StatusHistoryItem[];
  comments: CommentItem[];
}

export default function ComplaintDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;

  const [complaint, setComplaint] = useState<ComplaintDetail | null>(null);
  const [permissions, setPermissions] = useState({
    canManage: false,
    canViewInternal: false,
    canWithdraw: false,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Management update state
  const [nextStatus, setNextStatus] = useState('');
  const [nextPriority, setNextPriority] = useState('');
  const [reason, setReason] = useState('');
  const [resolutionSummary, setResolutionSummary] = useState('');
  const [updating, setUpdating] = useState(false);

  // Comment state
  const [commentBody, setCommentBody] = useState('');
  const [isInternal, setIsInternal] = useState(false);
  const [postingComment, setPostingComment] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/complaints/${id}`);
      if (!res.ok) {
        const data = await res.json();
        setError(data.error || 'Failed to load complaint');
        return;
      }
      const data = await res.json();
      setComplaint(data.complaint);
      setPermissions(data.permissions);
      setNextStatus(data.complaint.status);
      setNextPriority(data.complaint.priority);
      setResolutionSummary(data.complaint.resolutionSummary || '');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleStatusUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setUpdating(true);
    try {
      const res = await fetch(`/api/v1/complaints/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: nextStatus,
          priority: nextPriority,
          reason,
          resolutionSummary,
        }),
      });
      if (res.ok) {
        setReason('');
        await loadDetail();
      }
    } finally {
      setUpdating(false);
    }
  };

  const handleWithdraw = async () => {
    if (!id) return;
    setUpdating(true);
    try {
      const res = await fetch(`/api/v1/complaints/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'withdraw', reason: 'Withdrawn by employee' }),
      });
      if (res.ok) await loadDetail();
    } finally {
      setUpdating(false);
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !commentBody.trim()) return;
    setPostingComment(true);
    try {
      const res = await fetch(`/api/v1/complaints/${id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: commentBody, isInternal }),
      });
      if (res.ok) {
        setCommentBody('');
        await loadDetail();
      }
    } finally {
      setPostingComment(false);
    }
  };

  const handleUploadEvidence = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!id || !e.target.files?.length) return;
    const formData = new FormData();
    for (const file of Array.from(e.target.files)) {
      formData.append('files', file);
    }
    const res = await fetch(`/api/v1/complaints/${id}/attachments`, {
      method: 'POST',
      body: formData,
    });
    if (res.ok) await loadDetail();
    e.target.value = '';
  };

  if (loading) {
    return <div className="p-8 text-sm text-muted-foreground">Loading complaint details...</div>;
  }

  if (error || !complaint) {
    return (
      <div className="p-8 max-w-3xl mx-auto space-y-4">
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
          {error || 'Complaint not found'}
        </div>
        <Link href="/app/complaints" className="text-sm text-primary hover:underline inline-flex items-center gap-1">
          <ArrowLeft className="h-4 w-4" /> Back to Complaints
        </Link>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link href="/app/complaints" className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Complaints
          </Link>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-black">{complaint.title}</h1>
            {complaint.isConfidential && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-400 text-xs font-semibold">
                <Lock className="h-3 w-3" /> {complaint.confidentialityLevel}
              </span>
            )}
          </div>
          <div className="text-xs text-muted-foreground font-mono">
            {complaint.complaintNumber} · {complaint.category} · Priority: {complaint.priority} · Status: {complaint.status}
          </div>
        </div>

        {permissions?.canWithdraw && (
          <button
            onClick={handleWithdraw}
            disabled={updating}
            className="px-4 py-2 rounded-xl border border-red-500/40 text-red-400 hover:bg-red-500/10 text-xs font-bold"
          >
            Withdraw Complaint
          </button>
        )}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Description */}
          <div className="p-6 rounded-2xl border border-border bg-card space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-red-500" /> Complaint Details
            </h2>
            <p className="text-sm whitespace-pre-wrap leading-relaxed">{complaint.description}</p>
            <div className="grid sm:grid-cols-2 gap-3 pt-2 text-xs text-muted-foreground">
              <div>Incident Date: {new Date(complaint.incidentDate).toLocaleDateString()}</div>
              {complaint.involvedParty && <div>Involved Party: {complaint.involvedParty}</div>}
            </div>
            {complaint.resolutionSummary && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
                <strong>Resolution:</strong> {complaint.resolutionSummary}
              </div>
            )}
          </div>

          {/* Evidence Gallery */}
          <div className="p-6 rounded-2xl border border-border bg-card space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                Supporting Evidence ({complaint.attachments.length})
              </h2>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-xs font-semibold cursor-pointer hover:bg-muted">
                <Upload className="h-3.5 w-3.5" /> Add Evidence
                <input
                  type="file"
                  multiple
                  accept=".jpg,.jpeg,.png,.webp,.pdf"
                  onChange={handleUploadEvidence}
                  className="hidden"
                />
              </label>
            </div>

            {complaint.attachments.length === 0 ? (
              <p className="text-xs text-muted-foreground">No evidence files uploaded.</p>
            ) : (
              <div className="grid sm:grid-cols-2 gap-3">
                {complaint.attachments.map((att) => (
                  <div key={att.id} className="flex items-center justify-between p-3 rounded-xl border border-border bg-background">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText className="h-4 w-4 text-red-500 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-medium truncate">{att.fileName}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {(att.fileSize / 1024).toFixed(1)} KB
                        </div>
                      </div>
                    </div>
                    <a
                      href={`/api/v1/complaints/${complaint.id}/attachments/${att.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 rounded-lg hover:bg-muted text-primary"
                      title="View / Download"
                    >
                      <Download className="h-4 w-4" />
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Comments */}
          <div className="p-6 rounded-2xl border border-border bg-card space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
              Updates &amp; Comments
            </h2>
            <div className="space-y-3">
              {complaint.comments.map((c) => (
                <div
                  key={c.id}
                  className={`p-3.5 rounded-xl border text-sm ${
                    c.isInternal
                      ? 'border-amber-500/30 bg-amber-500/5'
                      : 'border-border bg-background'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                    <span className="font-semibold text-foreground">
                      {c.authorName} ({c.authorRole || 'User'})
                      {c.isInternal && (
                        <span className="ml-2 text-amber-400 font-bold">[Internal Note]</span>
                      )}
                    </span>
                    <span>{new Date(c.createdAt).toLocaleString()}</span>
                  </div>
                  <p className="text-xs leading-relaxed">{c.body}</p>
                </div>
              ))}
            </div>

            <form onSubmit={handlePostComment} className="space-y-3 pt-2">
              <textarea
                rows={2}
                value={commentBody}
                onChange={(e) => setCommentBody(e.target.value)}
                placeholder="Add a comment or clarification..."
                className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm"
              />
              <div className="flex items-center justify-between">
                {permissions?.canViewInternal ? (
                  <label className="inline-flex items-center gap-2 text-xs text-amber-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isInternal}
                      onChange={(e) => setIsInternal(e.target.checked)}
                    />
                    Internal Investigation Note (hidden from employee)
                  </label>
                ) : (
                  <span />
                )}
                <button
                  type="submit"
                  disabled={postingComment}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
                >
                  <Send className="h-3.5 w-3.5" /> Post
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Right Column: Timeline & Management Controls */}
        <div className="space-y-6">
          {permissions?.canManage && (
            <form onSubmit={handleStatusUpdate} className="p-5 rounded-2xl border border-border bg-card space-y-4">
              <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                Management Actions
              </h2>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Status</label>
                <select style={{ colorScheme: String.fromCharCode(100,97,114,107) }}
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm"
                >
                  {COMPLAINT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Priority</label>
                <select style={{ colorScheme: String.fromCharCode(100,97,114,107) }}
                  value={nextPriority}
                  onChange={(e) => setNextPriority(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm"
                >
                  {COMPLAINT_PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Reason / Remarks</label>
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Reason for status change..."
                  className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Resolution Summary</label>
                <textarea
                  rows={2}
                  value={resolutionSummary}
                  onChange={(e) => setResolutionSummary(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={updating}
                className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
              >
                {updating ? 'Updating...' : 'Save Update'}
              </button>
            </form>
          )}

          {/* Timeline */}
          <div className="p-5 rounded-2xl border border-border bg-card space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
              Complaint Timeline
            </h2>
            <div className="space-y-4">
              {complaint.statusHistory.map((h) => (
                <div key={h.id} className="flex gap-3 text-xs">
                  <CheckCircle2 className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <div className="font-bold">{h.newStatus}</div>
                    <div className="text-muted-foreground">
                      by {h.changedByName} ({h.changedByRole || 'System'})
                    </div>
                    {h.reason && <div className="text-muted-foreground italic">{h.reason}</div>}
                    <div className="text-[11px] text-muted-foreground">
                      {new Date(h.createdAt).toLocaleString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
