'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { ShieldCheck, CheckCircle2, AlertTriangle, AlertCircle, Plus, RefreshCw, FileText, Check, X, ClipboardList } from 'lucide-react';

export default function QualityPage() {
  const [inspections, setInspections] = useState<any[]>([]);
  const [ncrs, setNcrs] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'inspections' | 'ncrs'>('inspections');
  const [showInspectionModal, setShowInspectionModal] = useState(false);
  const [showNCRModal, setShowNCRModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');

  // Form states
  const [inspectionType, setInspectionType] = useState('INCOMING');
  const [sampleSize, setSampleSize] = useState(10);
  const [defectsFound, setDefectsFound] = useState(0);
  const [status, setStatus] = useState('PASS');
  const [notes, setNotes] = useState('');

  // NCR form state
  const [ncrTitle, setNcrTitle] = useState('');
  const [ncrSeverity, setNcrSeverity] = useState('MAJOR');
  const [ncrDescription, setNcrDescription] = useState('');
  const [ncrRootCause, setNcrRootCause] = useState('');

  const loadQMS = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/v1/quality');
      if (res.ok) {
        const data = await res.json();
        setInspections(data.inspections || []);
        setNcrs(data.ncrs || []);
        setStats(data.stats || null);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let ignore = false;
    async function init() {
      if (!ignore) {
        await loadQMS();
      }
    }
    init();
    return () => {
      ignore = true;
    };
  }, [loadQMS]);

  const handleCreateInspection = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/v1/quality', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'createInspection',
          inspectionType,
          sampleSize: Number(sampleSize),
          defectsFound: Number(defectsFound),
          status,
          notes,
        }),
      });
      if (res.ok) {
        setMessage('Quality Inspection logged successfully!');
        setShowInspectionModal(false);
        setNotes('');
        loadQMS();
      }
    } catch {
      setMessage('Error submitting inspection.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateNCR = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/v1/quality', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'createNCR',
          title: ncrTitle,
          severity: ncrSeverity,
          description: ncrDescription,
          rootCause: ncrRootCause,
        }),
      });
      if (res.ok) {
        setMessage('Non-Conformance Report (NCR) opened successfully.');
        setShowNCRModal(false);
        setNcrTitle('');
        setNcrDescription('');
        loadQMS();
      }
    } catch {
      setMessage('Error opening NCR.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 font-semibold text-xs uppercase tracking-wider">
            <ShieldCheck className="w-4 h-4" /> Quality Assurance & Compliance (ISO 9001)
          </div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-white mt-1">
            Quality Management System (QMS)
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Incoming material inspection, in-process shopfloor checks, Non-Conformance Reports (NCR) & CAPA workflows.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowInspectionModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-indigo-600/20 transition"
          >
            <Plus className="w-4 h-4" /> Log Inspection
          </button>
          <button
            onClick={() => setShowNCRModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-rose-600/20 transition"
          >
            <AlertTriangle className="w-4 h-4" /> Raise NCR
          </button>
          <button
            onClick={() => loadQMS()}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900 text-slate-600 dark:text-slate-300 transition"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {message && (
        <div className="p-4 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-indigo-800 dark:text-indigo-200 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
          {message}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Inspections</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{stats?.totalInspected || inspections.length}</p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Quality Pass Rate</p>
          <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">{stats?.passRate || '100%'}</p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400">Open NCRs</p>
          <p className="text-2xl font-bold text-rose-600 dark:text-rose-400 mt-1">{stats?.openNCRs || 0}</p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">Total NCRs Logged</p>
          <p className="text-2xl font-bold text-indigo-600 dark:text-indigo-400 mt-1">{stats?.totalNCRs || ncrs.length}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 gap-6">
        <button
          onClick={() => setActiveTab('inspections')}
          className={`pb-3 text-sm font-semibold transition border-b-2 flex items-center gap-2 ${
            activeTab === 'inspections'
              ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <ShieldCheck className="w-4 h-4" /> Inspections Register ({inspections.length})
        </button>
        <button
          onClick={() => setActiveTab('ncrs')}
          className={`pb-3 text-sm font-semibold transition border-b-2 flex items-center gap-2 ${
            activeTab === 'ncrs'
              ? 'border-rose-600 text-rose-600 dark:text-rose-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <AlertTriangle className="w-4 h-4" /> Non-Conformance Reports (NCR) ({ncrs.length})
        </button>
      </div>

      {/* Tab 1: Inspections Register */}
      {activeTab === 'inspections' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-xs uppercase tracking-wider text-slate-500 font-semibold">
                  <th className="py-3 px-4">Inspection #</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Sample Size</th>
                  <th className="py-3 px-4">Defects</th>
                  <th className="py-3 px-4">Result</th>
                  <th className="py-3 px-4">Inspector</th>
                  <th className="py-3 px-4">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">Loading inspection ledger...</td>
                  </tr>
                ) : inspections.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">No inspections logged yet.</td>
                  </tr>
                ) : (
                  inspections.map((i) => (
                    <tr key={i.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition">
                      <td className="py-3 px-4 font-mono font-semibold text-indigo-600 dark:text-indigo-400">{i.inspectionNumber}</td>
                      <td className="py-3 px-4 font-medium text-slate-800 dark:text-slate-200">{i.inspectionType}</td>
                      <td className="py-3 px-4 font-mono">{i.sampleSize} units</td>
                      <td className="py-3 px-4 font-mono text-rose-500 font-bold">{i.defectsFound}</td>
                      <td className="py-3 px-4">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          i.status === 'PASS' ? 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300' :
                          'bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                        }`}>
                          {i.status === 'PASS' ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
                          {i.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{i.inspectorName}</td>
                      <td className="py-3 px-4 text-xs text-slate-400">{new Date(i.inspectionDate).toLocaleDateString()}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Non-Conformance Reports (NCR) */}
      {activeTab === 'ncrs' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {ncrs.length === 0 ? (
            <div className="col-span-2 p-8 text-center text-slate-400 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
              No Non-Conformance Reports recorded. Quality compliance 100%.
            </div>
          ) : (
            ncrs.map((n) => (
              <div key={n.id} className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-rose-500 bg-rose-50 dark:bg-rose-950/40 px-2 py-0.5 rounded">
                    {n.ncrNumber}
                  </span>
                  <span className={`px-2 py-0.5 rounded text-xs font-semibold ${
                    n.severity === 'CRITICAL' ? 'bg-rose-600 text-white' :
                    n.severity === 'MAJOR' ? 'bg-amber-600 text-white' :
                    'bg-slate-600 text-white'
                  }`}>
                    {n.severity}
                  </span>
                </div>
                <h3 className="font-bold text-slate-900 dark:text-white">{n.title}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">{n.description}</p>
                {n.rootCause && (
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">Root Cause:</span> {n.rootCause}
                  </div>
                )}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
                  <span>Raised by: {n.raisedBy}</span>
                  <span className="font-semibold text-indigo-500">{n.status}</span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Log Inspection Modal */}
      {showInspectionModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-indigo-500" /> Log Quality Inspection
            </h3>
            <form onSubmit={handleCreateInspection} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Inspection Type</label>
                <select
                  value={inspectionType}
                  onChange={(e) => setInspectionType(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-sm"
                >
                  <option value="INCOMING">Incoming Raw Material</option>
                  <option value="IN_PROCESS">In-Process Shopfloor</option>
                  <option value="FINAL">Final Goods Dispatch</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Sample Size</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={sampleSize}
                    onChange={(e) => setSampleSize(Number(e.target.value))}
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Defects Found</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={defectsFound}
                    onChange={(e) => setDefectsFound(Number(e.target.value))}
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Outcome</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-sm font-semibold"
                >
                  <option value="PASS">PASS (Accept Batch)</option>
                  <option value="FAIL">FAIL (Quarantine & Raise NCR)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Inspector Notes</label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Surface finish, tensile test results, tolerances..."
                  rows={2}
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowInspectionModal(false)}
                  className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 rounded-xl text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold"
                >
                  {submitting ? 'Recording...' : 'Record Inspection'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Raise NCR Modal */}
      {showNCRModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-rose-300 dark:border-rose-900/60 rounded-2xl p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-rose-500" /> Raise Non-Conformance Report (NCR)
            </h3>
            <form onSubmit={handleCreateNCR} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">NCR Title</label>
                <input
                  type="text"
                  required
                  value={ncrTitle}
                  onChange={(e) => setNcrTitle(e.target.value)}
                  placeholder="e.g. Dimensional deviation beyond ±0.05mm tolerance"
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Severity</label>
                <select
                  value={ncrSeverity}
                  onChange={(e) => setNcrSeverity(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-sm"
                >
                  <option value="CRITICAL">CRITICAL (Immediate Line Stoppage)</option>
                  <option value="MAJOR">MAJOR (Rework Required)</option>
                  <option value="MINOR">MINOR (Use As Is with Concession)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Description & Evidence</label>
                <textarea
                  required
                  value={ncrDescription}
                  onChange={(e) => setNcrDescription(e.target.value)}
                  placeholder="Detailed defect analysis..."
                  rows={2}
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNCRModal(false)}
                  className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 rounded-xl text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-rose-600/20"
                >
                  {submitting ? 'Raising...' : 'Issue NCR'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
