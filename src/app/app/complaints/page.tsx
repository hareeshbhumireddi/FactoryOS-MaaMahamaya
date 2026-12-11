'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  Filter,
  MapPin,
  Plus,
  Search,
  Users,
  X,
} from 'lucide-react';
import {
  COMPLAINT_STATUSES,
  RECORDED_THROUGH_OPTIONS,
  STAFF_COMPLAINT_CATEGORIES,
  VILLAGE_COMPLAINT_CATEGORIES,
} from '@/lib/complaint-constants';
import { normalizeRole } from '@/lib/permissions';

interface ComplaintRecord {
  id: string;
  complaintNumber: string;
  complaintType: 'STAFF' | 'VILLAGE';
  categoryName: string;
  subject: string;
  description: string;
  recordedDate: string;
  recordedTime: string | null;
  recordedThrough: string;
  recordedByName: string | null;
  employeeCode: string | null;
  employeeName: string | null;
  departmentName: string | null;
  villageName: string | null;
  complainantName: string | null;
  assignedDepartmentName: string | null;
  assignedOfficerName: string | null;
  priority: string;
  status: string;
  targetResolutionDate: string | null;
  isConfidential: boolean;
}

interface Stats {
  total: number;
  staff: number;
  village: number;
  registered: number;
  open: number;
  assigned: number;
  underInvestigation: number;
  resolved: number;
  closed: number;
  overdue: number;
}

export default function ComplaintsDashboardPage() {
  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'STAFF' | 'VILLAGE'>('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 10;
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<string>('Employee');

  useEffect(() => {
    fetch('/api/v1/auth')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.user?.role) setUserRole(d.user.role);
      })
      .catch(() => {});
  }, []);

  const isEmployee = normalizeRole(userRole) === 'Employee';

  const [form, setForm] = useState({
    complaintType: 'STAFF' as 'STAFF' | 'VILLAGE',
    categoryName: STAFF_COMPLAINT_CATEGORIES[0] as string,
    subject: '',
    description: '',
    recordedDate: new Date().toISOString().slice(0, 10),
    recordedThrough: 'Employee Portal',
    sourceReferenceNumber: '',
    priority: 'MEDIUM',
    isConfidential: false,
    villageName: '',
    mandal: '',
    district: '',
    complainantName: '',
    complainantContact: '',
    complainantEmail: '',
  });

  const fetchComplaints = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (typeFilter !== 'ALL') params.set('complaintType', typeFilter);
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (search.trim()) params.set('search', search.trim());
      const res = await fetch(`/api/v1/complaints?${params.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setComplaints(data.complaints || []);
        setStats(data.stats || null);
        setPage(1);
      }
    } finally {
      setLoading(false);
    }
  }, [typeFilter, statusFilter, search]);

  useEffect(() => {
    fetchComplaints();
  }, [fetchComplaints]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/complaints', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to register complaint');
        return;
      }
      setShowCreateModal(false);
      setForm({
        complaintType: 'STAFF',
        categoryName: STAFF_COMPLAINT_CATEGORIES[0],
        subject: '',
        description: '',
        recordedDate: new Date().toISOString().slice(0, 10),
        recordedThrough: 'Employee Portal',
        sourceReferenceNumber: '',
        priority: 'MEDIUM',
        isConfidential: false,
        villageName: '',
        mandal: '',
        district: '',
        complainantName: '',
        complainantContact: '',
        complainantEmail: '',
      });
      fetchComplaints();
    } finally {
      setSaving(false);
    }
  };

  const handleExportCSV = () => {
    const headers = [
      'Complaint ID',
      'Type',
      'Category',
      'Subject',
      'Recorded Date',
      'Recorded Through',
      'Recorded By',
      'Department/Village',
      'Assigned Officer',
      'Priority',
      'Status',
    ];
    const rows = complaints.map((c) => [
      c.complaintNumber,
      c.complaintType,
      c.categoryName,
      `"${(c.subject || '').replace(/"/g, '""')}"`,
      new Date(c.recordedDate).toLocaleDateString(),
      c.recordedThrough,
      c.recordedByName || '',
      c.complaintType === 'STAFF' ? c.departmentName || '' : c.villageName || '',
      c.assignedOfficerName || 'Unassigned',
      c.priority,
      c.status,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `complaints-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const categories =
    form.complaintType === 'STAFF' ? STAFF_COMPLAINT_CATEGORIES : VILLAGE_COMPLAINT_CATEGORIES;

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {isEmployee ? 'My Complaints' : 'Complaints & Grievance Management'}
          </h1>
          <p className="text-sm text-muted-foreground">
            {isEmployee
              ? 'Submit and track your personal workplace complaints.'
              : 'Centralized Staff & Village/Community complaint register, SLA tracking, and investigation workflow.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleExportCSV}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-border bg-card text-sm font-semibold hover:bg-muted"
          >
            <Download className="h-4 w-4" /> Export CSV
          </button>
          <button
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90"
          >
            <Plus className="h-4 w-4" /> Register Complaint
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">Total</div>
          <div className="text-2xl font-bold mt-1">{stats?.total ?? complaints.length}</div>
        </div>
        {!isEmployee && (
          <>
            <div className="rounded-xl border border-border bg-card p-4">
              <div className="text-xs text-blue-400 flex items-center gap-1"><Users className="h-3.5 w-3.5" /> Staff</div>
              <div className="text-2xl font-bold mt-1">{stats?.staff ?? 0}</div>
            </div>
            <div className="rounded-xl border border-border bg-card p-4">
              <div className="text-xs text-emerald-400 flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> Village</div>
              <div className="text-2xl font-bold mt-1">{stats?.village ?? 0}</div>
            </div>
          </>
        )}
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-amber-400 flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> Open</div>
          <div className="text-2xl font-bold mt-1">{stats?.open ?? 0}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-red-400 flex items-center gap-1"><AlertTriangle className="h-3.5 w-3.5" /> Overdue</div>
          <div className="text-2xl font-bold mt-1">{stats?.overdue ?? 0}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-emerald-400 flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" /> Resolved</div>
          <div className="text-2xl font-bold mt-1">{(stats?.resolved ?? 0) + (stats?.closed ?? 0)}</div>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {!isEmployee ? (
          <div className="flex flex-wrap gap-2">
            {(['ALL', 'STAFF', 'VILLAGE'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTypeFilter(t)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                  typeFilter === t
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-card text-muted-foreground border-border hover:text-foreground'
                }`}
              >
                {t === 'ALL' ? 'All Complaints' : t === 'STAFF' ? 'Staff Complaints' : 'Village & Community'}
              </button>
            ))}
          </div>
        ) : <div />}

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ID, subject, village, employee..."
              className="pl-9 pr-3 py-2 rounded-lg border border-border bg-card text-sm w-64"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-border bg-card text-sm"
            >
              <option value="ALL">All Statuses</option>
              {COMPLAINT_STATUSES.map((s) => (
                <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground border-b border-border">
              <tr>
                <th className="text-left px-4 py-3">Complaint ID</th>
                <th className="text-left px-4 py-3">Type</th>
                <th className="text-left px-4 py-3">Subject &amp; Category</th>
                <th className="text-left px-4 py-3">Recorded Date</th>
                <th className="text-left px-4 py-3">Recorded Through</th>
                <th className="text-left px-4 py-3">Dept / Village</th>
                <th className="text-left px-4 py-3">Priority</th>
                <th className="text-left px-4 py-3">Status</th>
                <th className="text-right px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr><td colSpan={9} className="px-4 py-8 text-center text-muted-foreground">Loading complaints...</td></tr>
              ) : complaints.length === 0 ? (
                <tr><td colSpan={9} className="px-4 py-8 text-center text-muted-foreground">No complaints found.</td></tr>
              ) : (
                complaints.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((c) => {
                  const isOverdue =
                    c.targetResolutionDate &&
                    new Date(c.targetResolutionDate) < new Date() &&
                    !['RESOLVED', 'CLOSED', 'REJECTED'].includes(c.status);
                  return (
                    <tr key={c.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3 font-mono text-xs font-semibold">
                        <Link href={`/app/complaints/${c.id}`} className="text-primary hover:underline">
                          {c.complaintNumber}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold">{c.complaintType}</td>
                      <td className="px-4 py-3 max-w-xs">
                        <div className="font-semibold truncate">{c.subject}</div>
                        <div className="text-xs text-muted-foreground truncate">{c.categoryName}</div>
                      </td>
                      <td className="px-4 py-3 text-xs whitespace-nowrap">
                        {new Date(c.recordedDate).toLocaleDateString()}
                        {isOverdue && <span className="ml-1.5 text-red-400 font-bold">OVERDUE</span>}
                      </td>
                      <td className="px-4 py-3 text-xs">{c.recordedThrough}</td>
                      <td className="px-4 py-3 text-xs">
                        {c.complaintType === 'STAFF' ? c.departmentName || '—' : c.villageName || '—'}
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold">{c.priority}</td>
                      <td className="px-4 py-3 text-xs">{c.status.replace(/_/g, ' ')}</td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/app/complaints/${c.id}`}
                          className="px-2.5 py-1 rounded-md border border-border text-xs font-medium hover:bg-muted"
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {complaints.length > 0 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border text-xs text-muted-foreground">
            <span>
              Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, complaints.length)} of {complaints.length}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1 rounded border border-border disabled:opacity-40 hover:bg-muted"
              >
                Previous
              </button>
              <span>
                Page {page} of {Math.max(1, Math.ceil(complaints.length / PAGE_SIZE))}
              </span>
              <button
                type="button"
                disabled={page >= Math.ceil(complaints.length / PAGE_SIZE)}
                onClick={() => setPage((p) => p + 1)}
                className="px-2.5 py-1 rounded border border-border disabled:opacity-40 hover:bg-muted"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-2xl max-w-2xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Register a Complaint</h2>
              <button onClick={() => setShowCreateModal(false)} className="p-1 rounded-lg hover:bg-muted">
                <X className="h-4 w-4" />
              </button>
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm">{error}</div>
            )}

            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-3">
                {!isEmployee && (
                  <div>
                    <label className="block text-xs font-semibold mb-1">Complaint Type *</label>
                    <select
                      value={form.complaintType}
                      onChange={(e) => {
                        const nextType = e.target.value as 'STAFF' | 'VILLAGE';
                        setForm({
                          ...form,
                          complaintType: nextType,
                          categoryName: nextType === 'STAFF' ? STAFF_COMPLAINT_CATEGORIES[0] : VILLAGE_COMPLAINT_CATEGORIES[0],
                        });
                      }}
                      className="w-full px-3 py-2 rounded-lg border border-border bg-zinc-900 text-zinc-100 text-sm [&>option]:bg-zinc-900 [&>option]:text-zinc-100"
                    >
                      <option value="STAFF">Staff Complaint</option>
                      <option value="VILLAGE">Village &amp; Community Complaint</option>
                    </select>
                  </div>
                )}
                <div>
                  <label className="block text-xs font-semibold mb-1">Category *</label>
                  <select
                    value={form.categoryName}
                    onChange={(e) => setForm({ ...form, categoryName: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-border bg-zinc-900 text-zinc-100 text-sm [&>option]:bg-zinc-900 [&>option]:text-zinc-100"
                  >
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Recorded Date *</label>
                  <input
                    type="date"
                    required
                    value={form.recordedDate}
                    onChange={(e) => setForm({ ...form, recordedDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-border bg-zinc-900 text-zinc-100 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Recorded Through *</label>
                  <select
                    value={form.recordedThrough}
                    onChange={(e) => setForm({ ...form, recordedThrough: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-border bg-zinc-900 text-zinc-100 text-sm [&>option]:bg-zinc-900 [&>option]:text-zinc-100"
                  >
                    {RECORDED_THROUGH_OPTIONS.map((ch) => (
                      <option key={ch} value={ch}>{ch}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Priority</label>
                  <select
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-border bg-zinc-900 text-zinc-100 text-sm [&>option]:bg-zinc-900 [&>option]:text-zinc-100"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="CRITICAL">Critical</option>
                  </select>
                </div>
              </div>

              {form.complaintType === 'VILLAGE' && (
                <div className="grid sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Village Name *</label>
                    <input
                      type="text"
                      required
                      value={form.villageName}
                      onChange={(e) => setForm({ ...form, villageName: e.target.value })}
                      placeholder="e.g., R.G. Peta"
                      className="w-full px-3 py-2 rounded-lg border border-border bg-zinc-900 text-zinc-100 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Mandal</label>
                    <input
                      type="text"
                      value={form.mandal}
                      onChange={(e) => setForm({ ...form, mandal: e.target.value })}
                      placeholder="e.g., L. Kota"
                      className="w-full px-3 py-2 rounded-lg border border-border bg-zinc-900 text-zinc-100 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">District</label>
                    <input
                      type="text"
                      value={form.district}
                      onChange={(e) => setForm({ ...form, district: e.target.value })}
                      placeholder="e.g., Vizianagaram"
                      className="w-full px-3 py-2 rounded-lg border border-border bg-zinc-900 text-zinc-100 text-sm"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold mb-1">Subject *</label>
                <input
                  type="text"
                  required
                  value={form.subject}
                  onChange={(e) => setForm({ ...form, subject: e.target.value })}
                  placeholder="Brief summary of the complaint"
                  className="w-full px-3 py-2 rounded-lg border border-border bg-zinc-900 text-zinc-100 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Detailed Description *</label>
                <textarea
                  required
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Provide complete details..."
                  className="w-full px-3 py-2 rounded-lg border border-border bg-zinc-900 text-zinc-100 text-sm"
                />
              </div>

              {form.complaintType === 'STAFF' && (
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={form.isConfidential}
                    onChange={(e) => setForm({ ...form, isConfidential: e.target.checked })}
                  />
                  Mark as Confidential Complaint
                </label>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowCreateModal(false)} className="px-4 py-2 rounded-lg border border-border text-sm">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-semibold disabled:opacity-50">
                  {saving ? 'Submitting...' : 'Submit Complaint'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
