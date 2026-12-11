'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { CheckCircle2, CreditCard, Plus, XCircle } from 'lucide-react';

interface BankDetailRecord {
  id: string;
  employeeId: string;
  accountHolderName: string;
  bankName: string;
  maskedAccountNo: string;
  ifscCode: string;
  branchName: string;
  accountType: string;
  verificationStatus: string;
  isActivePayroll: boolean;
  submittedByName: string;
  verifiedByName: string | null;
  rejectionReason: string | null;
  createdAt: string;
}

export default function BankDetailsPage() {
  const [records, setRecords] = useState<BankDetailRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    employeeId: '',
    accountHolderName: '',
    bankName: '',
    accountNumber: '',
    confirmAccountNumber: '',
    ifscCode: '',
    branchName: '',
    accountType: 'SAVINGS',
  });

  const loadRecords = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/v1/hrms/bank-details');
      const data = await res.json();
      if (res.ok) setRecords(data.bankDetails || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await fetch('/api/v1/hrms/bank-details', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Failed to submit bank details');
      return;
    }
    setForm({
      employeeId: '',
      accountHolderName: '',
      bankName: '',
      accountNumber: '',
      confirmAccountNumber: '',
      ifscCode: '',
      branchName: '',
      accountType: 'SAVINGS',
    });
    loadRecords();
  };

  const handleAction = async (id: string, action: 'APPROVE' | 'REJECT') => {
    let rejectionReason: string | undefined;
    if (action === 'REJECT') {
      const input = window.prompt('Enter mandatory rejection reason:');
      if (!input || !input.trim()) return;
      rejectionReason = input.trim();
    }
    const res = await fetch('/api/v1/hrms/bank-details', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, action, rejectionReason }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Action failed');
      return;
    }
    loadRecords();
  };

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <CreditCard className="h-6 w-6 text-primary" /> Employee Bank Details &amp; Verification
        </h1>
        <p className="text-sm text-muted-foreground">
          Encrypted bank account management with maker-checker verification. Full account numbers are never exposed.
        </p>
      </div>

      {error && <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm">{error}</div>}

      <form onSubmit={handleSubmit} className="rounded-xl border border-border bg-card p-5 space-y-4">
        <h2 className="font-bold text-sm uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          <Plus className="h-4 w-4" /> Submit Bank Details for Verification
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input required placeholder="Employee ID (UUID)" value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })} className="px-3 py-2 rounded-lg border border-border bg-zinc-900 text-zinc-100 text-sm" />
          <input required placeholder="Account Holder Name" value={form.accountHolderName} onChange={(e) => setForm({ ...form, accountHolderName: e.target.value })} className="px-3 py-2 rounded-lg border border-border bg-zinc-900 text-zinc-100 text-sm" />
          <input required placeholder="Bank Name" value={form.bankName} onChange={(e) => setForm({ ...form, bankName: e.target.value })} className="px-3 py-2 rounded-lg border border-border bg-zinc-900 text-zinc-100 text-sm" />
          <input required placeholder="Branch Name" value={form.branchName} onChange={(e) => setForm({ ...form, branchName: e.target.value })} className="px-3 py-2 rounded-lg border border-border bg-zinc-900 text-zinc-100 text-sm" />
          <input required type="password" placeholder="Account Number (9-18 digits)" value={form.accountNumber} onChange={(e) => setForm({ ...form, accountNumber: e.target.value })} className="px-3 py-2 rounded-lg border border-border bg-zinc-900 text-zinc-100 text-sm" />
          <input required type="password" placeholder="Confirm Account Number" value={form.confirmAccountNumber} onChange={(e) => setForm({ ...form, confirmAccountNumber: e.target.value })} className="px-3 py-2 rounded-lg border border-border bg-zinc-900 text-zinc-100 text-sm" />
          <input required placeholder="IFSC Code (e.g. SBIN0001234)" value={form.ifscCode} onChange={(e) => setForm({ ...form, ifscCode: e.target.value.toUpperCase() })} className="px-3 py-2 rounded-lg border border-border bg-zinc-900 text-zinc-100 text-sm" />
          <select value={form.accountType} onChange={(e) => setForm({ ...form, accountType: e.target.value })} className="px-3 py-2 rounded-lg border border-border bg-zinc-900 text-zinc-100 text-sm">
            <option value="SAVINGS">Savings</option>
            <option value="SALARY">Salary</option>
            <option value="CURRENT">Current</option>
          </select>
        </div>
        <button type="submit" className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-semibold">
          Submit for Verification
        </button>
      </form>

      <div className="rounded-xl border border-border bg-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs uppercase text-muted-foreground border-b border-border">
            <tr>
              <th className="text-left px-4 py-3">Account Holder</th>
              <th className="text-left px-4 py-3">Bank &amp; Branch</th>
              <th className="text-left px-4 py-3">Masked Account</th>
              <th className="text-left px-4 py-3">IFSC</th>
              <th className="text-left px-4 py-3">Status</th>
              <th className="text-left px-4 py-3">Payroll Active</th>
              <th className="text-right px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {loading ? (
              <tr><td colSpan={7} className="px-4 py-6 text-center text-muted-foreground">Loading...</td></tr>
            ) : records.length === 0 ? (
              <tr><td colSpan={7} className="px-4 py-6 text-center text-muted-foreground">No bank detail records found.</td></tr>
            ) : (
              records.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-semibold">{r.accountHolderName}</td>
                  <td className="px-4 py-3 text-xs">{r.bankName} · {r.branchName}</td>
                  <td className="px-4 py-3 font-mono text-xs">{r.maskedAccountNo}</td>
                  <td className="px-4 py-3 font-mono text-xs">{r.ifscCode}</td>
                  <td className="px-4 py-3 text-xs font-semibold">{r.verificationStatus}</td>
                  <td className="px-4 py-3 text-xs">{r.isActivePayroll ? 'Yes' : 'No'}</td>
                  <td className="px-4 py-3 text-right space-x-2">
                    {r.verificationStatus === 'SUBMITTED' && (
                      <>
                        <button onClick={() => handleAction(r.id, 'APPROVE')} className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white text-xs">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                        </button>
                        <button onClick={() => handleAction(r.id, 'REJECT')} className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-red-600 text-white text-xs">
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
