'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { CheckCircle2, FileCheck2, Plus, XCircle } from 'lucide-react';

interface LeavePolicyRecord {
  id: string;
  policyName: string;
  policyVersion: string;
  effectiveFrom: string;
  applicableDepartment: string;
  employeeCategory: string;
  leaveType: string;
  annualEntitlement: number;
  accrualFrequency: string;
  status: string;
}

export default function LeavePoliciesPage() {
  const [policies, setPolicies] = useState<LeavePolicyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({
    policyName: '',
    policyVersion: '1.0',
    effectiveFrom: new Date().toISOString().slice(0, 10),
    applicableDepartment: 'All Departments',
    employeeCategory: 'All Employees',
    leaveType: 'Casual Leave',
    annualEntitlement: 12,
    accrualFrequency: 'ANNUAL',
  });

  const loadPolicies = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/v1/hrms/leave-policies');
      const data = await res.json();
      if (res.ok) setPolicies(data.policies || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPolicies();
  }, [loadPolicies]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/v1/hrms/leave-policies', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setForm({ ...form, policyName: '' });
      loadPolicies();
    }
  };

  const handleAction = async (id: string, action: 'APPROVE' | 'REJECT') => {
    const res = await fetch('/api/v1/hrms/leave-policies', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, action }),
    });
    if (res.ok) loadPolicies();
  };

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <FileCheck2 className="h-6 w-6 text-primary" /> Leave Policy &amp; Entitlement Management
        </h1>
        <p className="text-sm text-muted-foreground">
          Versioned leave policies with effective-date rules. Historical leave records remain intact across policy revisions.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="rounded-xl border border-border bg-card p-5 space-y-4">
        <h2 className="font-bold text-sm uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          <Plus className="h-4 w-4" /> Create Leave Policy Version
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input required placeholder="Policy Name" value={form.policyName} onChange={(e) => setForm({ ...form, policyName: e.target.value })} className="px-3 py-2 rounded-lg border border-border bg-zinc-900 text-zinc-100 text-sm" />
          <input required placeholder="Version (e.g. 1.0)" value={form.policyVersion} onChange={(e) => setForm({ ...form, policyVersion: e.target.value })} className="px-3 py-2 rounded-lg border border-border bg-zinc-900 text-zinc-100 text-sm" />
          <input required type="date" value={form.effectiveFrom} onChange={(e) => setForm({ ...form, effectiveFrom: e.target.value })} className="px-3 py-2 rounded-lg border border-border bg-zinc-900 text-zinc-100 text-sm" />
          <select value={form.leaveType} onChange={(e) => setForm({ ...form, leaveType: e.target.value })} className="px-3 py-2 rounded-lg border border-border bg-zinc-900 text-zinc-100 text-sm">
            <option value="Casual Leave">Casual Leave</option>
            <option value="Sick Leave">Sick Leave</option>
            <option value="Earned Leave">Earned Leave</option>
            <option value="Annual Leave">Annual Leave</option>
            <option value="Unpaid Leave">Unpaid Leave</option>
            <option value="Compensatory Off">Compensatory Off</option>
          </select>
          <input required type="number" min={0} placeholder="Annual Entitlement (days)" value={form.annualEntitlement} onChange={(e) => setForm({ ...form, annualEntitlement: Number(e.target.value) })} className="px-3 py-2 rounded-lg border border-border bg-zinc-900 text-zinc-100 text-sm" />
          <input placeholder="Department" value={form.applicableDepartment} onChange={(e) => setForm({ ...form, applicableDepartment: e.target.value })} className="px-3 py-2 rounded-lg border border-border bg-zinc-900 text-zinc-100 text-sm" />
          <input placeholder="Employee Category" value={form.employeeCategory} onChange={(e) => setForm({ ...form, employeeCategory: e.target.value })} className="px-3 py-2 rounded-lg border border-border bg-zinc-900 text-zinc-100 text-sm" />
          <select value={form.accrualFrequency} onChange={(e) => setForm({ ...form, accrualFrequency: e.target.value })} className="px-3 py-2 rounded-lg border border-border bg-zinc-900 text-zinc-100 text-sm">
            <option value="ANNUAL">Annual</option>
            <option value="MONTHLY">Monthly</option>
            <option value="QUARTERLY">Quarterly</option>
          </select>
        </div>
        <button type="submit" className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-semibold">
          Submit Leave Policy
        </button>
      </form>

      <div className="rounded-xl border border-border bg-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs uppercase text-muted-foreground border-b border-border">
            <tr>
              <th className="text-left px-4 py-3">Policy Name</th>
              <th className="text-left px-4 py-3">Version</th>
              <th className="text-left px-4 py-3">Leave Type</th>
              <th className="text-left px-4 py-3">Entitlement</th>
              <th className="text-left px-4 py-3">Effective From</th>
              <th className="text-left px-4 py-3">Status</th>
              <th className="text-right px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {loading ? (
              <tr><td colSpan={7} className="px-4 py-6 text-center text-muted-foreground">Loading...</td></tr>
            ) : policies.length === 0 ? (
              <tr><td colSpan={7} className="px-4 py-6 text-center text-muted-foreground">No leave policies found.</td></tr>
            ) : (
              policies.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-semibold">{p.policyName}</td>
                  <td className="px-4 py-3 font-mono text-xs">v{p.policyVersion}</td>
                  <td className="px-4 py-3 text-xs">{p.leaveType}</td>
                  <td className="px-4 py-3 text-xs">{p.annualEntitlement} days ({p.accrualFrequency})</td>
                  <td className="px-4 py-3 text-xs">{new Date(p.effectiveFrom).toLocaleDateString()}</td>
                  <td className="px-4 py-3 text-xs font-semibold">{p.status}</td>
                  <td className="px-4 py-3 text-right space-x-2">
                    {p.status === 'SUBMITTED' && (
                      <>
                        <button onClick={() => handleAction(p.id, 'APPROVE')} className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white text-xs">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                        </button>
                        <button onClick={() => handleAction(p.id, 'REJECT')} className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-red-600 text-white text-xs">
                          <XCircle className="h-3.5 w-3.5" /> Reject
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
