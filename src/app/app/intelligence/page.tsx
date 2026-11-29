'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  TrendingUp,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Layers,
  Calendar,
  RefreshCw,
  Search,
  Filter,
  Check,
  X,
  FileText,
  Clock,
  Archive,
  ArrowRight,
  ShieldAlert,
  Building2,
} from 'lucide-react';

export default function OperationalIntelligencePage() {
  const [activeTab, setActiveTab] = useState<'overview' | 'suppliers' | 'approvals' | 'reservations' | 'audit' | 'alerts'>('overview');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  // Module data states
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [supplierSummary, setSupplierSummary] = useState<any>(null);
  const [approvals, setApprovals] = useState<any[]>([]);
  const [approvalStats, setApprovalStats] = useState<any>(null);
  const [materialPlanning, setMaterialPlanning] = useState<any[]>([]);
  const [reservations, setReservations] = useState<any[]>([]);
  const [planningStats, setPlanningStats] = useState<any>(null);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [alertStats, setAlertStats] = useState<any>(null);

  // Modal / Action states
  const [evalModalSupplier, setEvalModalSupplier] = useState<any>(null);
  const [qualityRating, setQualityRating] = useState(5);
  const [deliveryRating, setDeliveryRating] = useState(5);
  const [auditNotes, setAuditNotes] = useState('');

  const loadAllIntelligence = useCallback(async () => {
    setLoading(true);
    try {
      const [supRes, aprRes, planRes, audRes, altRes] = await Promise.all([
        fetch('/api/v1/intelligence/supplier-performance'),
        fetch('/api/v1/intelligence/approvals'),
        fetch('/api/v1/intelligence/inventory-planning'),
        fetch('/api/v1/intelligence/audit-trail'),
        fetch('/api/v1/intelligence/alerts'),
      ]);

      if (supRes.ok) {
        const d = await supRes.json();
        setSuppliers(d.suppliers || []);
        setSupplierSummary(d.summary || null);
      }
      if (aprRes.ok) {
        const d = await aprRes.json();
        setApprovals(d.approvals || []);
        setApprovalStats(d.stats || null);
      }
      if (planRes.ok) {
        const d = await planRes.json();
        setMaterialPlanning(d.materialPlanning || []);
        setReservations(d.reservations || []);
        setPlanningStats(d.stats || null);
      }
      if (audRes.ok) {
        const d = await audRes.json();
        setAuditLogs(d.logs || []);
      }
      if (altRes.ok) {
        const d = await altRes.json();
        setAlerts(d.alerts || []);
        setAlertStats(d.stats || null);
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
        await loadAllIntelligence();
      }
    }
    init();
    return () => {
      ignore = true;
    };
  }, [loadAllIntelligence]);

  const handleDecision = async (id: string, decision: 'Approved' | 'Rejected') => {
    try {
      const res = await fetch('/api/v1/intelligence/approvals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'decide', id, decision, decisionNotes: `Authorized via Executive Console` }),
      });
      const data = await res.json();
      if (res.ok) {
        setMessage(`Approval request ${decision.toLowerCase()} successfully.`);
        loadAllIntelligence();
      } else {
        setMessage(`Error: ${data.error || 'Operation forbidden'}`);
      }
    } catch {
      setMessage('Network error handling approval decision.');
    }
  };

  const handleRecordEvaluation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evalModalSupplier) return;
    try {
      const res = await fetch('/api/v1/intelligence/supplier-performance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          supplierId: evalModalSupplier.id,
          qualityRating: Number(qualityRating),
          deliveryRating: Number(deliveryRating),
          auditNotes,
        }),
      });
      if (res.ok) {
        setMessage('Supplier evaluation recorded in ledger & audit trail.');
        setEvalModalSupplier(null);
        setAuditNotes('');
        loadAllIntelligence();
      }
    } catch {
      setMessage('Error recording evaluation.');
    }
  };

  const handleResolveAlert = async (id: string) => {
    try {
      const res = await fetch('/api/v1/intelligence/alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'resolve', id, resolutionNote: 'Cleared by operations manager' }),
      });
      if (res.ok) {
        setMessage('Alert marked resolved.');
        loadAllIntelligence();
      }
    } catch {
      setMessage('Error resolving alert.');
    }
  };

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 font-semibold text-xs uppercase tracking-wider">
            <TrendingUp className="w-4 h-4" /> Industrial ERP Intelligence & Governance
          </div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-white mt-1">
            Manufacturing Operational Excellence
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Unified control: Supplier Performance, Advanced Approvals, Stock Reservations, Immutable Audit Logs, and Real-time Alerts.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => loadAllIntelligence()}
            className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900 text-slate-600 dark:text-slate-300 transition"
            title="Refresh Intelligence Data"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {message && (
        <div className="p-4 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-indigo-800 dark:text-indigo-200 text-sm flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-indigo-600" />
            <span>{message}</span>
          </div>
          <button onClick={() => setMessage('')} className="text-xs font-semibold hover:underline">Dismiss</button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 gap-6 overflow-x-auto text-sm font-semibold">
        {[
          { key: 'overview', label: 'Executive Intelligence', count: null },
          { key: 'suppliers', label: 'Supplier Performance', count: suppliers.length },
          { key: 'approvals', label: 'Approval Centre', count: approvalStats?.pending || 0 },
          { key: 'reservations', label: 'Inventory Planning', count: planningStats?.activeReservations || 0 },
          { key: 'alerts', label: 'Operational Alerts', count: alertStats?.active || 0 },
          { key: 'audit', label: 'Audit Trail', count: auditLogs.length },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key as any)}
            className={`pb-3 border-b-2 whitespace-nowrap transition flex items-center gap-1.5 ${
              activeTab === tab.key
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <span>{tab.label}</span>
            {tab.count !== null && (
              <span className={`px-2 py-0.5 rounded-full text-xs font-mono ${
                activeTab === tab.key ? 'bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
              }`}>
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* TAB 1: EXECUTIVE INTELLIGENCE OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Material Readiness</p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{planningStats?.readinessScore || '100%'}</p>
              <p className="text-xs text-emerald-600 mt-1">BOM Stock Sufficiency</p>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-600">Pending Approvals</p>
              <p className="text-2xl font-bold text-amber-600 mt-1">{approvalStats?.pending || 0}</p>
              <p className="text-xs text-slate-500 mt-1">Requisitions & Orders</p>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-rose-600">Active Alerts</p>
              <p className="text-2xl font-bold text-rose-600 mt-1">{alertStats?.active || 0}</p>
              <p className="text-xs text-slate-500 mt-1">{alertStats?.critical || 0} Critical</p>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">Supplier Quality Score</p>
              <p className="text-2xl font-bold text-indigo-600 mt-1">{supplierSummary?.averageOverallScore || 95}/100</p>
              <p className="text-xs text-slate-500 mt-1">Across {suppliers.length} vendors</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Quick Pending Approvals Widget */}
            <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-amber-500" /> Pending Action Approvals
                </h3>
                <button onClick={() => setActiveTab('approvals')} className="text-xs font-semibold text-indigo-600 hover:underline">
                  View All ({approvalStats?.pending || 0})
                </button>
              </div>
              {approvals.filter((a) => a.status === 'Pending').length === 0 ? (
                <p className="text-xs text-slate-400 italic py-4 text-center">No pending approvals in queue.</p>
              ) : (
                <div className="space-y-2">
                  {approvals.filter((a) => a.status === 'Pending').slice(0, 3).map((a) => (
                    <div key={a.id} className="p-3 border border-slate-100 dark:border-slate-800 rounded-xl flex items-center justify-between text-xs">
                      <div>
                        <div className="font-semibold text-slate-800 dark:text-slate-200">{a.title}</div>
                        <div className="text-slate-400">{a.type} • Requested by {a.requester?.name || 'User'}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleDecision(a.id, 'Approved')}
                          className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-semibold"
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => handleDecision(a.id, 'Rejected')}
                          className="px-2.5 py-1 bg-rose-600 hover:bg-rose-500 text-white rounded-lg font-semibold"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Critical Alerts Widget */}
            <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-500" /> Active Operations Alerts
                </h3>
                <button onClick={() => setActiveTab('alerts')} className="text-xs font-semibold text-indigo-600 hover:underline">
                  View All ({alertStats?.active || 0})
                </button>
              </div>
              {alerts.filter((a) => a.status === 'ACTIVE').length === 0 ? (
                <p className="text-xs text-slate-400 italic py-4 text-center">All operational parameters normal.</p>
              ) : (
                <div className="space-y-2">
                  {alerts.filter((a) => a.status === 'ACTIVE').slice(0, 3).map((alt) => (
                    <div key={alt.id} className="p-3 border border-slate-100 dark:border-slate-800 rounded-xl flex items-center justify-between text-xs">
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white">{alt.title}</div>
                        <div className="text-slate-500">{alt.description}</div>
                      </div>
                      <button
                        onClick={() => handleResolveAlert(alt.id)}
                        className="px-2.5 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 rounded-lg"
                      >
                        Resolve
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SUPPLIER PERFORMANCE MANAGEMENT */}
      {activeTab === 'suppliers' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="font-bold text-slate-900 dark:text-white text-base">Supplier Performance & Quality Index</h2>
            <span className="text-xs text-slate-400">{suppliers.length} rated suppliers</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-xs uppercase tracking-wider text-slate-500 font-semibold">
                  <th className="py-3 px-4">Supplier Name</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4">Fulfilled POs</th>
                  <th className="py-3 px-4">Rejection Rate</th>
                  <th className="py-3 px-4">On-Time %</th>
                  <th className="py-3 px-4">Overall Score</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {suppliers.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                    <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-white">{s.name}</td>
                    <td className="py-3.5 px-4 text-slate-600 dark:text-slate-400">{s.email || s.phone || 'N/A'}</td>
                    <td className="py-3.5 px-4 font-mono">{s.completedPOs} / {s.totalPOs}</td>
                    <td className="py-3.5 px-4 font-mono text-rose-500 font-bold">{s.rejectionRate}</td>
                    <td className="py-3.5 px-4 font-mono text-emerald-600 font-semibold">{s.onTimeDeliveryRate}</td>
                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400">
                        {s.overallScore}/100
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => setEvalModalSupplier(s)}
                        className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        + Evaluate Vendor
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: CENTRALIZED APPROVALS */}
      {activeTab === 'approvals' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="font-bold text-slate-900 dark:text-white text-base">Corporate Governance & Approvals Centre</h2>
            <span className="text-xs text-slate-400">{approvals.length} requests in ledger</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-xs uppercase tracking-wider text-slate-500 font-semibold">
                  <th className="py-3 px-4">Ref #</th>
                  <th className="py-3 px-4">Workflow Type</th>
                  <th className="py-3 px-4">Request Title</th>
                  <th className="py-3 px-4">Requester</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Decision Date</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {approvals.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                    <td className="py-3.5 px-4 font-mono font-semibold text-indigo-600">{a.referenceId || a.id.slice(0, 8)}</td>
                    <td className="py-3.5 px-4 font-medium text-slate-700 dark:text-slate-300">{a.type}</td>
                    <td className="py-3.5 px-4 text-slate-900 dark:text-white font-medium">{a.title}</td>
                    <td className="py-3.5 px-4 text-slate-500">{a.requester?.name || 'User'}</td>
                    <td className="py-3.5 px-4">
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        a.status === 'Approved' ? 'bg-emerald-100 text-emerald-700' :
                        a.status === 'Rejected' ? 'bg-rose-100 text-rose-700' :
                        'bg-amber-100 text-amber-700'
                      }`}>
                        {a.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-400">{a.decisionDate ? new Date(a.decisionDate).toLocaleDateString() : 'Pending'}</td>
                    <td className="py-3.5 px-4 text-right space-x-2">
                      {a.status === 'Pending' && (
                        <>
                          <button
                            onClick={() => handleDecision(a.id, 'Approved')}
                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => handleDecision(a.id, 'Rejected')}
                            className="px-2.5 py-1 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-xs font-semibold"
                          >
                            Reject
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: INVENTORY RESERVATION & PLANNING */}
      {activeTab === 'reservations' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="font-bold text-slate-900 dark:text-white text-base">Material Availability & Reserved Inventory</h2>
            <span className="text-xs text-slate-400">{materialPlanning.length} items evaluated</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-xs uppercase tracking-wider text-slate-500 font-semibold">
                  <th className="py-3 px-4">Raw Material</th>
                  <th className="py-3 px-4">Physical On-Hand</th>
                  <th className="py-3 px-4">Reserved Quantity</th>
                  <th className="py-3 px-4">Free Available Stock</th>
                  <th className="py-3 px-4">Safety Threshold</th>
                  <th className="py-3 px-4">Readiness Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {materialPlanning.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                    <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-white">
                      <div>{m.name}</div>
                      <div className="text-xs text-slate-400 font-mono">{m.sku}</div>
                    </td>
                    <td className="py-3.5 px-4 font-mono font-medium">{m.currentStock} {m.unit}</td>
                    <td className="py-3.5 px-4 font-mono text-amber-600 font-semibold">{m.reservedStock} {m.unit}</td>
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-900 dark:text-white">{m.freeAvailableStock} {m.unit}</td>
                    <td className="py-3.5 px-4 font-mono text-slate-500">{m.minStock} {m.unit}</td>
                    <td className="py-3.5 px-4">
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        m.status === 'OPTIMAL' ? 'bg-emerald-100 text-emerald-700' :
                        m.status === 'CRITICAL' ? 'bg-rose-100 text-rose-700' :
                        'bg-amber-100 text-amber-700'
                      }`}>
                        {m.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: OPERATIONAL ALERTS */}
      {activeTab === 'alerts' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {alerts.map((alt) => (
            <div key={alt.id} className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-indigo-500 bg-indigo-50 dark:bg-indigo-950/40 px-2 py-0.5 rounded">
                  {alt.alertNumber}
                </span>
                <span className={`px-2 py-0.5 rounded text-xs font-semibold ${
                  alt.severity === 'CRITICAL' ? 'bg-rose-600 text-white' :
                  alt.severity === 'HIGH' ? 'bg-amber-600 text-white' :
                  'bg-slate-600 text-white'
                }`}>
                  {alt.severity}
                </span>
              </div>
              <h3 className="font-bold text-slate-900 dark:text-white">{alt.title}</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">{alt.description}</p>
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
                <span>{new Date(alt.createdAt).toLocaleDateString()}</span>
                {alt.status === 'ACTIVE' ? (
                  <button
                    onClick={() => handleResolveAlert(alt.id)}
                    className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-semibold"
                  >
                    Resolve Alert
                  </button>
                ) : (
                  <span className="text-emerald-500 font-semibold">Resolved</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 6: AUDIT TRAIL */}
      {activeTab === 'audit' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="font-bold text-slate-900 dark:text-white text-base">Immutable System Audit Log</h2>
            <span className="text-xs text-slate-400">{auditLogs.length} events logged</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-xs uppercase tracking-wider text-slate-500 font-semibold">
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Module</th>
                  <th className="py-3 px-4">Actor</th>
                  <th className="py-3 px-4">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-4 text-xs font-mono text-slate-400">{new Date(log.timestamp).toLocaleString()}</td>
                    <td className="py-3 px-4 font-mono font-semibold text-indigo-600 dark:text-indigo-400">{log.action}</td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{log.module}</td>
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">{log.user}</td>
                    <td className="py-3 px-4 text-xs font-mono text-slate-500 max-w-md truncate">{log.details || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Supplier Evaluation Modal */}
      {evalModalSupplier && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Evaluate {evalModalSupplier.name}</h3>
            <form onSubmit={handleRecordEvaluation} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Quality Rating (1-5)</label>
                  <input
                    type="number"
                    min="1"
                    max="5"
                    step="0.5"
                    value={qualityRating}
                    onChange={(e) => setQualityRating(Number(e.target.value))}
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Delivery Rating (1-5)</label>
                  <input
                    type="number"
                    min="1"
                    max="5"
                    step="0.5"
                    value={deliveryRating}
                    onChange={(e) => setDeliveryRating(Number(e.target.value))}
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Auditor Evaluation Notes</label>
                <textarea
                  value={auditNotes}
                  onChange={(e) => setAuditNotes(e.target.value)}
                  placeholder="Compliance assessment, audit observations..."
                  rows={3}
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEvalModalSupplier(null)}
                  className="px-4 py-2 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-indigo-600/20"
                >
                  Save Evaluation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
