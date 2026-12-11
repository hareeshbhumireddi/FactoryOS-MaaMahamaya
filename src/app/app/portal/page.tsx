'use client';

import React, { useState, useEffect } from 'react';
import Pagination from '@/components/hrms/Pagination';
import {
  Clock,
  Calendar,
  DollarSign,
  CheckSquare,
  User,
  AlertCircle,
  CheckCircle2,
  Download,
  FileText,
  Plus,
  ArrowRight,
  Loader2,
  CalendarDays,
  Shield,
  Briefcase,
  Building2,
  CreditCard,
  Printer,
  ChevronRight,
  QrCode,
  MapPin,
  Award,
} from 'lucide-react';
import { printPayslip } from '@/lib/payslip-print';
import { calculateServiceDuration, formatJoiningDate } from '@/lib/employee-lifecycle';
import { DigitalIdCard } from '@/components/hrms/DigitalIdCard';
import { EmployeeDocumentVault } from '@/components/hrms/EmployeeDocumentVault';
import { AttendanceCorrectionPanel } from '@/components/hrms/AttendanceCorrectionPanel';

export default function EmployeePortalPage() {
  const [activeTab, setActiveTab] = useState<'attendance' | 'leaves' | 'salary' | 'tasks' | 'id-card' | 'documents' | 'profile'>('attendance');
  const [leavePage, setLeavePage] = useState(1);
  const [loading, setLoading] = useState(true);
  const selectTab = (tab: typeof activeTab) => {
    setActiveTab(tab);
    window.dispatchEvent(new CustomEvent('factoryos:tab-change', { detail: tab }));
    if (window.location.hash !== `#${tab}`) window.location.hash = tab;
  };
  const [userSession, setUserSession] = useState<any>(null);
  const [companyInfo, setCompanyInfo] = useState<{ name: string; code: string }>({ name: 'Maa Mahamaya', code: 'MMA-IND' });
  const [employeeProfile, setEmployeeProfile] = useState<any>(null);
  const [correctionEvidence, setCorrectionEvidence] = useState('');

  // Attendance state
  const [attendanceData, setAttendanceData] = useState<any>(null);
  const [attendanceMonth, setAttendanceMonth] = useState(String(new Date().getMonth() + 1));
  const [attendanceYear, setAttendanceYear] = useState(String(new Date().getFullYear()));
  const [siteQrToken, setSiteQrToken] = useState('');
  const [punchLoading, setPunchLoading] = useState(false);
  const [correctionModalOpen, setCorrectionModalOpen] = useState(false);
  const [correctionDate, setCorrectionDate] = useState('');
  const [correctionReason, setCorrectionReason] = useState('');
  const [correctionPunchIn, setCorrectionPunchIn] = useState('');
  const [correctionPunchOut, setCorrectionPunchOut] = useState('');

  // Leaves state
  const [leavesData, setLeavesData] = useState<any>({ balances: [], requests: [], leaveTypes: [] });
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [leaveTypeId, setLeaveTypeId] = useState('');
  const [leaveStartDate, setLeaveStartDate] = useState('');
  const [leaveEndDate, setLeaveEndDate] = useState('');
  const [leaveDays, setLeaveDays] = useState('1');
  const [leaveReason, setLeaveReason] = useState('');
  const [leaveSubmitting, setLeaveSubmitting] = useState(false);

  // Salary state
  const [payrollData, setPayrollData] = useState<any>({ payslips: [] });
  const [selectedPayslip, setSelectedPayslip] = useState<any>(null);

  // Tasks state
  const [tasks, setTasks] = useState<any[]>([]);

  // Feedback message
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    loadPortalData();
  }, []);

  async function loadAttendancePeriod(month: string, year: string) {
    try {
      const response = await fetch(`/api/v1/attendance?month=${month}&year=${year}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load attendance history.');
      setAttendanceData(data);
    } catch (error) {
      setFeedback({
        type: 'error',
        message: error instanceof Error ? error.message : 'Could not load attendance history.',
      });
    }
  }

  useEffect(() => {
    const tabByHash: Record<string, typeof activeTab> = {
      attendance: 'attendance',
      leaves: 'leaves',
      salary: 'salary',
      tasks: 'tasks',
      'id-card': 'id-card',
      documents: 'documents',
      profile: 'profile',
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

  async function loadPortalData() {
    setLoading(true);
    try {
      // 1. Fetch current user session
      const authRes = await fetch('/api/v1/auth');
      if (!authRes.ok) return;
      const authData = await authRes.json();
      setUserSession(authData.user);
      if (authData.companyName || authData.companyCode) {
        setCompanyInfo({ name: authData.companyName || 'Maa Mahamaya', code: authData.companyCode || 'MMA-IND' });
      }

      if (authData.user?.employeeId) {
        const profRes = await fetch(`/api/v1/employees/${encodeURIComponent(authData.user.employeeId)}`);
        if (profRes.ok) {
          setEmployeeProfile(await profRes.json());
        }
      }

      // 2. Fetch Attendance
      const attRes = await fetch(`/api/v1/attendance?month=${attendanceMonth}&year=${attendanceYear}`);
      if (attRes.ok) {
        const attData = await attRes.json();
        setAttendanceData(attData);
      }

      // 3. Fetch Leaves
      const leavesRes = await fetch('/api/v1/leaves');
      if (leavesRes.ok) {
        const lData = await leavesRes.json();
        setLeavesData(lData);
        if (lData.leaveTypes && lData.leaveTypes.length > 0) {
          setLeaveTypeId(lData.leaveTypes[0].id);
        }
      }

      // 4. Fetch Salary & Payslips
      const payRes = await fetch('/api/v1/payroll');
      if (payRes.ok) {
        const pData = await payRes.json();
        setPayrollData(pData);
      }

      // 5. Fetch Tasks
      const tasksRes = await fetch('/api/v1/tasks?assignedToMe=true');
      if (tasksRes.ok) {
        const tData = await tasksRes.json();
        setTasks(tData.tasks || []);
      }
    } catch (err) {
      console.error('Portal load error:', err);
    } finally {
      setLoading(false);
    }
  }

  const captureLocation = (): Promise<{ latitude: number; longitude: number; accuracyMeters: number } | null> => {
    return new Promise((resolve) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        resolve(null);
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          resolve({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracyMeters: pos.coords.accuracy,
          });
        },
        () => resolve(null),
        { enableHighAccuracy: true, timeout: 6000 },
      );
    });
  };

  const handlePunch = async (action: 'clockIn' | 'clockOut') => {
    setPunchLoading(true);
    setFeedback(null);
    try {
      const gps = await captureLocation();
      const res = await fetch('/api/v1/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          latitude: gps?.latitude ?? null,
          longitude: gps?.longitude ?? null,
          accuracyMeters: gps?.accuracyMeters ?? null,
          gpsUnavailable: !gps,
          ...(action === 'clockIn' && siteQrToken.trim() ? { siteQrToken: siteQrToken.trim() } : {}),
          clientTimestamp: new Date().toISOString(),
          attendanceSource: typeof window !== 'undefined' && window.innerWidth < 768 ? 'Mobile' : 'Web',
        }),
      });
      const data = await res.json();
      if (res.ok) {
        if (data.flagged) {
          setFeedback({
            type: 'error',
            message: data.message || 'Check-in flagged for review. Not counted as verified Present until reviewed.',
          });
        } else {
          setFeedback({
            type: 'success',
            message:
              action === 'clockIn'
                ? data.message || 'Checked in with Location Verified signal.'
                : 'Checked out successfully. Working hours logged.',
          });
        }
        loadPortalData();
      } else {
        setFeedback({ type: 'error', message: data.error || 'Failed to punch.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'Connection error punching attendance.' });
    } finally {
      setPunchLoading(false);
    }
  };

  const handleApplyLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLeaveSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/v1/leaves', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'apply',
          leaveTypeId,
          startDate: leaveStartDate,
          endDate: leaveEndDate,
          totalDays: leaveDays,
          reason: leaveReason,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setFeedback({ type: 'success', message: 'Leave application submitted for approval.' });
        setLeaveModalOpen(false);
        setLeaveReason('');
        loadPortalData();
      } else {
        setFeedback({ type: 'error', message: data.error || 'Failed to submit leave.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'Network error submitting leave.' });
    } finally {
      setLeaveSubmitting(false);
    }
  };

  const handleRequestCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/v1/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'requestCorrection',
          attendanceDate: correctionDate,
          requestedClockIn: correctionPunchIn ? `${correctionDate}T${correctionPunchIn}:00` : null,
          requestedClockOut: correctionPunchOut ? `${correctionDate}T${correctionPunchOut}:00` : null,
          reason: correctionReason,
          supportingEvidence: correctionEvidence || null,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setFeedback({ type: 'success', message: 'Attendance correction submitted to manager.' });
        setCorrectionModalOpen(false);
        setCorrectionReason('');
        setCorrectionEvidence('');
        loadPortalData();
      } else {
        setFeedback({ type: 'error', message: data.error || 'Failed to submit correction.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'Network error submitting correction.' });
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
        loadPortalData();
      }
    } catch (err) {
      console.error('Update task error:', err);
    }
  };

  const isClockedIn = attendanceData?.today?.clockIn && !attendanceData?.today?.clockOut;
  const isCompletedToday = attendanceData?.today?.clockIn && attendanceData?.today?.clockOut;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* 1. Header & Identity Card */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border border-slate-800 rounded-2xl p-6 text-white shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-indigo-600/30 border border-indigo-500/40 flex items-center justify-center text-xl font-bold text-indigo-300">
            {userSession?.name?.slice(0, 2).toUpperCase() || 'EM'}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-white">{userSession?.name}</h1>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold uppercase bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                {userSession?.role || 'Employee'}
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-1">
              ID: <span className="font-mono text-indigo-300 font-semibold">{userSession?.employee?.employeeCode || 'MMA-EMP-001'}</span> •{' '}
              {userSession?.employee?.designation?.title || 'Team Member'} ({userSession?.employee?.dept?.name || 'Production'})
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Assigned Shift: <span className="text-slate-200">{userSession?.employee?.shift?.name || 'General Shift (08:30 - 17:00)'}</span>
              {userSession?.employee?.siteLocation && (
                <> · Site: <span className="text-sky-300">{userSession.employee.siteLocation.name}</span></>
              )}
              {userSession?.employee?.joiningDate && (
                <> · Tenure: <span className="text-emerald-300 font-semibold">{calculateServiceDuration(userSession.employee.joiningDate).shortLabel}</span></>
              )}
            </p>
          </div>
        </div>

        {/* Live Punch Desk */}
        <div className="bg-slate-900/90 border border-slate-700/80 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center gap-4 w-full md:w-auto shadow-inner">
          <div>
            <span className="text-[10px] uppercase font-mono text-slate-400 block">Today&apos;s Punch Status</span>
            <span className="text-sm font-bold text-white flex items-center gap-1.5 mt-0.5">
              {isCompletedToday ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Completed ({attendanceData?.today?.workingHours} hrs)
                </>
              ) : isClockedIn ? (
                <>
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" /> Clocked In at{' '}
                  {new Date(attendanceData.today.clockIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </>
              ) : (
                <>
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> Not Punched In
                </>
              )}
            </span>
            {!isClockedIn && !isCompletedToday && attendanceData?.assignedSite?.qrVerificationMode !== 'DISABLED' && (
              <input
                type="text"
                value={siteQrToken}
                onChange={(e) => setSiteQrToken(e.target.value)}
                placeholder={
                  attendanceData?.assignedSite?.qrVerificationMode === 'REQUIRED'
                    ? 'Site QR Token (Required)'
                    : 'Site QR Token (Optional)'
                }
                aria-label="Site QR Token"
                className="mt-2 w-full sm:w-52 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-[11px] font-mono text-slate-200 placeholder:text-slate-500"
              />
            )}
          </div>

          {!isCompletedToday && (
            <button
              onClick={() => handlePunch(isClockedIn ? 'clockOut' : 'clockIn')}
              disabled={punchLoading}
              className={`px-4 py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider transition flex items-center gap-2 shrink-0 ${
                isClockedIn
                  ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-600/30'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/30'
              }`}
            >
              {punchLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Clock className="w-4 h-4" />}
              <span>{isClockedIn ? 'Clock Out' : 'Clock In'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Global Alerts / Feedback */}
      {feedback && (
        <div
          className={`p-4 rounded-xl border text-sm font-medium flex items-center justify-between ${
            feedback.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? <CheckCircle2 className="w-5 h-5 shrink-0" /> : <AlertCircle className="w-5 h-5 shrink-0" />}
            <span>{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="text-xs opacity-70 hover:opacity-100">
            Dismiss
          </button>
        </div>
      )}

      {/* 2. Navigation Tabs */}
      <div className="flex border-b border-slate-700/60 gap-2 overflow-x-auto pb-1 text-sm font-medium">
        <button
          onClick={() => selectTab('attendance')}
          className={`px-4 py-2.5 rounded-lg transition flex items-center gap-2 ${
            activeTab === 'attendance'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>Attendance & Shifts</span>
        </button>

        <button
          onClick={() => selectTab('leaves')}
          className={`px-4 py-2.5 rounded-lg transition flex items-center gap-2 ${
            activeTab === 'leaves'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <CalendarDays className="w-4 h-4" />
          <span>Leave Portal</span>
        </button>

        <button
          onClick={() => selectTab('salary')}
          className={`px-4 py-2.5 rounded-lg transition flex items-center gap-2 ${
            activeTab === 'salary'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <DollarSign className="w-4 h-4" />
          <span>Salary & Payslips</span>
        </button>

        <button
          onClick={() => selectTab('tasks')}
          className={`px-4 py-2.5 rounded-lg transition flex items-center gap-2 ${
            activeTab === 'tasks'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <CheckSquare className="w-4 h-4" />
          <span>My Tasks</span>
          {tasks.filter((t) => t.status !== 'Completed').length > 0 && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-indigo-500 text-white font-bold">
              {tasks.filter((t) => t.status !== 'Completed').length}
            </span>
          )}
        </button>

        <button
          onClick={() => selectTab('id-card')}
          className={`px-4 py-2.5 rounded-lg transition flex items-center gap-2 shrink-0 ${
            activeTab === 'id-card'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <QrCode className="w-4 h-4" />
          <span>Digital ID Card</span>
        </button>

        <button
          onClick={() => selectTab('documents')}
          className={`px-4 py-2.5 rounded-lg transition flex items-center gap-2 shrink-0 ${
            activeTab === 'documents'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Documents</span>
        </button>

        <button
          onClick={() => selectTab('profile')}
          className={`px-4 py-2.5 rounded-lg transition flex items-center gap-2 shrink-0 ${
            activeTab === 'profile'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <User className="w-4 h-4" />
          <span>Profile & Records</span>
        </button>
      </div>

      {/* 3. Tab Contents */}

      {/* TAB 1: ATTENDANCE */}
      {activeTab === 'attendance' && (
        <div className="space-y-6">
          {/* Monthly Stats Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl">
              <span className="text-xs text-slate-400 block font-medium">Present Days</span>
              <span className="text-2xl font-bold text-emerald-400 font-mono mt-1 block">
                {attendanceData?.stats?.totalPresent ?? 0}
              </span>
              <span className="text-[10px] text-slate-500 mt-1 block">This billing cycle</span>
            </div>

            <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl">
              <span className="text-xs text-slate-400 block font-medium">Total Working Hours</span>
              <span className="text-2xl font-bold text-white font-mono mt-1 block">
                {attendanceData?.stats?.totalWorkingHours ?? 0} hrs
              </span>
              <span className="text-[10px] text-slate-500 mt-1 block">Accumulated duration</span>
            </div>

            <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl">
              <span className="text-xs text-slate-400 block font-medium">Overtime Hours</span>
              <span className="text-2xl font-bold text-indigo-400 font-mono mt-1 block">
                {attendanceData?.stats?.overtimeHours ?? 0} hrs
              </span>
              <span className="text-[10px] text-slate-500 mt-1 block">Approved overtime</span>
            </div>

            <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl">
              <span className="text-xs text-slate-400 block font-medium">Late Arrivals</span>
              <span className="text-2xl font-bold text-amber-400 font-mono mt-1 block">
                {attendanceData?.stats?.lateArrivals ?? 0}
              </span>
              <span className="text-[10px] text-slate-500 mt-1 block">Past grace threshold</span>
            </div>
          </div>

          {/* Action Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 className="text-lg font-bold text-white">
              Attendance History — {new Date(Number(attendanceYear), Number(attendanceMonth) - 1, 1).toLocaleString('en-IN', { month: 'long', year: 'numeric' })}
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <label className="sr-only" htmlFor="attendance-history-month">Attendance month</label>
              <select
                id="attendance-history-month"
                aria-label="Attendance month"
                value={attendanceMonth}
                onChange={(event) => {
                  setAttendanceMonth(event.target.value);
                  void loadAttendancePeriod(event.target.value, attendanceYear);
                }}
                className="px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-xs text-white"
              >
                {Array.from({ length: 12 }, (_, index) => (
                  <option key={index + 1} value={index + 1}>
                    {new Date(2000, index, 1).toLocaleString('en-IN', { month: 'long' })}
                  </option>
                ))}
              </select>
              <label className="sr-only" htmlFor="attendance-history-year">Attendance year</label>
              <select
                id="attendance-history-year"
                aria-label="Attendance year"
                value={attendanceYear}
                onChange={(event) => {
                  setAttendanceYear(event.target.value);
                  void loadAttendancePeriod(attendanceMonth, event.target.value);
                }}
                className="px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-xs text-white"
              >
                {Array.from({ length: 10 }, (_, index) => {
                  const year = new Date().getFullYear() - index;
                  return <option key={year} value={year}>{year}</option>;
                })}
              </select>
              <button
                onClick={() => setCorrectionModalOpen(true)}
                className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-indigo-300 border border-slate-700 text-xs font-semibold rounded-lg transition"
              >
                Request Attendance Correction
              </button>
            </div>
          </div>

          {/* Attendance History Table */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-lg">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950 text-slate-400 uppercase font-mono border-b border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Shift</th>
                    <th className="py-3 px-4">Clock In</th>
                    <th className="py-3 px-4">Clock Out</th>
                    <th className="py-3 px-4">Working Hours</th>
                    <th className="py-3 px-4">Overtime</th>
                    <th className="py-3 px-4">Status & Location Signal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-300">
                  {attendanceData?.history?.map((rec: any) => (
                    <tr key={rec.id} className="hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-mono font-medium text-white">
                        {new Date(rec.date).toLocaleDateString('en-IN', {
                          weekday: 'short',
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>
                      <td className="py-3 px-4 text-slate-400">{rec.shift?.name || 'General Shift'}</td>
                      <td className="py-3 px-4 font-mono text-emerald-400">
                        {rec.clockIn ? new Date(rec.clockIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-300">
                        {rec.clockOut ? new Date(rec.clockOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-white">{rec.workingHours || 0} hrs</td>
                      <td className="py-3 px-4 font-mono text-indigo-400">
                        {rec.overtimeHours > 0 ? `+${rec.overtimeHours} hrs` : '0'}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                              rec.status === 'Present'
                                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                : rec.status === 'Flagged'
                                ? 'bg-amber-500/10 text-amber-300 border border-amber-500/30'
                                : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                            }`}
                          >
                            {rec.status}
                          </span>
                          {rec.verificationStatus && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-800 text-slate-200 border border-slate-700">
                              {rec.verificationStatus}
                            </span>
                          )}
                        </div>
                        {rec.verificationReason && (
                          <div className="text-[10px] text-slate-400 mt-1">{rec.verificationReason}</div>
                        )}
                      </td>
                    </tr>
                  ))}
                  {(!attendanceData?.history || attendanceData.history.length === 0) && (
                    <tr>
                      <td colSpan={7} className="text-center py-8 text-slate-500">
                        No attendance records for this month. Select another period to view previous history.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <Pagination
              totalItems={leavesData?.requests?.length || 0}
              pageSize={10}
              currentPage={leavePage}
              onPageChange={setLeavePage}
            />
          </div>

          <AttendanceCorrectionPanel
            corrections={attendanceData?.corrections || []}
            auditLogs={attendanceData?.auditLogs || []}
            canApproveCorrections={false}
            currentEmployeeId={userSession?.employeeId}
            onRefresh={loadPortalData}
          />
        </div>
      )}

      {/* TAB 2: LEAVES */}
      {activeTab === 'leaves' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-lg font-bold text-white">Annual Leave Quota & Balances</h3>
              <p className="text-xs text-slate-400">Company calendar year: {new Date().getFullYear()}</p>
            </div>
            <button
              onClick={() => setLeaveModalOpen(true)}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold transition flex items-center gap-1.5 shadow-md shadow-indigo-600/30"
            >
              <Plus className="w-4 h-4" /> Apply for Leave
            </button>
          </div>

          {/* Leave Balances Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {leavesData?.balances?.map((bal: any) => (
              <div key={bal.id} className="p-5 bg-slate-900 border border-slate-800 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white text-sm">{bal.leaveType?.name}</span>
                  <span className="text-xs font-mono px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300">
                    {bal.leaveType?.code}
                  </span>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-white font-mono">{bal.remaining}</span>
                  <span className="text-xs text-slate-400">/ {bal.totalAllocated} days remaining</span>
                </div>
                <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                  <div
                    className="bg-indigo-500 h-2 rounded-full"
                    style={{ width: `${Math.min(100, ((bal.totalAllocated - bal.remaining) / bal.totalAllocated) * 100)}%` }}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-slate-400 pt-1">
                  <span>Used: {bal.used} d</span>
                  <span>Pending: {bal.pending} d</span>
                </div>
              </div>
            ))}
          </div>

          {/* Leave Applications History */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-lg">
            <div className="p-4 border-b border-slate-800">
              <h4 className="font-bold text-white text-sm">My Leave Requests History</h4>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950 text-slate-400 uppercase font-mono border-b border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Leave Type</th>
                    <th className="py-3 px-4">Period</th>
                    <th className="py-3 px-4">Days</th>
                    <th className="py-3 px-4">Reason</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Approver Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-300">
                  {leavesData?.requests?.slice((leavePage - 1) * 10, leavePage * 10).map((req: any) => {
                    const isPartial = req.status === 'Partially Approved';
                    const unapprovedDays =
                      isPartial && req.approvedDays != null
                        ? Math.max(0, Number((req.totalDays - req.approvedDays).toFixed(2)))
                        : 0;
                    return (
                      <tr key={req.id} className="hover:bg-slate-800/40 align-top">
                        <td className="py-3 px-4 font-semibold text-white">{req.leaveType?.name}</td>
                        <td className="py-3 px-4 font-mono text-slate-300">
                          <div>
                            {new Date(req.startDate).toLocaleDateString()} → {new Date(req.endDate).toLocaleDateString()}
                          </div>
                          {isPartial && req.approvedStartDate && req.approvedEndDate && (
                            <div className="mt-1 text-[11px] text-amber-300">
                              Approved: {new Date(req.approvedStartDate).toLocaleDateString()} →{' '}
                              {new Date(req.approvedEndDate).toLocaleDateString()}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-white">
                          {isPartial && req.approvedDays != null ? (
                            <div>
                              <span className="text-amber-300">{req.approvedDays}</span> / {req.totalDays} days
                              <div className="text-[10px] font-normal text-slate-400">
                                {unapprovedDays} d not approved
                              </div>
                            </div>
                          ) : (
                            <span>{req.totalDays} days</span>
                          )}
                        </td>
                        <td className="py-3 px-4 max-w-xs text-slate-400">{req.reason}</td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                              req.status === 'Approved'
                                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                : req.status === 'Partially Approved'
                                  ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                                  : req.status === 'Rejected'
                                    ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                                    : req.status === 'Cancelled' || req.status === 'Withdrawn'
                                      ? 'bg-slate-700/40 text-slate-400 border border-slate-700'
                                      : 'bg-sky-500/10 text-sky-400 border border-sky-500/20'
                            }`}
                          >
                            {req.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-300">
                          {req.status === 'Pending' ? (
                            <span className="text-slate-500 italic">Pending review</span>
                          ) : (
                            <div className="space-y-1">
                              {req.decisionReason && (
                                <div className="font-semibold text-white">
                                  Reason: <span className="text-amber-300">{req.decisionReason}</span>
                                </div>
                              )}
                              {req.reviewRemarks && (
                                <div className="text-slate-400 italic">{req.reviewRemarks}</div>
                              )}
                              {(req.reviewedByName || req.reviewedAt) && (
                                <div className="text-[10px] text-slate-500">
                                  {req.reviewedByName ? `By ${req.reviewedByName}` : ''}
                                  {req.reviewedAt ? ` • ${new Date(req.reviewedAt).toLocaleDateString()}` : ''}
                                </div>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {(!leavesData?.requests || leavesData.requests.length === 0) && (
                    <tr>
                      <td colSpan={6} className="text-center py-8 text-slate-500">
                        No leave applications submitted yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <Pagination
              totalItems={leavesData?.requests?.length || 0}
              pageSize={10}
              currentPage={leavePage}
              onPageChange={setLeavePage}
            />
          </div>
        </div>
      )}

      {/* TAB 3: SALARY & PAYSLIPS */}
      {activeTab === 'salary' && (
        <div className="space-y-6">
          {/* Latest Salary Overview Banner */}
          {payrollData?.payslips && payrollData.payslips.length > 0 ? (
            (() => {
              const latest = payrollData.payslips[0];
              return (
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
                  <div className="flex flex-col md:flex-row md:items-center justify-between pb-6 border-b border-slate-800 gap-4">
                    <div>
                      <span className="text-xs font-mono uppercase text-indigo-400 font-semibold tracking-wider">
                        Latest Salary Statement
                      </span>
                      <h3 className="text-2xl font-bold text-white mt-1">
                        Period: {new Date(latest.year, latest.month - 1, 1).toLocaleString('en-IN', { month: 'long' })} {latest.year}
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Status:{' '}
                        <span
                          className={`font-semibold ${
                            latest.paymentStatus === 'Paid' ? 'text-emerald-400' : 'text-amber-400'
                          }`}
                        >
                          {latest.paymentStatus}
                        </span>
                        {latest.paymentReference && ` • Ref: ${latest.paymentReference}`}
                      </p>
                    </div>

                    <div className="flex flex-col items-end gap-2 text-right">
                      <span className="text-[10px] uppercase font-mono text-slate-400 block">Net Payable Salary</span>
                      <span className="text-3xl font-extrabold text-emerald-400 font-mono">
                        ₹{latest.netSalary?.toLocaleString()}
                      </span>
                      <button
                        onClick={() => setSelectedPayslip(latest)}
                        className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold transition"
                      >
                        <FileText className="w-3.5 h-3.5" /> View / Download Payslip
                      </button>
                    </div>
                  </div>

                  {/* Transparent Calculation Breakdown */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-6">
                    {/* Gross Earnings */}
                    <div className="space-y-3">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 font-mono border-b border-slate-800 pb-2">
                        Gross Earnings Breakdown (+)
                      </h4>
                      <div className="space-y-2 text-xs">
                        <div className="flex justify-between">
                          <span className="text-slate-300">Basic Salary:</span>
                          <span className="font-mono text-white">₹{latest.basicSalary?.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-300">House Rent Allowance (HRA):</span>
                          <span className="font-mono text-white">₹{latest.hra?.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-300">Conveyance Allowance:</span>
                          <span className="font-mono text-white">₹{latest.conveyanceAllowance?.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-300">Medical Allowance:</span>
                          <span className="font-mono text-white">₹{latest.medicalAllowance?.toLocaleString()}</span>
                        </div>
                        {latest.overtimePay > 0 && (
                          <div className="flex justify-between">
                            <span className="text-slate-300">Overtime Earnings:</span>
                            <span className="font-mono text-emerald-400">+₹{latest.overtimePay?.toLocaleString()}</span>
                          </div>
                        )}
                        <div className="flex justify-between pt-2 border-t border-slate-800/80 font-bold text-sm">
                          <span className="text-white">Total Gross Earnings:</span>
                          <span className="font-mono text-indigo-400">₹{latest.grossEarnings?.toLocaleString()}</span>
                        </div>
                      </div>
                    </div>

                    {/* Deductions */}
                    <div className="space-y-3">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 font-mono border-b border-slate-800 pb-2">
                        Authorized Deductions Breakdown (-)
                      </h4>
                      <div className="space-y-2 text-xs">
                        <div className="flex justify-between">
                          <span className="text-slate-300">Provident Fund (PF @ 12%):</span>
                          <span className="font-mono text-rose-400">-₹{latest.pfDeduction?.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-300">Employee State Insurance (ESI):</span>
                          <span className="font-mono text-rose-400">-₹{latest.esiDeduction?.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-300">Professional Tax (PT):</span>
                          <span className="font-mono text-rose-400">-₹{latest.professionalTax?.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-300">TDS / Income Tax:</span>
                          <span className="font-mono text-rose-400">-₹{latest.tdsDeduction?.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between pt-2 border-t border-slate-800/80 font-bold text-sm">
                          <span className="text-white">Total Deductions:</span>
                          <span className="font-mono text-rose-400">-₹{latest.totalDeductions?.toLocaleString()}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()
          ) : (
            <div className="p-12 text-center bg-slate-900 border border-slate-800 rounded-2xl text-slate-400">
              <DollarSign className="w-12 h-12 mx-auto text-slate-600 mb-3" />
              <p>No processed payslips found for your account yet.</p>
              <p className="text-xs text-slate-500 mt-1">Payslips are published after monthly HR payroll approval.</p>
            </div>
          )}

          {/* Payslip History Table */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-lg">
            <div className="p-4 border-b border-slate-800">
              <h4 className="font-bold text-white text-sm">Payslip Archive & Statements</h4>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950 text-slate-400 uppercase font-mono border-b border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Period</th>
                    <th className="py-3 px-4">Gross Earnings</th>
                    <th className="py-3 px-4">Deductions</th>
                    <th className="py-3 px-4">Net Salary</th>
                    <th className="py-3 px-4">Payment Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-300">
                  {payrollData?.payslips?.map((ps: any) => (
                    <tr key={ps.id} className="hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-mono font-bold text-white">
                        {new Date(ps.year, ps.month - 1, 1).toLocaleString('en-IN', { month: 'short' })} {ps.year}
                      </td>
                      <td className="py-3 px-4 font-mono">₹{ps.grossEarnings?.toLocaleString()}</td>
                      <td className="py-3 px-4 font-mono text-rose-400">-₹{ps.totalDeductions?.toLocaleString()}</td>
                      <td className="py-3 px-4 font-mono font-bold text-emerald-400">₹{ps.netSalary?.toLocaleString()}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                            ps.paymentStatus === 'Paid'
                              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                              : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                          }`}
                        >
                          {ps.paymentStatus}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => setSelectedPayslip(ps)}
                          className="px-3 py-1 bg-slate-800 hover:bg-indigo-600 text-white rounded text-xs transition"
                        >
                          View Payslip
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              totalItems={leavesData?.requests?.length || 0}
              pageSize={10}
              currentPage={leavePage}
              onPageChange={setLeavePage}
            />
          </div>
        </div>
      )}

      {/* TAB 4: MY TASKS */}
      {activeTab === 'tasks' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-bold text-white">My Assigned Operational Tasks</h3>
            <span className="text-xs text-slate-400">{tasks.length} total assigned</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {tasks.map((task: any) => (
              <div
                key={task.id}
                className="p-5 bg-slate-900 border border-slate-800 rounded-xl space-y-3 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span
                      className={`px-2 py-0.5 rounded font-semibold text-[10px] ${
                        task.priority === 'Urgent' || task.priority === 'High'
                          ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                          : 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                      }`}
                    >
                      {task.priority} Priority
                    </span>
                    <span className="text-slate-500 font-mono">
                      Due: {task.dueDate ? new Date(task.dueDate).toLocaleDateString() : 'Immediate'}
                    </span>
                  </div>

                  <h4 className="font-bold text-white text-sm">{task.title}</h4>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">{task.description}</p>
                </div>

                <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
                  <span className="text-[11px] text-slate-500">Assigned by: {task.creator?.name || 'Manager'}</span>
                  {task.status !== 'Completed' ? (
                    <button
                      onClick={() => handleTaskStatus(task.id, 'Completed')}
                      className="px-3 py-1 bg-emerald-600/20 hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-500/30 rounded text-xs font-semibold transition"
                    >
                      Mark Completed
                    </button>
                  ) : (
                    <span className="text-emerald-400 text-xs font-semibold flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Completed
                    </span>
                  )}
                </div>
              </div>
            ))}

            {tasks.length === 0 && (
              <div className="col-span-2 text-center py-12 bg-slate-900 border border-slate-800 rounded-xl text-slate-500 text-xs">
                You have no pending tasks assigned at this moment.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: DIGITAL ID CARD */}
      {activeTab === 'id-card' && userSession?.employeeId && (
        <DigitalIdCard
          employeeId={userSession.employeeId}
          employeeCode={employeeProfile?.employeeCode || userSession?.employee?.employeeCode || 'MMA-EMP-001'}
          fullName={employeeProfile?.fullName || userSession?.name || 'Employee'}
          designation={employeeProfile?.designation || userSession?.employee?.designation?.title || 'Staff'}
          department={employeeProfile?.department || userSession?.employee?.dept?.name || 'Operations'}
          employmentType={employeeProfile?.employmentType || userSession?.employee?.employmentType || 'FullTime'}
          joiningDateFormatted={employeeProfile?.joiningDateFormatted || formatJoiningDate(userSession?.employee?.joiningDate)}
          experienceLabel={employeeProfile?.serviceDuration?.label || calculateServiceDuration(userSession?.employee?.joiningDate).label}
          status={employeeProfile?.status || userSession?.employee?.status || 'Active'}
          siteName={employeeProfile?.siteLocation?.name || userSession?.employee?.siteLocation?.name}
          photoUrl={employeeProfile?.photoUrl || userSession?.employee?.photoUrl}
          qrVerificationToken={employeeProfile?.qrVerificationToken || userSession?.employee?.qrVerificationToken || null}
          companyName={companyInfo.name}
          companyCode={companyInfo.code}
          canEditPhoto={true}
          canRotateToken={false}
          onUpdated={loadPortalData}
        />
      )}

      {/* TAB: DOCUMENTS VAULT */}
      {activeTab === 'documents' && userSession?.employeeId && (
        <EmployeeDocumentVault
          employeeId={userSession.employeeId}
          canUpload={true}
          canVerify={false}
          isSelf={true}
          onUpdated={loadPortalData}
        />
      )}

      {/* TAB 5: PROFILE & RECORDS */}
      {activeTab === 'profile' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-6 bg-slate-900 border border-slate-800 rounded-2xl space-y-4">
            <h3 className="font-bold text-white text-base flex items-center gap-2">
              <User className="w-5 h-5 text-indigo-400" /> Employment Details
            </h3>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-800">
                <span className="text-slate-400">Employee Code:</span>
                <span className="font-mono font-bold text-white">{employeeProfile?.employeeCode || userSession?.employee?.employeeCode || '—'}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800">
                <span className="text-slate-400">Full Name:</span>
                <span className="text-white font-medium">{employeeProfile?.fullName || userSession?.name}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800">
                <span className="text-slate-400">Official Email:</span>
                <span className="text-white font-mono">{userSession?.email}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800">
                <span className="text-slate-400">Department:</span>
                <span className="text-indigo-300">{employeeProfile?.department || userSession?.employee?.dept?.name || 'Operations'}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800">
                <span className="text-slate-400">Designation:</span>
                <span className="text-white">{employeeProfile?.designation || userSession?.employee?.designation?.title || 'Staff'}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800">
                <span className="text-slate-400">Joining Date:</span>
                <span className="text-white font-medium">{employeeProfile?.joiningDateFormatted || formatJoiningDate(userSession?.employee?.joiningDate)}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800">
                <span className="text-slate-400">Calculated Service Experience:</span>
                <span className="text-emerald-400 font-semibold">{employeeProfile?.serviceDuration?.label || calculateServiceDuration(userSession?.employee?.joiningDate).label}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800">
                <span className="text-slate-400">Reporting Manager:</span>
                <span className="text-white">{employeeProfile?.reportingManager?.fullName || 'Not assigned'}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800">
                <span className="text-slate-400">Assigned Site:</span>
                <span className="text-sky-300">{employeeProfile?.siteLocation?.name || userSession?.employee?.siteLocation?.name || 'Not assigned'}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-400">Account Role:</span>
                <span className="text-indigo-400 font-bold">{userSession?.role}</span>
              </div>
            </div>
          </div>

          <div className="p-6 bg-slate-900 border border-slate-800 rounded-2xl space-y-4">
            <h3 className="font-bold text-white text-base flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-emerald-400" /> Banking & Compliance
            </h3>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-800">
                <span className="text-slate-400">Bank Name:</span>
                <span className="text-white font-medium">{employeeProfile?.salaryDetails?.bankName || 'Not configured'}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800">
                <span className="text-slate-400">Bank Account No:</span>
                <span className="text-white font-mono">
                  {employeeProfile?.salaryDetails?.bankAccountNumber
                    ? `••••${String(employeeProfile.salaryDetails.bankAccountNumber).slice(-4)}`
                    : 'Not configured'}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800">
                <span className="text-slate-400">IFSC Code:</span>
                <span className="text-white font-mono">{employeeProfile?.salaryDetails?.bankIfsc || 'Not configured'}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800">
                <span className="text-slate-400">PAN Card:</span>
                <span className="text-white font-mono">
                  {employeeProfile?.salaryDetails?.panNumber
                    ? `••••••${String(employeeProfile.salaryDetails.panNumber).slice(-4)}`
                    : 'Not configured'}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-400">PF Universal Account (UAN):</span>
                <span className="text-emerald-400 font-mono">{employeeProfile?.salaryDetails?.pfNumber || 'Not configured'}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 1: APPLY FOR LEAVE */}
      {leaveModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold text-white">Apply for Leave</h3>
              <button onClick={() => setLeaveModalOpen(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleApplyLeave} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Leave Category</label>
                <select
                  value={leaveTypeId}
                  onChange={(e) => setLeaveTypeId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                >
                  {leavesData?.leaveTypes?.map((lt: any) => (
                    <option key={lt.id} value={lt.id}>{lt.name} ({lt.code})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Start Date</label>
                  <input
                    type="date"
                    required
                    value={leaveStartDate}
                    onChange={(e) => setLeaveStartDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">End Date</label>
                  <input
                    type="date"
                    required
                    value={leaveEndDate}
                    onChange={(e) => setLeaveEndDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Total Days</label>
                <input
                  type="number"
                  step="0.5"
                  required
                  value={leaveDays}
                  onChange={(e) => setLeaveDays(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Reason for Leave</label>
                <textarea
                  rows={3}
                  required
                  value={leaveReason}
                  onChange={(e) => setLeaveReason(e.target.value)}
                  placeholder="Specify brief reason..."
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setLeaveModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={leaveSubmitting}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-lg shadow-md transition disabled:opacity-50"
                >
                  {leaveSubmitting ? 'Submitting...' : 'Submit Application'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: ATTENDANCE CORRECTION */}
      {correctionModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold text-white">Attendance Correction Request</h3>
              <button onClick={() => setCorrectionModalOpen(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleRequestCorrection} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Attendance Date</label>
                <input
                  type="date"
                  required
                  value={correctionDate}
                  onChange={(e) => setCorrectionDate(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Actual Clock In</label>
                  <input
                    type="time"
                    value={correctionPunchIn}
                    onChange={(e) => setCorrectionPunchIn(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Actual Clock Out</label>
                  <input
                    type="time"
                    value={correctionPunchOut}
                    onChange={(e) => setCorrectionPunchOut(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Reason for Correction</label>
                <textarea
                  rows={3}
                  required
                  value={correctionReason}
                  onChange={(e) => setCorrectionReason(e.target.value)}
                  placeholder="e.g. Present at factory gate, GPS signal unavailable..."
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Supporting Evidence (Optional)</label>
                <input
                  type="text"
                  value={correctionEvidence}
                  onChange={(e) => setCorrectionEvidence(e.target.value)}
                  placeholder="e.g. Gate entry register #42, supervisor confirmation"
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setCorrectionModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-lg shadow-md transition"
                >
                  Submit Correction
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: OFFICIAL PAYSLIP VIEWER */}
      {selectedPayslip && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-2xl w-full p-8 shadow-2xl space-y-6 text-white max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start pb-4 border-b border-slate-700">
              <div>
                <h2 className="text-xl font-bold tracking-tight text-white">MAA MAHAMAYA ENTERPRISE</h2>
                <p className="text-xs text-slate-400">Industrial Growth Centre, Sector 5 • GST: 22AAAAA0000A1Z5</p>
                <p className="text-xs font-mono text-indigo-400 mt-1">
                  SALARY STATEMENT — {new Date(selectedPayslip.year, selectedPayslip.month - 1, 1).toLocaleString('en-IN', { month: 'long' })}{' '}
                  {selectedPayslip.year}
                </p>
              </div>
              <button
                onClick={() => setSelectedPayslip(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg bg-slate-800"
              >
                ✕
              </button>
            </div>

            {/* Employee Particulars Grid */}
            <div className="grid grid-cols-2 gap-4 text-xs bg-slate-950 p-4 rounded-xl border border-slate-800">
              <div>
                <span className="text-slate-500">Employee Name:</span>
                <span className="block font-bold text-white">{userSession?.name}</span>
              </div>
              <div>
                <span className="text-slate-500">Employee ID:</span>
                <span className="block font-mono font-bold text-indigo-400">
                  {userSession?.employee?.employeeCode || 'MMA-EMP-001'}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Department / Designation:</span>
                <span className="block text-slate-300">
                  {userSession?.employee?.dept?.name || 'Production'} / {userSession?.employee?.designation?.title || 'Staff'}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Payment Ref / Mode:</span>
                <span className="block font-mono text-emerald-400">
                  {selectedPayslip.paymentReference || 'NEFT-PROCESSING'} ({selectedPayslip.paymentMode || 'BankTransfer'})
                </span>
              </div>
            </div>

            {/* Earnings vs Deductions Table */}
            <div className="grid grid-cols-2 gap-6 text-xs">
              <div className="space-y-2">
                <h4 className="font-bold uppercase text-slate-400 border-b border-slate-800 pb-1">Earnings</h4>
                <div className="flex justify-between py-1"><span className="text-slate-400">Basic Salary:</span><span className="font-mono">₹{selectedPayslip.basicSalary?.toLocaleString()}</span></div>
                <div className="flex justify-between py-1"><span className="text-slate-400">House Rent (HRA):</span><span className="font-mono">₹{selectedPayslip.hra?.toLocaleString()}</span></div>
                <div className="flex justify-between py-1"><span className="text-slate-400">Conveyance:</span><span className="font-mono">₹{selectedPayslip.conveyanceAllowance?.toLocaleString()}</span></div>
                <div className="flex justify-between py-1"><span className="text-slate-400">Medical Allowance:</span><span className="font-mono">₹{selectedPayslip.medicalAllowance?.toLocaleString()}</span></div>
                <div className="flex justify-between py-1 border-t border-slate-800 font-bold text-indigo-400"><span>Gross Total:</span><span className="font-mono">₹{selectedPayslip.grossEarnings?.toLocaleString()}</span></div>
              </div>

              <div className="space-y-2">
                <h4 className="font-bold uppercase text-slate-400 border-b border-slate-800 pb-1">Deductions</h4>
                <div className="flex justify-between py-1"><span className="text-slate-400">Provident Fund (PF):</span><span className="font-mono text-rose-400">₹{selectedPayslip.pfDeduction?.toLocaleString()}</span></div>
                <div className="flex justify-between py-1"><span className="text-slate-400">ESI:</span><span className="font-mono text-rose-400">₹{selectedPayslip.esiDeduction?.toLocaleString()}</span></div>
                <div className="flex justify-between py-1"><span className="text-slate-400">Professional Tax:</span><span className="font-mono text-rose-400">₹{selectedPayslip.professionalTax?.toLocaleString()}</span></div>
                <div className="flex justify-between py-1"><span className="text-slate-400">TDS:</span><span className="font-mono text-rose-400">₹{selectedPayslip.tdsDeduction?.toLocaleString()}</span></div>
                <div className="flex justify-between py-1 border-t border-slate-800 font-bold text-rose-400"><span>Total Deductions:</span><span className="font-mono">₹{selectedPayslip.totalDeductions?.toLocaleString()}</span></div>
              </div>
            </div>

            {/* Net Amount Callout */}
            <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-xl flex items-center justify-between">
              <div>
                <span className="text-xs uppercase font-mono text-emerald-400 block font-semibold">Net Disbursed Salary</span>
                <span className="text-xs text-slate-400">Credited to registered salary account</span>
              </div>
              <span className="text-2xl font-bold font-mono text-emerald-400">₹{selectedPayslip.netSalary?.toLocaleString()}</span>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
              <button
                onClick={() => {
                  try {
                    printPayslip({ ...selectedPayslip, employee: userSession?.employee });
                  } catch (error) {
                    setFeedback({
                      type: 'error',
                      message: error instanceof Error ? error.message : 'Could not print payslip.',
                    });
                  }
                }}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs font-semibold flex items-center gap-2"
              >
                <Printer className="w-3.5 h-3.5" /> Print / Save PDF
              </button>
              <button
                onClick={() => setSelectedPayslip(null)}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
