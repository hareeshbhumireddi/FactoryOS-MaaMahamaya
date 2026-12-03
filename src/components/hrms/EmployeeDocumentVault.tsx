'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  FileText,
  Upload,
  Eye,
  Download,
  CheckCircle2,
  XCircle,
  Clock,
  Lock,
  AlertTriangle,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { EMPLOYEE_DOCUMENT_CATEGORIES } from '@/lib/employee-lifecycle';

interface VaultDocument {
  id: string;
  category: string;
  title: string;
  description: string | null;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  verificationStatus: string;
  verifiedAt: string | null;
  verificationNotes: string | null;
  expiryDate: string | null;
  isConfidential: boolean;
  version: number;
  createdAt: string;
  uploadedBy?: { id: string; name: string; role: string } | null;
  verifiedBy?: { id: string; name: string; role: string } | null;
}

interface EmployeeDocumentVaultProps {
  employeeId: string;
  canUpload: boolean;
  canVerify: boolean;
  isSelf?: boolean;
  onUpdated?: () => void;
}

export function EmployeeDocumentVault({
  employeeId,
  canUpload,
  canVerify,
  isSelf = false,
  onUpdated,
}: EmployeeDocumentVaultProps) {
  const [documents, setDocuments] = useState<VaultDocument[]>([]);
  const [missingRecommended, setMissingRecommended] = useState<Array<{ key: string; label: string }>>([]);
  const [storageNotice, setStorageNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Upload / Replace Form
  const [category, setCategory] = useState('IdentityProof');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [replaceDocId, setReplaceDocId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  // Verification Modal State
  const [verifyingDoc, setVerifyingDoc] = useState<VaultDocument | null>(null);
  const [verifyDecision, setVerifyDecision] = useState<'Verified' | 'Rejected' | 'Pending Verification'>('Verified');
  const [verifyNotes, setVerifyNotes] = useState('');

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/v1/employees/${employeeId}/documents`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load documents.');
      setDocuments(Array.isArray(data.documents) ? data.documents : []);
      setMissingRecommended(Array.isArray(data.missingRecommended) ? data.missingRecommended : []);
      setStorageNotice(data.storageNotice || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load document vault.');
    } finally {
      setLoading(false);
    }
  }, [employeeId]);

  useEffect(() => {
    let active = true;
    fetch(`/api/v1/employees/${employeeId}/documents`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not load documents.');
        if (!active) return;
        setDocuments(Array.isArray(data.documents) ? data.documents : []);
        setMissingRecommended(Array.isArray(data.missingRecommended) ? data.missingRecommended : []);
        setStorageNotice(data.storageNotice || '');
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load document vault.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [employeeId]);

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError('Please select a PDF, PNG, or JPEG file.');
      return;
    }
    setUploading(true);
    setError('');
    setFeedback('');
    try {
      const fd = new FormData();
      fd.set('file', file);
      fd.set('category', category);
      if (title.trim()) fd.set('title', title.trim());
      if (description.trim()) fd.set('description', description.trim());
      if (expiryDate) fd.set('expiryDate', expiryDate);
      if (replaceDocId) fd.set('replaceDocumentId', replaceDocId);

      const res = await fetch(`/api/v1/employees/${employeeId}/documents`, {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Document upload failed.');

      setFeedback(replaceDocId ? 'Document replaced (new version archived safely).' : 'Document uploaded to private vault.');
      setFile(null);
      setTitle('');
      setDescription('');
      setExpiryDate('');
      setReplaceDocId(null);
      await loadDocuments();
      onUpdated?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyingDoc) return;
    setError('');
    setFeedback('');
    try {
      const res = await fetch(`/api/v1/employees/documents/${verifyingDoc.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          verificationStatus: verifyDecision,
          verificationNotes: verifyNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update document verification status.');
      setVerifyingDoc(null);
      setVerifyNotes('');
      setFeedback(`Document marked as ${verifyDecision}.`);
      await loadDocuments();
      onUpdated?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    }
  };

  const handleDelete = async (docId: string) => {
    setError('');
    setFeedback('');
    try {
      const res = await fetch(`/api/v1/employees/documents/${docId}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not remove document.');
      setFeedback('Document removed and audit logged.');
      await loadDocuments();
      onUpdated?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const availableCategories = EMPLOYEE_DOCUMENT_CATEGORIES.filter((c) => {
    if (isSelf && !canVerify && ['OfferLetter', 'AppointmentLetter'].includes(c.key)) {
      return false;
    }
    return true;
  });

  return (
    <div className="space-y-5 text-xs">
      {storageNotice && (
        <div className="rounded-xl border border-slate-700/80 bg-slate-900/70 px-4 py-2.5 text-[11px] text-slate-300 flex items-center gap-2">
          <Lock className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
          <span>{storageNotice}</span>
        </div>
      )}

      {missingRecommended.length > 0 && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 space-y-1.5">
          <div className="flex items-center gap-2 font-bold text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>Recommended Onboarding Documents Not Yet Uploaded ({missingRecommended.length})</span>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {missingRecommended.map((m) => (
              <span key={m.key} className="rounded-md bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                {m.label}
              </span>
            ))}
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-rose-300">
          {error}
        </div>
      )}
      {feedback && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-emerald-300">
          {feedback}
        </div>
      )}

      {/* Upload / Replace Section */}
      {canUpload && (
        <form onSubmit={handleUploadSubmit} className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-white text-sm flex items-center gap-2">
              <Upload className="h-4 w-4 text-indigo-400" />
              {replaceDocId ? 'Replace Existing Document (Creates New Version)' : 'Upload Employee Document'}
            </h4>
            {replaceDocId && (
              <button
                type="button"
                onClick={() => setReplaceDocId(null)}
                className="text-[11px] text-rose-400 hover:underline"
              >
                Cancel Replace
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-slate-400 font-semibold mb-1">Category *</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                disabled={Boolean(replaceDocId)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
              >
                {availableCategories.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label} {c.isConfidential ? '(Confidential)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-400 font-semibold mb-1">Document Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Optional custom title"
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
              />
            </div>

            <div>
              <label className="block text-slate-400 font-semibold mb-1">Expiry Date (Optional)</label>
              <input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-400 font-semibold mb-1">Description / Notes</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Masked Aadhaar front & back, or B.Tech certificate"
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
              />
            </div>

            <div>
              <label className="block text-slate-400 font-semibold mb-1">File (PDF, PNG, JPEG — Max 10 MB) *</label>
              <input
                type="file"
                accept="application/pdf,image/png,image/jpeg,.pdf,.png,.jpg,.jpeg"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-slate-300 file:mr-2 file:rounded file:border-0 file:bg-indigo-600 file:px-2.5 file:py-1 file:text-[11px] file:text-white"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={uploading || !file}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-4 py-2 font-semibold text-white transition disabled:opacity-50"
            >
              <Upload className="h-3.5 w-3.5" />
              {uploading ? 'Encrypting & Uploading...' : replaceDocId ? 'Upload Replacement Version' : 'Upload to Private Vault'}
            </button>
          </div>
        </form>
      )}

      {/* Documents List */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900 overflow-hidden">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <h4 className="font-bold text-white text-sm flex items-center gap-2">
            <FileText className="h-4 w-4 text-sky-400" /> Stored Vault Documents ({documents.length})
          </h4>
        </div>

        {loading ? (
          <div className="p-8 text-center text-slate-400">Loading document vault...</div>
        ) : documents.length === 0 ? (
          <div className="p-8 text-center text-slate-500">
            No documents stored in this vault yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-800">
            {documents.map((doc) => {
              const statusTone =
                doc.verificationStatus === 'Verified'
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                  : doc.verificationStatus === 'Rejected'
                  ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                  : 'bg-amber-500/15 text-amber-300 border-amber-500/30';

              return (
                <div key={doc.id} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-slate-800/30">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-white text-sm">{doc.title}</span>
                      <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-mono text-indigo-300">
                        {doc.category} (v{doc.version})
                      </span>
                      {doc.isConfidential && (
                        <span className="inline-flex items-center gap-1 rounded bg-purple-500/15 border border-purple-500/30 px-2 py-0.5 text-[10px] font-semibold text-purple-300">
                          <Lock className="h-2.5 w-2.5" /> Confidential
                        </span>
                      )}
                      <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusTone}`}>
                        {doc.verificationStatus === 'Verified' && <CheckCircle2 className="h-3 w-3" />}
                        {doc.verificationStatus === 'Rejected' && <XCircle className="h-3 w-3" />}
                        {doc.verificationStatus === 'Pending Verification' && <Clock className="h-3 w-3" />}
                        {doc.verificationStatus}
                      </span>
                    </div>

                    <div className="text-[11px] text-slate-400 flex flex-wrap gap-x-3 gap-y-0.5">
                      <span>File: <strong className="text-slate-200">{doc.originalName}</strong></span>
                      <span>{(doc.sizeBytes / 1024).toFixed(0)} KB</span>
                      <span>Uploaded: {new Date(doc.createdAt).toLocaleDateString('en-IN')}</span>
                      {doc.uploadedBy && <span>By: {doc.uploadedBy.name}</span>}
                      {doc.expiryDate && (
                        <span className="text-amber-300">
                          Expires: {new Date(doc.expiryDate).toLocaleDateString('en-IN')}
                        </span>
                      )}
                    </div>

                    {doc.description && (
                      <p className="text-[11px] text-slate-400">{doc.description}</p>
                    )}
                    {doc.verificationNotes && (
                      <p className="text-[11px] text-sky-300 italic">
                        Verification Note: {doc.verificationNotes}
                        {doc.verifiedBy ? ` — ${doc.verifiedBy.name}` : ''}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <a
                      href={`/api/v1/employees/documents/${doc.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 hover:bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-sky-300"
                    >
                      <Eye className="h-3.5 w-3.5" /> View
                    </a>
                    <a
                      href={`/api/v1/employees/documents/${doc.id}?download=1`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 hover:bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200"
                    >
                      <Download className="h-3.5 w-3.5" /> Download
                    </a>

                    {canUpload && !(isSelf && !canVerify && ['OfferLetter', 'AppointmentLetter'].includes(doc.category)) && (
                      <button
                        type="button"
                        onClick={() => {
                          setReplaceDocId(doc.id);
                          setCategory(doc.category);
                          setTitle(doc.title);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 hover:bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-amber-300"
                      >
                        <RefreshCw className="h-3.5 w-3.5" /> Replace
                      </button>
                    )}

                    {canVerify && (
                      <button
                        type="button"
                        onClick={() => {
                          setVerifyingDoc(doc);
                          setVerifyDecision('Verified');
                          setVerifyNotes(doc.verificationNotes || '');
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600/20 border border-emerald-500/30 hover:bg-emerald-600/30 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Verify
                      </button>
                    )}

                    {(canVerify || (canUpload && doc.verificationStatus !== 'Verified')) && (
                      <button
                        type="button"
                        onClick={() => handleDelete(doc.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 px-2 py-1.5 text-[11px] font-semibold text-rose-300"
                        title="Archive / Remove"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Verification Review Modal */}
      {verifyingDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-white text-base">Verify Document: {verifyingDoc.title}</h4>
              <button onClick={() => setVerifyingDoc(null)} className="text-slate-400 hover:text-white">✕</button>
            </div>
            <form onSubmit={handleVerifySubmit} className="space-y-3">
              <div>
                <label className="block text-slate-400 font-semibold mb-1">Verification Decision</label>
                <select
                  value={verifyDecision}
                  onChange={(e) => setVerifyDecision(e.target.value as typeof verifyDecision)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
                >
                  <option value="Verified">Verified</option>
                  <option value="Rejected">Rejected</option>
                  <option value="Pending Verification">Pending Verification</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-400 font-semibold mb-1">Verification Notes</label>
                <textarea
                  rows={3}
                  value={verifyNotes}
                  onChange={(e) => setVerifyNotes(e.target.value)}
                  placeholder="Enter HR inspection remarks or reason for rejection..."
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setVerifyingDoc(null)} className="px-3.5 py-2 rounded-lg bg-slate-800 text-slate-300">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white font-semibold">
                  Save Decision
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
