'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { GitBranch, ShieldAlert, CheckCircle2, AlertTriangle, Search, Plus, Filter, ArrowRight, RefreshCw, Layers, ShieldCheck } from 'lucide-react';

export default function TraceabilityPage() {
  const [batches, setBatches] = useState<any[]>([]);
  const [finishedBatches, setFinishedBatches] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedBatch, setSelectedBatch] = useState<any>(null);
  const [showRecallModal, setShowRecallModal] = useState(false);
  const [recallReason, setRecallReason] = useState('');
  const [recallAction, setRecallAction] = useState('QUARANTINE');
  const [actionLoading, setActionLoading] = useState(false);
  const [message, setMessage] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/traceability?search=${encodeURIComponent(search)}&status=${statusFilter}`);
      if (res.ok) {
        const data = await res.json();
        setBatches(data.batches || []);
        setFinishedBatches(data.finishedGoodsBatches || []);
        setStats(data.stats || null);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    let ignore = false;
    async function init() {
      if (!ignore) {
        await loadData();
      }
    }
    init();
    return () => {
      ignore = true;
    };
  }, [loadData]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadData();
  };

  const handleInitiateRecall = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBatch || !recallReason) return;
    setActionLoading(true);
    setMessage('');
    try {
      const res = await fetch('/api/v1/traceability', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'createRecall',
          materialBatchId: selectedBatch.id,
          reason: recallReason,
          actionRequired: recallAction,
        }),
      });
      if (res.ok) {
        setMessage('Batch recall protocol successfully triggered & quarantined.');
        setShowRecallModal(false);
        setRecallReason('');
        loadData();
      } else {
        const d = await res.json();
        setMessage(`Error: ${d.error || 'Failed to trigger recall'}`);
      }
    } catch {
      setMessage('Network error triggering recall.');
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 font-semibold text-xs uppercase tracking-wider">
            <GitBranch className="w-4 h-4" /> Enterprise Material Governance
          </div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-white mt-1">
            Batch & Material Traceability
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            End-to-end genealogical tracking from Raw Material GRN $\rightarrow$ Quality Inspection $\rightarrow$ Production Batch $\rightarrow$ Finished Goods.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => loadData()}
            className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900 text-slate-600 dark:text-slate-300 transition"
            title="Refresh Ledger"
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
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Material Batches</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{stats?.totalBatches || batches.length}</p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Available / Released</p>
          <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">{stats?.availableBatches || 0}</p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">Quarantined / QC</p>
          <p className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">{stats?.quarantinedBatches || 0}</p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400">Active Recalls</p>
          <p className="text-2xl font-bold text-rose-600 dark:text-rose-400 mt-1">{stats?.activeRecalls || 0}</p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
        <form onSubmit={handleSearchSubmit} className="relative w-full sm:w-96">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Batch #, Material, Supplier..."
            className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
          />
        </form>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Filter className="w-4 h-4 text-slate-400" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="ALL">All Statuses</option>
            <option value="AVAILABLE">AVAILABLE (Released)</option>
            <option value="QUARANTINED">QUARANTINED (Under QC)</option>
            <option value="DEPLETED">DEPLETED (Consumed)</option>
            <option value="RECALLED">RECALLED (Containment)</option>
          </select>
        </div>
      </div>

      {/* Material Batches Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="font-bold text-slate-900 dark:text-white text-base flex items-center gap-2">
            <Layers className="w-4 h-4 text-indigo-500" /> Raw Material Batches & Genealogy
          </h2>
          <span className="text-xs text-slate-400">{batches.length} records</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-xs uppercase tracking-wider text-slate-500 font-semibold">
                <th className="py-3 px-4">Batch Number</th>
                <th className="py-3 px-4">Raw Material</th>
                <th className="py-3 px-4">Supplier & GRN</th>
                <th className="py-3 px-4">Remaining / Initial</th>
                <th className="py-3 px-4">QC Status</th>
                <th className="py-3 px-4">Batch Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">Loading batch genealogy...</td>
                </tr>
              ) : batches.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">No material batches found matching criteria.</td>
                </tr>
              ) : (
                batches.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition">
                    <td className="py-3.5 px-4 font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                      {b.batchNumber}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-900 dark:text-white">{b.rawMaterial?.name}</div>
                      <div className="text-xs text-slate-400 font-mono">{b.rawMaterial?.sku}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="text-slate-800 dark:text-slate-200">{b.supplier?.name || 'In-House'}</div>
                      <div className="text-xs text-slate-400 font-mono">{b.grn?.grnNumber || 'Direct Transfer'}</div>
                    </td>
                    <td className="py-3.5 px-4 font-mono">
                      <span className="font-semibold text-slate-900 dark:text-white">{b.remainingQuantity}</span>
                      <span className="text-slate-400"> / {b.initialQuantity} {b.rawMaterial?.unit}</span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        b.qcStatus === 'PASSED' ? 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300' :
                        b.qcStatus === 'FAILED' ? 'bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300' :
                        'bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                      }`}>
                        {b.qcStatus}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        b.status === 'AVAILABLE' ? 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300' :
                        b.status === 'RECALLED' ? 'bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300' :
                        'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}>
                        {b.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-2">
                      <button
                        onClick={() => setSelectedBatch(b)}
                        className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        Genealogy
                      </button>
                      {b.status !== 'RECALLED' && (
                        <button
                          onClick={() => {
                            setSelectedBatch(b);
                            setShowRecallModal(true);
                          }}
                          className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline"
                        >
                          Trigger Recall
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Selected Batch Genealogy Modal / Drawer */}
      {selectedBatch && !showRecallModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <GitBranch className="w-5 h-5 text-indigo-500" />
                Genealogy Trace: {selectedBatch.batchNumber}
              </h3>
              <button onClick={() => setSelectedBatch(null)} className="text-slate-400 hover:text-white">✕</button>
            </div>
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl">
                <div><span className="text-slate-400">Material:</span> <span className="font-medium text-slate-900 dark:text-white">{selectedBatch.rawMaterial?.name}</span></div>
                <div><span className="text-slate-400">Supplier:</span> <span className="font-medium text-slate-900 dark:text-white">{selectedBatch.supplier?.name}</span></div>
                <div><span className="text-slate-400">GRN Ref:</span> <span className="font-mono text-indigo-400">{selectedBatch.grn?.grnNumber || 'N/A'}</span></div>
                <div><span className="text-slate-400">Stock Balance:</span> <span className="font-bold text-slate-900 dark:text-white">{selectedBatch.remainingQuantity} / {selectedBatch.initialQuantity}</span></div>
              </div>

              <div>
                <h4 className="font-semibold text-slate-900 dark:text-white mb-2">Downstream Production Consumptions</h4>
                {selectedBatch.consumptions?.length === 0 ? (
                  <p className="text-xs text-slate-400 italic">No production consumptions recorded for this batch yet.</p>
                ) : (
                  <div className="space-y-2">
                    {selectedBatch.consumptions?.map((c: any) => (
                      <div key={c.id} className="p-3 border border-slate-200 dark:border-slate-800 rounded-xl text-xs flex justify-between items-center">
                        <div>
                          <span className="font-mono text-indigo-500">PO: {c.productionOrder?.orderNumber || c.productionOrderId}</span>
                          <span className="ml-2 text-slate-700 dark:text-slate-300">({c.productionOrder?.product?.name})</span>
                        </div>
                        <div className="font-semibold">{c.quantityUsed} used</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end">
              <button
                onClick={() => setSelectedBatch(null)}
                className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl text-sm font-medium transition"
              >
                Close Trace
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Recall Trigger Modal */}
      {showRecallModal && selectedBatch && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-rose-300 dark:border-rose-900/60 rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 font-bold text-lg">
              <ShieldAlert className="w-5 h-5" /> Trigger Batch Containment & Recall
            </div>
            <p className="text-xs text-slate-500">
              Triggering a recall for batch <span className="font-mono font-bold text-rose-500">{selectedBatch.batchNumber}</span> immediately flags inventory, halts linked WIP production, and opens an audit record.
            </p>
            <form onSubmit={handleInitiateRecall} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-400 mb-1">Reason for Recall</label>
                <textarea
                  required
                  value={recallReason}
                  onChange={(e) => setRecallReason(e.target.value)}
                  placeholder="e.g. Critical metallurgical impurity detected in laboratory test..."
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                  rows={3}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 dark:text-slate-400 mb-1">Mandated Action</label>
                <select
                  value={recallAction}
                  onChange={(e) => setRecallAction(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none"
                >
                  <option value="QUARANTINE">Quarantine & Contain</option>
                  <option value="SCRAP">Scrap & Destroy</option>
                  <option value="RETURN_TO_SUPPLIER">Return to Supplier</option>
                </select>
              </div>
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowRecallModal(false)}
                  className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 rounded-xl text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-rose-600/20"
                >
                  {actionLoading ? 'Triggering...' : 'Confirm Recall Action'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
