'use client';

import React, { useState, useEffect } from 'react';
import {
  Factory,
  Cpu,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  Play,
  RotateCcw,
  Plus,
  Clock,
  Layers,
  Wrench,
  Check,
  Loader2,
} from 'lucide-react';
import { AttendanceCorrectionPanel } from '@/components/hrms/AttendanceCorrectionPanel';

export default function SupervisorDeskPage() {
  const [activeTab, setActiveTab] = useState<'production' | 'breakdowns' | 'safety' | 'attendance'>('production');
  const [loading, setLoading] = useState(true);
  const selectTab = (tab: typeof activeTab) => {
    setActiveTab(tab);
    window.dispatchEvent(new CustomEvent('factoryos:tab-change', { detail: tab }));
    if (window.location.hash !== `#${tab}`) window.location.hash = tab;
  };

  // Production Orders state
  const [orders, setOrders] = useState<any[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);
  const [outputQty, setOutputQty] = useState('');
  const [rejectQty, setRejectQty] = useState('');
  const [supervisorNotes, setSupervisorNotes] = useState('');

  // Machinery breakdown state
  const [machines, setMachines] = useState<any[]>([]);
  const [breakdownMachineId, setBreakdownMachineId] = useState('');
  const [breakdownPriority, setBreakdownPriority] = useState('High');
  const [breakdownSymptoms, setBreakdownSymptoms] = useState('');
  const [breakdownDowntime, setBreakdownDowntime] = useState('1.5');
  const [breakdownSubmitted, setBreakdownSubmitted] = useState(false);

  // Safety incident state
  const [safetyType, setSafetyType] = useState('NearMiss');
  const [safetySeverity, setSafetySeverity] = useState('Medium');
  const [safetyLocation, setSafetyLocation] = useState('Assembly Bay 2');
  const [safetyDescription, setSafetyDescription] = useState('');
  const [safetySubmitted, setSafetySubmitted] = useState(false);

  // Shift Attendance state
  const [shiftStaff, setShiftStaff] = useState<any[]>([]);
  const [shiftCorrections, setShiftCorrections] = useState<any[]>([]);
  const [shiftAuditLogs, setShiftAuditLogs] = useState<any[]>([]);
  const [attendanceMonth, setAttendanceMonth] = useState(String(new Date().getMonth() + 1));
  const [attendanceYear, setAttendanceYear] = useState(String(new Date().getFullYear()));

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    loadSupervisorData();
  }, []);

  useEffect(() => {
    const tabByHash: Record<string, typeof activeTab> = {
      production: 'production',
      breakdowns: 'breakdowns',
      safety: 'safety',
      attendance: 'attendance',
    };
    const setTabFromHash = (hash: string) => {
      const tab = tabByHash[hash];
      if (tab) setActiveTab(tab);
    };
    const syncTab = () => setTabFromHash(window.location.hash.slice(1));
    const syncRequestedTab = (event: Event) => {
      if (event instanceof CustomEvent && typeof event.detail === 'string') setTabFromHash(event.detail);
    };
    syncTab();
    window.addEventListener('hashchange', syncTab);
    window.addEventListener('factoryos:tab-change', syncRequestedTab);
    return () => {
      window.removeEventListener('hashchange', syncTab);
      window.removeEventListener('factoryos:tab-change', syncRequestedTab);
    };
  }, []);

  async function loadSupervisorData() {
    setLoading(true);
    try {
      // 1. Production Orders
      const prodRes = await fetch('/api/v1/production');
      if (prodRes.ok) {
        const pData = await prodRes.json();
        setOrders(Array.isArray(pData?.productionOrders) ? pData.productionOrders : []);
      }

      // 2. Machines
      const mRes = await fetch('/api/v1/machines');
      if (mRes.ok) {
        const mData = await mRes.json();
        setMachines(mData || []);
        if (mData.length > 0) setBreakdownMachineId(mData[0].id);
      }

      // 3. Shift Team
      const attRes = await fetch(`/api/v1/attendance?departmentView=true&month=${attendanceMonth}&year=${attendanceYear}`);
      if (attRes.ok) {
        const aData = await attRes.json();
        setShiftStaff(aData.todayList || []);
        setShiftCorrections(aData.corrections || []);
        setShiftAuditLogs(aData.auditLogs || []);
      }
    } catch (err) {
      console.error('Supervisor data load error:', err);
    } finally {
      setLoading(false);
    }
  }

  async function loadAttendanceHistory(month: string, year: string) {
    try {
      const response = await fetch(`/api/v1/attendance?departmentView=true&month=${month}&year=${year}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load attendance history.');
      setShiftStaff(Array.isArray(data.todayList) ? data.todayList : []);
      setShiftCorrections(Array.isArray(data.corrections) ? data.corrections : []);
      setShiftAuditLogs(Array.isArray(data.auditLogs) ? data.auditLogs : []);
    } catch (error) {
      setFeedback({
        type: 'error',
        message: error instanceof Error ? error.message : 'Could not load attendance history.',
      });
    }
  }

  const handleUpdateProduction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    try {
      const res = await fetch('/api/v1/production', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'updateExecution',
          orderId: selectedOrder.id,
          actualQuantity: parseFloat(outputQty) || 0,
          rejectedQuantity: parseFloat(rejectQty) || 0,
          supervisorNotes,
        }),
      });
      if (res.ok) {
        setFeedback({ type: 'success', message: 'Production progress and verified quantities recorded.' });
        setSelectedOrder(null);
        loadSupervisorData();
      }
    } catch (err) {
      console.error('Update production error:', err);
    }
  };

  const handleReportBreakdown = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/v1/machines', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'reportBreakdown',
          machineId: breakdownMachineId,
          priority: breakdownPriority,
          symptoms: breakdownSymptoms,
          downtimeHours: parseFloat(breakdownDowntime) || 0,
        }),
      });
      if (res.ok) {
        setBreakdownSubmitted(true);
        setBreakdownSymptoms('');
        setFeedback({ type: 'success', message: 'Machine breakdown logged. Maintenance team dispatched.' });
        loadSupervisorData();
      }
    } catch (err) {
      console.error('Report breakdown error:', err);
    }
  };

  const handleReportSafety = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/v1/safety', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: safetyType,
          severity: safetySeverity,
          location: safetyLocation,
          description: safetyDescription,
        }),
      });
      if (res.ok) {
        setSafetySubmitted(true);
        setSafetyDescription('');
        setFeedback({ type: 'success', message: 'Safety incident logged in enterprise audit log.' });
      }
    } catch (err) {
      console.error('Safety report error:', err);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* 1. Supervisor Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 border border-slate-800 rounded-2xl p-6 text-white shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-white">Shopfloor Supervisor Desk</h1>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              Active Shift Control
            </span>
          </div>
          <p className="text-xs text-slate-300 mt-1">
            Real-Time Production Output Verification, Machine Breakdowns, Safety Inspections & Team Oversight
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => selectTab('breakdowns')}
            className="px-3.5 py-2 bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/30 rounded-lg text-xs font-semibold transition flex items-center gap-1.5"
          >
            <Wrench className="w-4 h-4" /> Report Breakdown
          </button>
          <button
            onClick={() => selectTab('safety')}
            className="px-3.5 py-2 bg-amber-600/20 hover:bg-amber-600 text-amber-300 hover:text-white border border-amber-500/30 rounded-lg text-xs font-semibold transition flex items-center gap-1.5"
          >
            <ShieldAlert className="w-4 h-4" /> Report Safety Issue
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-xl border text-sm font-medium flex items-center justify-between ${
            feedback.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="text-xs opacity-70">✕</button>
        </div>
      )}

      {/* 2. Tabs */}
      <div className="flex border-b border-slate-700/60 gap-2 overflow-x-auto pb-1 text-sm font-medium">
        <button
          onClick={() => selectTab('production')}
          className={`px-4 py-2.5 rounded-lg transition flex items-center gap-2 ${
            activeTab === 'production' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <Factory className="w-4 h-4" />
          <span>Active Production Orders</span>
        </button>

        <button
          onClick={() => selectTab('breakdowns')}
          className={`px-4 py-2.5 rounded-lg transition flex items-center gap-2 ${
            activeTab === 'breakdowns' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <Wrench className="w-4 h-4" />
          <span>Machine Breakdowns</span>
        </button>

        <button
          onClick={() => selectTab('safety')}
          className={`px-4 py-2.5 rounded-lg transition flex items-center gap-2 ${
            activeTab === 'safety' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <ShieldAlert className="w-4 h-4" />
          <span>Shopfloor Safety</span>
        </button>

        <button
          onClick={() => selectTab('attendance')}
          className={`px-4 py-2.5 rounded-lg transition flex items-center gap-2 ${
            activeTab === 'attendance' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>Shift Crew Register</span>
        </button>
      </div>

      {/* TAB 1: PRODUCTION ORDERS */}
      {activeTab === 'production' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-bold text-white">Live Production Work Orders</h3>
            <span className="text-xs text-slate-400">{orders.length} active orders</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {orders.map((ord: any) => (
              <div
                key={ord.id}
                className="p-5 bg-slate-900 border border-slate-800 rounded-xl space-y-3 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between text-xs font-mono mb-1">
                    <span className="text-indigo-400 font-bold">{ord.orderNumber || 'PROD-ORD'}</span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                        ord.status === 'Completed'
                          ? 'bg-emerald-500/10 text-emerald-400'
                          : ord.status === 'InProgress'
                          ? 'bg-indigo-500/10 text-indigo-400 animate-pulse'
                          : 'bg-amber-500/10 text-amber-400'
                      }`}
                    >
                      {ord.status}
                    </span>
                  </div>

                  <h4 className="font-bold text-white text-base">{ord.product?.name || 'Engineered Component'}</h4>
                  <p className="text-xs text-slate-400">Machine: {ord.machine?.name || 'CNC Center 1'}</p>

                  <div className="mt-3 p-3 bg-slate-950 rounded-lg border border-slate-800 space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Target Quantity:</span>
                      <span className="font-mono font-bold text-white">{ord.targetQuantity || ord.quantity} pcs</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Actual Produced:</span>
                      <span className="font-mono text-emerald-400">{ord.actualQuantity || 0} pcs</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Rejections / Scrap:</span>
                      <span className="font-mono text-rose-400">{ord.rejectedQuantity || 0} pcs</span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800 flex justify-end">
                  <button
                    onClick={() => {
                      setSelectedOrder(ord);
                      setOutputQty(String(ord.actualQuantity || ord.quantity || 0));
                      setRejectQty(String(ord.rejectedQuantity || 0));
                      setSupervisorNotes(ord.supervisorNotes || '');
                    }}
                    className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded text-xs font-semibold"
                  >
                    Log Production Progress
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: BREAKDOWN REPORTING */}
      {activeTab === 'breakdowns' && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-6 bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
            <h3 className="font-bold text-white text-base flex items-center gap-2">
              <Wrench className="w-5 h-5 text-rose-400" /> Log Machine Breakdown
            </h3>
            <p className="text-xs text-slate-400">
              Immediately alerts maintenance technician and marks machine as &quot;Breakdown&quot; status.
            </p>

            <form onSubmit={handleReportBreakdown} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-400 font-semibold mb-1">Target Machine</label>
                <select
                  value={breakdownMachineId}
                  onChange={(e) => setBreakdownMachineId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                >
                  {machines.map((m: any) => (
                    <option key={m.id} value={m.id}>{m.name} ({m.code}) — {m.status}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 font-semibold mb-1">Severity / Priority</label>
                  <select
                    value={breakdownPriority}
                    onChange={(e) => setBreakdownPriority(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                  >
                    <option value="Critical">Critical (Line Stoppage)</option>
                    <option value="High">High Priority</option>
                    <option value="Medium">Medium</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-400 font-semibold mb-1">Estimated Downtime (hrs)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={breakdownDowntime}
                    onChange={(e) => setBreakdownDowntime(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-400 font-semibold mb-1">Failure Symptoms & Observations</label>
                <textarea
                  rows={3}
                  required
                  placeholder="e.g. Hydraulic pressure drop, spindle abnormal vibration, coolant leakage..."
                  value={breakdownSymptoms}
                  onChange={(e) => setBreakdownSymptoms(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-rose-600 hover:bg-rose-500 text-white rounded-lg font-semibold transition shadow-md shadow-rose-600/30 flex items-center justify-center gap-2"
              >
                <Wrench className="w-4 h-4" /> Dispatch Breakdown Ticket
              </button>
            </form>
          </div>

          <div className="md:col-span-6 space-y-4">
            <h3 className="font-bold text-white text-base">Current Machine Status</h3>
            <div className="space-y-2">
              {machines.map((m: any) => (
                <div key={m.id} className="p-3 bg-slate-900 border border-slate-800 rounded-xl flex items-center justify-between text-xs">
                  <div>
                    <span className="font-bold text-white block">{m.name}</span>
                    <span className="text-[10px] text-slate-400 font-mono">{m.code} • {m.location}</span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                      m.status === 'Active' || m.status === 'Operational'
                        ? 'bg-emerald-500/10 text-emerald-400'
                        : 'bg-rose-500/10 text-rose-400 animate-pulse'
                    }`}
                  >
                    {m.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: SAFETY INCIDENTS */}
      {activeTab === 'safety' && (
        <div className="max-w-xl mx-auto bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
          <h3 className="font-bold text-white text-base flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-amber-400" /> Log Near-Miss or Shopfloor Hazard
          </h3>
          <p className="text-xs text-slate-400">
            Helps Maa Mahamaya maintain our zero-lost-time accident compliance.
          </p>

          <form onSubmit={handleReportSafety} className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-400 font-semibold mb-1">Incident Type</label>
                <select
                  value={safetyType}
                  onChange={(e) => setSafetyType(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                >
                  <option value="NearMiss">Near Miss</option>
                  <option value="Hazard">Hazardous Condition</option>
                  <option value="PropertyDamage">Property Damage</option>
                  <option value="FireSafety">Fire / Electrical Alert</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-400 font-semibold mb-1">Severity Level</label>
                <select
                  value={safetySeverity}
                  onChange={(e) => setSafetySeverity(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                >
                  <option value="Low">Low (Observation)</option>
                  <option value="Medium">Medium (Attention Required)</option>
                  <option value="High">High (Immediate Action)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-slate-400 font-semibold mb-1">Location on Shopfloor</label>
              <input
                type="text"
                required
                value={safetyLocation}
                onChange={(e) => setSafetyLocation(e.target.value)}
                placeholder="e.g. CNC Bay 1, Material Staging Area..."
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
              />
            </div>

            <div>
              <label className="block text-slate-400 font-semibold mb-1">Incident Description & Immediate Containment</label>
              <textarea
                rows={3}
                required
                value={safetyDescription}
                onChange={(e) => setSafetyDescription(e.target.value)}
                placeholder="Describe what occurred, any potential injuries avoided, and immediate actions taken..."
                className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-amber-600 hover:bg-amber-500 text-white rounded-lg font-semibold transition shadow-md shadow-amber-600/30 flex items-center justify-center gap-2"
            >
              <ShieldAlert className="w-4 h-4" /> Submit Safety Report
            </button>
          </form>
        </div>
      )}

      {/* TAB 4: SHIFT ATTENDANCE */}
      {activeTab === 'attendance' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h3 className="text-lg font-bold text-white">
              Shift Crew Attendance — {new Date(Number(attendanceYear), Number(attendanceMonth) - 1, 1).toLocaleString('en-IN', { month: 'long', year: 'numeric' })}
            </h3>
            <div className="flex gap-2">
              <label className="sr-only" htmlFor="supervisor-attendance-month">Attendance month</label>
              <select
                id="supervisor-attendance-month"
                aria-label="Attendance month"
                value={attendanceMonth}
                onChange={(event) => {
                  setAttendanceMonth(event.target.value);
                  void loadAttendanceHistory(event.target.value, attendanceYear);
                }}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-white"
              >
                {Array.from({ length: 12 }, (_, index) => (
                  <option key={index + 1} value={index + 1}>
                    {new Date(2000, index, 1).toLocaleString('en-IN', { month: 'long' })}
                  </option>
                ))}
              </select>
              <label className="sr-only" htmlFor="supervisor-attendance-year">Attendance year</label>
              <select
                id="supervisor-attendance-year"
                aria-label="Attendance year"
                value={attendanceYear}
                onChange={(event) => {
                  setAttendanceYear(event.target.value);
                  void loadAttendanceHistory(attendanceMonth, event.target.value);
                }}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-white"
              >
                {Array.from({ length: 10 }, (_, index) => {
                  const year = new Date().getFullYear() - index;
                  return <option key={year} value={year}>{year}</option>;
                })}
              </select>
            </div>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-lg">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950 text-slate-400 uppercase font-mono border-b border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Worker</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Shift</th>
                    <th className="py-3 px-4">Clock In Time</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-300">
                  {shiftStaff.map((st: any) => (
                    <tr key={st.id} className="hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-semibold text-white">{st.employee?.fullName}</td>
                      <td className="py-3 px-4">{new Date(st.date).toLocaleDateString('en-IN')}</td>
                      <td className="py-3 px-4 text-slate-400">{st.shift?.name || 'Morning Shift A'}</td>
                      <td className="py-3 px-4 font-mono text-emerald-400">
                        {st.clockIn ? new Date(st.clockIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                            st.status === 'Flagged' ? 'bg-amber-500/15 text-amber-300' : 'bg-emerald-500/10 text-emerald-400'
                          }`}
                        >
                          {st.status} {st.verificationStatus ? `(${st.verificationStatus})` : ''}
                        </span>
                        {st.verificationReason && (
                          <div className="text-[10px] text-slate-400 mt-0.5">{st.verificationReason}</div>
                        )}
                      </td>
                    </tr>
                  ))}
                  {shiftStaff.length === 0 && (
                    <tr>
                      <td colSpan={5} className="text-center py-8 text-slate-500">
                        No attendance records for this period.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <AttendanceCorrectionPanel
            corrections={shiftCorrections}
            auditLogs={shiftAuditLogs}
            canApproveCorrections={false}
            onRefresh={() => loadAttendanceHistory(attendanceMonth, attendanceYear)}
          />
        </div>
      )}

      {/* MODAL: UPDATE PRODUCTION PROGRESS */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-center pb-2 border-b border-slate-800">
              <h3 className="text-lg font-bold text-white">Log Production Output</h3>
              <button onClick={() => setSelectedOrder(null)} className="text-slate-400 hover:text-white">✕</button>
            </div>
            <p className="text-xs text-slate-400">
              Order: <strong className="text-white">{selectedOrder.orderNumber}</strong> ({selectedOrder.product?.name})
            </p>

            <form onSubmit={handleUpdateProduction} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-400 font-semibold mb-1">Actual Finished Output (pcs)</label>
                <input
                  type="number"
                  required
                  value={outputQty}
                  onChange={(e) => setOutputQty(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-400 font-semibold mb-1">Scrap / Rejection Quantity (pcs)</label>
                <input
                  type="number"
                  required
                  value={rejectQty}
                  onChange={(e) => setRejectQty(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-400 font-semibold mb-1">Supervisor Notes / Verification</label>
                <textarea
                  rows={3}
                  value={supervisorNotes}
                  onChange={(e) => setSupervisorNotes(e.target.value)}
                  placeholder="Dimensional verification completed, surface roughness Ra 0.4 achieved..."
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setSelectedOrder(null)} className="px-4 py-2 bg-slate-800 text-slate-300 rounded">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-indigo-600 text-white font-semibold rounded">Verify & Record Output</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
