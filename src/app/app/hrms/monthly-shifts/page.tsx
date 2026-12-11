'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { CalendarClock, CheckCircle2, Plus, XCircle } from 'lucide-react';

interface ShiftConfig {
  id: string;
  configName: string;
  month: number;
  year: number;
  departmentName: string;
  plantLocation: string;
  shiftName: string;
  shiftStartTime: string;
  shiftEndTime: string;
  weeklyOff: string;
  status: string;
  createdByName: string;
  approvedByName: string | null;
}

export default function MonthlyShiftsPage() {
  const [configs, setConfigs] = useState<ShiftConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    configName: '',
    month: new Date().getMonth() + 1,
    year: new Date().getFullYear(),
    departmentName: 'Production',
    plantLocation: 'Vizianagaram Plant',
    shiftName: 'Morning Shift',
    shiftStartTime: '06:00',
    shiftEndTime: '14:30',
    breakDurationMinutes: 30,
    weeklyOff: 'Sunday',
    effectiveStartDate: new Date().toISOString().slice(0, 10),
    effectiveEndDate: new Date().toISOString().slice(0, 10),
  });

  const loadConfigs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/v1/hrms/monthly-shifts');
      const data = await res.json();
      if (res.ok) setConfigs(data.configs || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConfigs();
  }, [loadConfigs]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await fetch('/api/v1/hrms/monthly-shifts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Failed to create shift configuration');
      return;
    }
    setForm({ ...form, configName: '' });
    loadConfigs();
  };

  const handleAction = async (id: string, action: 'APPROVE' | 'REJECT') => {
    const res = await fetch('/api/v1/hrms/monthly-shifts', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, action }),
    });
    if (res.ok) loadConfigs();
  };

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <CalendarClock className="h-6 w-6 text-primary" /> Monthly Shift Configuration
        </h1>
        <p className="text-sm text-muted-foreground">
          Configure, submit, and approve monthly shift timings without altering historical attendance records.
        </p>
      </div>

      {error && <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm">{error}</div>}

      <form onSubmit={handleSubmit} className="rounded-xl border border-border bg-card p-5 space-y-4">
        <h2 className="font-bold text-sm uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          <Plus className="h-4 w-4" /> New Monthly Shift Schedule
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input required placeholder="Configuration Name" value={form.configName} onChange={(e) => setForm({ ...form, configName: e.target.value })} className="px-3 py-2 rounded-lg border border-border bg-zinc-900 text-zinc-100 text-sm" />
          <input required type="number" min={1} max={12} placeholder="Month" value={form.month} onChange={(e) => setForm({ ...form, month: Number(e.target.value) })} className="px-3 py-2 rounded-lg border border-border bg-zinc-900 text-zinc-100 text-sm" />
          <input required type="number" min={2025} max={2035} placeholder="Year" value={form.year} onChange={(e) => setForm({ ...form, year: Number(e.target.value) })} className="px-3 py-2 rounded-lg border border-border bg-zinc-900 text-zinc-100 text-sm" />
          <input required placeholder="Department" value={form.departmentName} onChange={(e) => setForm({ ...form, departmentName: e.target.value })} className="px-3 py-2 rounded-lg border border-border bg-zinc-900 text-zinc-100 text-sm" />
          <select value={form.shiftName} onChange={(e) => setForm({ ...form, shiftName: e.target.value })} className="px-3 py-2 rounded-lg border border-border bg-zinc-900 text-zinc-100 text-sm">
            <option value="Morning Shift">Morning Shift</option>
            <option value="Afternoon Shift">Afternoon Shift</option>
            <option value="Night Shift">Night Shift</option>
            <option value="General Shift">General Shift</option>
            <option value="Custom">Custom Shift</option>
          </select>
          <input required type="time" value={form.shiftStartTime} onChange={(e) => setForm({ ...form, shiftStartTime: e.target.value })} className="px-3 py-2 rounded-lg border border-border bg-zinc-900 text-zinc-100 text-sm" />
          <input required type="time" value={form.shiftEndTime} onChange={(e) => setForm({ ...form, shiftEndTime: e.target.value })} className="px-3 py-2 rounded-lg border border-border bg-zinc-900 text-zinc-100 text-sm" />
          <input required type="date" value={form.effectiveStartDate} onChange={(e) => setForm({ ...form, effectiveStartDate: e.target.value })} className="px-3 py-2 rounded-lg border border-border bg-zinc-900 text-zinc-100 text-sm" />
        </div>
        <button type="submit" className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-semibold">
          Submit Shift Schedule
        </button>
      </form>

      <div className="rounded-xl border border-border bg-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs uppercase text-muted-foreground border-b border-border">
            <tr>
              <th className="text-left px-4 py-3">Config Name</th>
              <th className="text-left px-4 py-3">Period</th>
              <th className="text-left px-4 py-3">Department</th>
              <th className="text-left px-4 py-3">Shift &amp; Timing</th>
              <th className="text-left px-4 py-3">Status</th>
              <th className="text-right px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {loading ? (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-muted-foreground">Loading...</td></tr>
            ) : configs.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-muted-foreground">No monthly shift configurations found.</td></tr>
            ) : (
              configs.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-3 font-semibold">{c.configName}</td>
                  <td className="px-4 py-3 text-xs">{c.month}/{c.year}</td>
                  <td className="px-4 py-3 text-xs">{c.departmentName}</td>
                  <td className="px-4 py-3 text-xs">{c.shiftName} ({c.shiftStartTime} – {c.shiftEndTime})</td>
                  <td className="px-4 py-3 text-xs font-semibold">{c.status}</td>
                  <td className="px-4 py-3 text-right space-x-2">
                    {c.status === 'SUBMITTED' && (
                      <>
                        <button onClick={() => handleAction(c.id, 'APPROVE')} className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white text-xs">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                        </button>
                        <button onClick={() => handleAction(c.id, 'REJECT')} className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-red-600 text-white text-xs">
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
