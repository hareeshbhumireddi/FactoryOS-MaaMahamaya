'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Archive, CheckCircle2, DollarSign, Plus, RefreshCw, ShieldAlert, UserCheck, UserMinus } from 'lucide-react';

interface LifecycleEpisode {
  id: string;
  employeeId: string;
  episodeNumber: number;
  lifecycleCategory: string;
  subStatus: string;
  separationType: string | null;
  effectiveDate: string | null;
  lastWorkingDay: string | null;
  reasonCategory: string | null;
  reason: string | null;
  clearanceStatus: string;
  propertyReturned: boolean;
  handoverStatus: string;
  isConfidential: boolean;
  isRejoin: boolean;
  createdByName: string;
  approvedByName: string | null;
}

interface SettlementRecord {
  id: string;
  employeeId: string;
  separationType: string;
  settlementAmount: number;
  reviewStatus: string;
  paymentStatus: string;
  hrApprovedBy: string | null;
  financeApprovedBy: string | null;
}

const TABS = [
  { id: 'ALL', label: 'Overview' },
  { id: 'RESIGNED', label: 'Resigned' },
  { id: 'RETIRED', label: 'Retired' },
  { id: 'TERMINATED', label: 'Terminated' },
  { id: 'ARCHIVED', label: 'Archived' },
  { id: 'REJOIN', label: 'Rejoining' },
  { id: 'SETTLEMENT', label: 'Final Settlement' },
] as const;

export default function EmployeeLifecyclePage() {
  const [tab, setTab] = useState<string>('ALL');
  const [episodes, setEpisodes] = useState<LifecycleEpisode[]>([]);
  const [settlements, setSettlements] = useState<SettlementRecord[]>([]);
  const [stats, setStats] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({
    employeeId: '',
    lifecycleCategory: 'RESIGNED',
    subStatus: 'Resignation Initiated',
    reasonCategory: 'Personal',
    reason: '',
    isRejoin: false,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [epRes, setRes] = await Promise.all([
        fetch('/api/v1/hrms/lifecycle'),
        fetch('/api/v1/hrms/settlements'),
      ]);
      if (epRes.ok) {
        const d = await epRes.json();
        setEpisodes(d.episodes || []);
        setStats(d.stats || {});
      }
      if (setRes.ok) {
        const s = await setRes.json();
        setSettlements(s.settlements || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/v1/hrms/lifecycle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setForm({ ...form, employeeId: '', reason: '' });
      loadData();
    }
  };

  const handleApproveEpisode = async (id: string) => {
    const res = await fetch('/api/v1/hrms/lifecycle', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, approve: true, clearanceStatus: 'COMPLETED' }),
    });
    if (res.ok) loadData();
  };

  const handleSettlementAction = async (id: string, action: string) => {
    const res = await fetch('/api/v1/hrms/settlements', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, action }),
    });
    if (res.ok) loadData();
  };

  const filteredEpisodes = episodes.filter((ep) => {
    if (tab === 'ALL') return true;
    if (tab === 'REJOIN') return ep.isRejoin;
    return ep.lifecycleCategory === tab;
  });

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <UserMinus className="h-6 w-6 text-primary" /> Employee Lifecycle &amp; Separation Management
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage Resigned, Retired, Terminated, Archived, Rejoining employees, and Final Settlements.
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3">
        {[
          { label: 'Active', val: stats.active ?? 0, icon: UserCheck },
          { label: 'Resigned', val: stats.resigned ?? 0, icon: UserMinus },
          { label: 'Retired', val: stats.retired ?? 0, icon: UserCheck },
          { label: 'Terminated', val: stats.terminated ?? 0, icon: ShieldAlert },
          { label: 'Archived', val: stats.archived ?? 0, icon: Archive },
          { label: 'Notice Period', val: stats.noticePeriod ?? 0, icon: RefreshCw },
          { label: 'Rejoining', val: stats.rejoining ?? 0, icon: RefreshCw },
          { label: 'Settlements', val: settlements.length, icon: DollarSign },
        ].map((c) => (
          <div key={c.label} className="rounded-xl border border-border bg-card p-3.5">
            <div className="text-[11px] text-muted-foreground flex items-center gap-1">
              <c.icon className="h-3.5 w-3.5" /> {c.label}
            </div>
            <div className="text-xl font-bold mt-1">{c.val}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold border ${
              tab === t.id ? 'bg-primary text-primary-foreground border-primary' : 'bg-card border-border text-muted-foreground'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Initiate Lifecycle Action Form */}
      {tab !== 'SETTLEMENT' && (
        <form onSubmit={handleSubmit} className="rounded-xl border border-border bg-card p-5 space-y-4">
          <h2 className="font-bold text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <Plus className="h-4 w-4" /> Record Lifecycle / Separation / Rejoin Episode
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input required placeholder="Employee ID (UUID)" value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })} className="px-3 py-2 rounded-lg border border-border bg-zinc-900 text-zinc-100 text-sm" />
            <select value={form.lifecycleCategory} onChange={(e) => setForm({ ...form, lifecycleCategory: e.target.value })} className="px-3 py-2 rounded-lg border border-border bg-zinc-900 text-zinc-100 text-sm">
              <option value="RESIGNED">Resigned</option>
              <option value="RETIRED">Retired</option>
              <option value="TERMINATED">Terminated</option>
              <option value="ARCHIVED">Archived</option>
              <option value="ACTIVE">Active / Rejoin</option>
            </select>
            <input required placeholder="Sub-Status (e.g. Notice Period)" value={form.subStatus} onChange={(e) => setForm({ ...form, subStatus: e.target.value })} className="px-3 py-2 rounded-lg border border-border bg-zinc-900 text-zinc-100 text-sm" />
            <input required placeholder="Reason" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} className="px-3 py-2 rounded-lg border border-border bg-zinc-900 text-zinc-100 text-sm" />
          </div>
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <input type="checkbox" checked={form.isRejoin} onChange={(e) => setForm({ ...form, isRejoin: e.target.checked })} />
              Rejoining Former Employee
            </label>
            <button type="submit" className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-semibold">
              Record Episode
            </button>
          </div>
        </form>
      )}

      {/* Table */}
      {tab === 'SETTLEMENT' ? (
        <div className="rounded-xl border border-border bg-card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground border-b border-border">
              <tr>
                <th className="text-left px-4 py-3">Employee ID</th>
                <th className="text-left px-4 py-3">Separation</th>
                <th className="text-left px-4 py-3">Amount</th>
                <th className="text-left px-4 py-3">Review Status</th>
                <th className="text-left px-4 py-3">Payment</th>
                <th className="text-right px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {settlements.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3 font-mono text-xs">{s.employeeId}</td>
                  <td className="px-4 py-3 text-xs">{s.separationType}</td>
                  <td className="px-4 py-3 font-mono font-bold">₹{s.settlementAmount.toLocaleString()}</td>
                  <td className="px-4 py-3 text-xs">{s.reviewStatus}</td>
                  <td className="px-4 py-3 text-xs">{s.paymentStatus}</td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <button onClick={() => handleSettlementAction(s.id, 'HR_APPROVE')} className="px-2 py-1 rounded bg-blue-600 text-white text-xs">HR Approve</button>
                    <button onClick={() => handleSettlementAction(s.id, 'FINANCE_APPROVE')} className="px-2 py-1 rounded bg-emerald-600 text-white text-xs">Finance Approve</button>
                    <button onClick={() => handleSettlementAction(s.id, 'MARK_PAID')} className="px-2 py-1 rounded bg-indigo-600 text-white text-xs">Mark Paid</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground border-b border-border">
              <tr>
                <th className="text-left px-4 py-3">Employee ID</th>
                <th className="text-left px-4 py-3">Category</th>
                <th className="text-left px-4 py-3">Sub-Status</th>
                <th className="text-left px-4 py-3">Clearance</th>
                <th className="text-left px-4 py-3">Reason</th>
                <th className="text-right px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr><td colSpan={6} className="px-4 py-6 text-center text-muted-foreground">Loading...</td></tr>
              ) : filteredEpisodes.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-6 text-center text-muted-foreground">No lifecycle episodes found.</td></tr>
              ) : (
                filteredEpisodes.map((ep) => (
                  <tr key={ep.id}>
                    <td className="px-4 py-3 font-mono text-xs">{ep.employeeId} (#{ep.episodeNumber})</td>
                    <td className="px-4 py-3 text-xs font-semibold">{ep.lifecycleCategory}</td>
                    <td className="px-4 py-3 text-xs">{ep.subStatus}</td>
                    <td className="px-4 py-3 text-xs">{ep.clearanceStatus}</td>
                    <td className="px-4 py-3 text-xs max-w-xs truncate">{ep.reason}</td>
                    <td className="px-4 py-3 text-right">
                      {!ep.approvedByName && (
                        <button onClick={() => handleApproveEpisode(ep.id)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white text-xs">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
