'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Briefcase,
  Users,
  CheckCircle2,
  Clock,
  Layers,
  CheckSquare,
  Plus,
  AlertCircle,
  FileText,
  DollarSign,
  ChevronRight,
  TrendingUp,
  XCircle,
  ExternalLink,
} from 'lucide-react';
import { AttendanceCorrectionPanel } from '@/components/hrms/AttendanceCorrectionPanel';

export default function ManagerDeskPage() {
  const [activeTab, setActiveTab] = useState<'approvals' | 'tasks' | 'team' | 'production' | 'attendance'>('approvals');
  const [loading, setLoading] = useState(true);
  const [attendanceMonth, setAttendanceMonth] = useState(String(new Date().getMonth() + 1));
  const [attendanceYear, setAttendanceYear] = useState(String(new Date().getFullYear()));
  const [attendanceHistory, setAttendanceHistory] = useState<any[]>([]);
  const [deptCorrections, setDeptCorrections] = useState<any[]>([]);
  const [deptAuditLogs, setDeptAuditLogs] = useState<any[]>([]);
  const [currentEmployeeId, setCurrentEmployeeId] = useState<string | undefined>(undefined);
  const selectTab = (tab: typeof activeTab) => {
    setActiveTab(tab);
    window.dispatchEvent(new CustomEvent('factoryos:tab-change', { detail: tab }));
    if (window.location.hash !== `#${tab}`) window.location.hash = tab;
  };

  // Approvals
  const [approvals, setApprovals] = useState<any[]>([]);

  // Tasks
  const [tasks, setTasks] = useState<any[]>([]);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [newTask, setNewTask] = useState({ title: '', description: '', priority: 'Medium', dueDate: '' });

  // Team
  const [teamMembers, setTeamMembers] = useState<any[]>([]);

  // Production
  const [productionOrders, setProductionOrders] = useState<any[]>([]);

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    loadManagerData();
  }, []);

  useEffect(() => {
    const tabByHash: Record<string, typeof activeTab> = {
      approvals: 'approvals',
      tasks: 'tasks',
      team: 'team',
      production: 'production',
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

  async function loadManagerData() {
    setLoading(true);
    try {
      // 0. Current session employeeId for self-approval guard UI
      const authRes = await fetch('/api/v1/auth');
      if (authRes.ok) {
        const authData = await authRes.json();
        setCurrentEmployeeId(authData.user?.employeeId);
      }

      // 1. Approvals
      const appRes = await fetch('/api/v1/approvals');
      if (appRes.ok) {
        const aData = await appRes.json();
        setApprovals(aData.approvals || []);
      }

      // 2. Tasks
      const tRes = await fetch('/api/v1/tasks');
      if (tRes.ok) {
        const tData = await tRes.json();
        setTasks(tData.tasks || []);
      }

      // 3. Team
      const empRes = await fetch('/api/v1/employees');
      if (empRes.ok) {
        setTeamMembers(await empRes.json());
      }

      // 4. Production
      const prodRes = await fetch('/api/v1/production');
      if (prodRes.ok) {
        const productionData = await prodRes.json();
        setProductionOrders(Array.isArray(productionData?.productionOrders) ? productionData.productionOrders : []);
      }

      await loadAttendanceHistory(attendanceMonth, attendanceYear);
    } catch (err) {
      console.error('Manager load error:', err);
    } finally {
      setLoading(false);
    }
  }

  async function loadAttendanceHistory(month: string, year: string) {
    try {
      const response = await fetch(`/api/v1/attendance?departmentView=true&month=${month}&year=${year}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load attendance history.');
      setAttendanceHistory(Array.isArray(data.todayList) ? data.todayList : []);
      setDeptCorrections(Array.isArray(data.corrections) ? data.corrections : []);
      setDeptAuditLogs(Array.isArray(data.auditLogs) ? data.auditLogs : []);
    } catch (error) {
      setFeedback({
        type: 'error',
        message: error instanceof Error ? error.message : 'Could not load attendance history.',
      });
    }
  }

  const handleApprovalDecision = async (approvalId: string, decision: 'Approved' | 'Rejected') => {
    try {
      const res = await fetch('/api/v1/approvals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ approvalId, decision, decisionNotes: 'Reviewed by Department Manager' }),
      });
      if (res.ok) {
        setFeedback({ type: 'success', message: `Request successfully ${decision}.` });
        loadManagerData();
      }
    } catch (err) {
      console.error('Approval error:', err);
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/v1/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'create', ...newTask }),
      });
      if (res.ok) {
        setTaskModalOpen(false);
        setNewTask({ title: '', description: '', priority: 'Medium', dueDate: '' });
        setFeedback({ type: 'success', message: 'Task assigned to team board.' });
        loadManagerData();
      }
    } catch (err) {
      console.error('Create task error:', err);
    }
  };

  const handleTaskStatus = async (taskId: string, status: string) => {
    try {
      const res = await fetch('/api/v1/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'updateStatus', taskId, status }),
      });
      if (res.ok) {
        loadManagerData();
      }
    } catch (err) {
      console.error('Update task error:', err);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* 1. Manager Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-amber-950/80 to-slate-900 border border-slate-800 rounded-2xl p-6 text-white shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-white">Department Manager Desk</h1>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold uppercase bg-amber-500/20 text-amber-300 border border-amber-500/30">
              Operations & Approvals
            </span>
          </div>
          <p className="text-xs text-slate-300 mt-1">
            Department Performance, Shift Allocations, Operational Approvals & Task Coordination
          </p>
        </div>

        <button
          onClick={() => setTaskModalOpen(true)}
          className="px-4 py-2.5 bg-amber-600 hover:bg-amber-500 text-white rounded-lg text-xs font-semibold uppercase tracking-wider transition flex items-center gap-2 shadow-lg shadow-amber-600/30"
        >
          <Plus className="w-4 h-4" />
          <span>Assign Department Task</span>
        </button>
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

      {/* 2. KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl">
          <span className="text-xs text-slate-400 block font-medium">Pending Approvals</span>
          <span className="text-2xl font-bold text-amber-400 font-mono mt-1 block">
            {approvals.filter((a) => a.status === 'Pending').length}
          </span>
          <span className="text-[10px] text-slate-500 mt-0.5 block">Leaves & Purchases</span>
        </div>

        <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl">
          <span className="text-xs text-slate-400 block font-medium">Department Tasks</span>
          <span className="text-2xl font-bold text-white font-mono mt-1 block">
            {tasks.filter((t) => t.status !== 'Completed').length}
          </span>
          <span className="text-[10px] text-indigo-400 mt-0.5 block">In progress</span>
        </div>

        <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl">
          <span className="text-xs text-slate-400 block font-medium">Assigned Team</span>
          <span className="text-2xl font-bold text-emerald-400 font-mono mt-1 block">
            {teamMembers.length}
          </span>
          <span className="text-[10px] text-slate-500 mt-0.5 block">Department staff</span>
        </div>

        <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl">
          <span className="text-xs text-slate-400 block font-medium">Active Production</span>
          <span className="text-2xl font-bold text-cyan-400 font-mono mt-1 block">
            {productionOrders.filter((p) => p.status === 'InProgress').length}
          </span>
          <span className="text-[10px] text-slate-500 mt-0.5 block">Running orders</span>
        </div>
      </div>

      {/* 3. Tabs */}
      <div className="flex border-b border-slate-700/60 gap-2 overflow-x-auto pb-1 text-sm font-medium">
        <button
          onClick={() => selectTab('approvals')}
          className={`px-4 py-2.5 rounded-lg transition flex items-center gap-2 ${
            activeTab === 'approvals' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>Approvals Queue</span>
          {approvals.filter((a) => a.status === 'Pending').length > 0 && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-amber-500 text-black font-bold">
              {approvals.filter((a) => a.status === 'Pending').length}
            </span>
          )}
        </button>

        <button
          onClick={() => selectTab('tasks')}
          className={`px-4 py-2.5 rounded-lg transition flex items-center gap-2 ${
            activeTab === 'tasks' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <CheckSquare className="w-4 h-4" />
          <span>Task Board</span>
        </button>

        <button
          onClick={() => selectTab('team')}
          className={`px-4 py-2.5 rounded-lg transition flex items-center gap-2 ${
            activeTab === 'team' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Assigned Team</span>
        </button>

        <button
          onClick={() => selectTab('production')}
          className={`px-4 py-2.5 rounded-lg transition flex items-center gap-2 ${
            activeTab === 'production' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Production Oversight</span>
        </button>

        <button
          onClick={() => selectTab('attendance')}
          className={`px-4 py-2.5 rounded-lg transition flex items-center gap-2 ${
            activeTab === 'attendance' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>Attendance History</span>
        </button>
      </div>

      {/* TAB 1: APPROVALS QUEUE */}
      {activeTab === 'approvals' && (
        <div className="space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-lg">
            <div className="p-4 border-b border-slate-800">
              <h3 className="font-bold text-white text-sm">Actionable Department Requests</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950 text-slate-400 uppercase font-mono border-b border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Request Type</th>
                    <th className="py-3 px-4">Subject / Title</th>
                    <th className="py-3 px-4">Requested By</th>
                    <th className="py-3 px-4">Submitted At</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Decision</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-300">
                  {approvals.map((app) => (
                    <tr key={app.id} className="hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-mono font-semibold text-indigo-400">{app.type}</td>
                      <td className="py-3 px-4 font-semibold text-white">
                        <div>{app.title}</div>
                        <div className="text-[11px] text-slate-400 font-normal">{app.description}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-300">
                        {app.requester?.name} ({app.requester?.role})
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-400">
                        {new Date(app.createdAt).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                            app.status === 'Approved'
                              ? 'bg-emerald-500/10 text-emerald-400'
                              : app.status === 'Rejected'
                              ? 'bg-rose-500/10 text-rose-400'
                              : 'bg-amber-500/10 text-amber-400'
                          }`}
                        >
                          {app.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {app.status === 'Pending' ? (
                          <div className="flex justify-end gap-2">
                            <button
                              onClick={() => handleApprovalDecision(app.id, 'Approved')}
                              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-[11px] font-semibold"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => handleApprovalDecision(app.id, 'Rejected')}
                              className="px-2.5 py-1 bg-rose-600 hover:bg-rose-500 text-white rounded text-[11px] font-semibold"
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="text-slate-500 text-[11px] italic">Resolved</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {approvals.length === 0 && (
                    <tr>
                      <td colSpan={6} className="text-center py-8 text-slate-500">
                        No pending approvals.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: TASKS KANBAN */}
      {activeTab === 'tasks' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {['Todo', 'InProgress', 'Completed'].map((col) => {
            const colTasks = tasks.filter((t) => t.status === col);
            return (
              <div key={col} className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col">
                <div className="flex justify-between items-center mb-3 pb-2 border-b border-slate-800">
                  <span className="text-xs font-bold text-white uppercase font-mono">{col}</span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-indigo-400">
                    {colTasks.length}
                  </span>
                </div>

                <div className="space-y-3 flex-1">
                  {colTasks.map((t) => (
                    <div key={t.id} className="p-3 bg-slate-950 border border-slate-800 rounded-lg text-xs space-y-2">
                      <div className="flex justify-between items-start">
                        <span className="font-bold text-white">{t.title}</span>
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold bg-indigo-500/20 text-indigo-300">
                          {t.priority}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400">{t.description}</p>
                      <div className="pt-2 border-t border-slate-900 flex justify-between items-center text-[10px]">
                        <span className="text-slate-500">{t.assignee?.name || 'Unassigned'}</span>
                        {col !== 'Completed' && (
                          <button
                            onClick={() => handleTaskStatus(t.id, col === 'Todo' ? 'InProgress' : 'Completed')}
                            className="text-indigo-400 hover:underline"
                          >
                            Advance →
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                  {colTasks.length === 0 && <div className="text-center py-6 text-slate-600 text-xs">No tasks in {col}</div>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 3: TEAM MEMBERS */}
      {activeTab === 'team' && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-lg">
          <div className="p-4 border-b border-slate-800">
            <h4 className="font-bold text-white text-sm">Assigned Department Personnel</h4>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950 text-slate-400 uppercase font-mono border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Designation</th>
                  <th className="py-3 px-4">Joined & Service</th>
                  <th className="py-3 px-4">Shift</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Profile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-300">
                {teamMembers.map((tm) => (
                  <tr key={tm.id} className="hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-semibold text-white">{tm.fullName}</td>
                    <td className="py-3 px-4 font-mono text-indigo-400">{tm.employeeCode}</td>
                    <td className="py-3 px-4 text-slate-300">{tm.designation?.title || tm.role || 'Staff'}</td>
                    <td className="py-3 px-4">
                      <div>{tm.joiningDateFormatted || '—'}</div>
                      {tm.serviceDuration && (
                        <div className="text-[10px] font-semibold text-emerald-400" title={tm.serviceDuration.label}>
                          {tm.serviceDuration.shortLabel}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-400">{tm.shift?.name || 'General Shift'}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/10 text-emerald-400">
                        {tm.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Link
                        href={`/app/employees/${tm.id}`}
                        className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-1 text-[10px] font-semibold text-indigo-300 hover:bg-slate-800"
                      >
                        <ExternalLink className="h-3 w-3" /> Profile
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: PRODUCTION */}
      {activeTab === 'production' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {productionOrders.map((ord) => (
            <div key={ord.id} className="p-5 bg-slate-900 border border-slate-800 rounded-xl space-y-3">
              <div className="flex justify-between items-center text-xs font-mono">
                <span className="text-indigo-400 font-bold">{ord.orderNumber}</span>
                <span className="text-emerald-400 font-semibold">{ord.status}</span>
              </div>
              <h4 className="font-bold text-white text-base">{ord.product?.name}</h4>
              <div className="p-3 bg-slate-950 rounded-lg text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-400">Target:</span>
                  <span className="font-mono text-white">{ord.targetQuantity || ord.quantity} pcs</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Actual Produced:</span>
                  <span className="font-mono text-emerald-400">{ord.actualQuantity || 0} pcs</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'attendance' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h3 className="text-lg font-bold text-white">
              Department Attendance — {new Date(Number(attendanceYear), Number(attendanceMonth) - 1, 1).toLocaleString('en-IN', { month: 'long', year: 'numeric' })}
            </h3>
            <div className="flex gap-2">
              <label className="sr-only" htmlFor="manager-attendance-month">Attendance month</label>
              <select
                id="manager-attendance-month"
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
              <label className="sr-only" htmlFor="manager-attendance-year">Attendance year</label>
              <select
                id="manager-attendance-year"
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
          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 bg-slate-950 text-slate-400">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Shift</th>
                  <th className="px-4 py-3">Clock In</th>
                  <th className="px-4 py-3">Clock Out</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Hours</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-300">
                {attendanceHistory.map((record: any) => (
                  <tr key={record.id}>
                    <td className="px-4 py-3">{new Date(record.date).toLocaleDateString('en-IN')}</td>
                    <td className="px-4 py-3 font-semibold text-white">{record.employee?.fullName}</td>
                    <td className="px-4 py-3">{record.shift?.name || '—'}</td>
                    <td className="px-4 py-3">{record.clockIn ? new Date(record.clockIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}</td>
                    <td className="px-4 py-3">{record.clockOut ? new Date(record.clockOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                          record.status === 'Flagged' ? 'bg-amber-500/15 text-amber-300' : 'bg-emerald-500/10 text-emerald-400'
                        }`}
                      >
                        {record.status} {record.verificationStatus ? `(${record.verificationStatus})` : ''}
                      </span>
                      {record.verificationReason && (
                        <div className="text-[10px] text-slate-400 mt-0.5">{record.verificationReason}</div>
                      )}
                    </td>
                    <td className="px-4 py-3">{record.workingHours ?? '—'}</td>
                  </tr>
                ))}
                {attendanceHistory.length === 0 && (
                  <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-500">No attendance records for this period.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          <AttendanceCorrectionPanel
            corrections={deptCorrections}
            auditLogs={deptAuditLogs}
            canApproveCorrections={true}
            currentEmployeeId={currentEmployeeId}
            onRefresh={() => loadAttendanceHistory(attendanceMonth, attendanceYear)}
          />
        </div>
      )}

      {/* MODAL: ASSIGN TASK */}
      {taskModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold text-white">Assign Department Task</h3>
              <button onClick={() => setTaskModalOpen(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>
            <form onSubmit={handleCreateTask} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-400 font-semibold mb-1">Task Title</label>
                <input
                  required
                  type="text"
                  placeholder="e.g. Inspect lathe tooling alignment"
                  value={newTask.title}
                  onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                />
              </div>

              <div>
                <label className="block text-slate-400 font-semibold mb-1">Priority</label>
                <select
                  value={newTask.priority}
                  onChange={(e) => setNewTask({ ...newTask, priority: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                >
                  <option value="Urgent">Urgent</option>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-400 font-semibold mb-1">Due Date</label>
                <input
                  type="date"
                  value={newTask.dueDate}
                  onChange={(e) => setNewTask({ ...newTask, dueDate: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                />
              </div>

              <div>
                <label className="block text-slate-400 font-semibold mb-1">Task Description</label>
                <textarea
                  rows={3}
                  value={newTask.description}
                  onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
                  placeholder="Instructions, safety precautions, checklist..."
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setTaskModalOpen(false)} className="px-4 py-2 bg-slate-800 text-slate-300 rounded">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-amber-600 text-white font-semibold rounded">Assign Task</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
