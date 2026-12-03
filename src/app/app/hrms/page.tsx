'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import LeaveDecisionModal, { LeaveDecisionMode, LeaveRequestSummary } from '@/components/hrms/LeaveDecisionModal';
import Pagination from '@/components/hrms/Pagination';
import {
  ATSCandidate,
  CandidateProfileModal,
  RejectCandidateModal,
  ScheduleInterviewModal,
} from '@/components/hrms/RecruitmentATSModals';
import { RECRUITMENT_STAGES } from '@/lib/recruitment-constants';
import {
  Users,
  UserPlus,
  Briefcase,
  DollarSign,
  CalendarCheck,
  CheckCircle2,
  XCircle,
  Clock,
  Search,
  Filter,
  Plus,
  ArrowRight,
  ExternalLink,
  Copy,
  AlertCircle,
  FileText,
  UserCheck,
  Layers,
  ChevronRight,
  Check,
  Loader2,
  Eye,
  Download,
  FileUp,
} from 'lucide-react';
import { printPayslip } from '@/lib/payslip-print';
import { AttendanceCorrectionPanel } from '@/components/hrms/AttendanceCorrectionPanel';
import { SiteLocationManager } from '@/components/hrms/SiteLocationManager';

type CandidateDirectoryEntry = {
  id: string;
  fullName: string;
  email: string;
  phone?: string | null;
  status: string;
  jobOpening?: { title?: string | null } | null;
};

export default function HRMSCenterPage() {
  const [activeTab, setActiveTab] = useState<'employees' | 'recruitment' | 'candidates' | 'leaves' | 'payroll' | 'attendance'>('employees');
  const [loading, setLoading] = useState(true);
  const selectTab = (tab: typeof activeTab) => {
    setActiveTab(tab);
    window.dispatchEvent(new CustomEvent('factoryos:tab-change', { detail: tab }));
    if (window.location.hash !== `#${tab}`) window.location.hash = tab;
  };

  // Employees data
  const [employees, setEmployees] = useState<any[]>([]);
  const [employeeSearch, setEmployeeSearch] = useState('');
  const [empDeptFilter, setEmpDeptFilter] = useState('ALL');
  const [empDesignationFilter, setEmpDesignationFilter] = useState('ALL');
  const [registerModalOpen, setRegisterModalOpen] = useState(false);
  const [newEmpData, setNewEmpData] = useState({
    firstName: '',
    lastName: '',
    workEmail: '',
    phone: '',
    department: 'Production',
    role: 'Employee',
    employmentType: 'FullTime',
    joiningDate: new Date().toISOString().split('T')[0],
    siteLocationId: '',
    basicSalary: '30000',
    hra: '12000',
    conveyanceAllowance: '1600',
    medicalAllowance: '1250',
    specialAllowance: '2000',
  });
  const [sites, setSites] = useState<any[]>([]);
  const [createdInviteUrl, setCreatedInviteUrl] = useState<string | null>(null);
  const [createdEmployeeId, setCreatedEmployeeId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Recruitment data
  const [recruitmentData, setRecruitmentData] = useState<any>({ openings: [], candidates: [], interviews: [] });
  const [openingModalOpen, setOpeningModalOpen] = useState(false);
  const [newOpening, setNewOpening] = useState({ title: '', vacancies: 1, experienceYears: 2, description: '', requirements: '' });
  const [candidateModalOpen, setCandidateModalOpen] = useState(false);
  const [newCandidate, setNewCandidate] = useState({ jobOpeningId: '', fullName: '', email: '', phone: '', currentCompany: '', experienceYears: 1 });
  const [candidateSearch, setCandidateSearch] = useState('');
  const [candidateStatusFilter, setCandidateStatusFilter] = useState('All');
  const [selectedCandidateDetails, setSelectedCandidateDetails] = useState<any>(null);
  const [candidateDocumentFile, setCandidateDocumentFile] = useState<File | null>(null);
  const [candidateDocumentType, setCandidateDocumentType] = useState<'Resume' | 'Supporting'>('Resume');
  const [uploadingCandidateDocument, setUploadingCandidateDocument] = useState(false);
  const [interviewModalOpen, setInterviewModalOpen] = useState(false);
  const [selectedCandidateForInterview, setSelectedCandidateForInterview] = useState<any>(null);
  const [interviewTitle, setInterviewTitle] = useState('Technical Screening');
  const [interviewDate, setInterviewDate] = useState('');

  // Leaves approval queue
  const [pendingLeaves, setPendingLeaves] = useState<any[]>([]);

  // Payroll data
  const [payrollData, setPayrollData] = useState<any>({ payslips: [], periods: [] });
  const [payrollMonth, setPayrollMonth] = useState(String(new Date().getMonth() + 1));
  const [payrollYear, setPayrollYear] = useState(String(new Date().getFullYear()));
  const [processingPayroll, setProcessingPayroll] = useState(false);
  const [attendanceHistoryMonth, setAttendanceHistoryMonth] = useState(String(new Date().getMonth() + 1));
  const [attendanceHistoryYear, setAttendanceHistoryYear] = useState(String(new Date().getFullYear()));
  const [selectedPayrollPeriod, setSelectedPayrollPeriod] = useState<string | null>(null);

  // Attendance data
  const [deptAttendance, setDeptAttendance] = useState<any>({ todayList: [], corrections: [] });

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    loadHRData();
  }, []);

  useEffect(() => {
    const tabByHash: Record<string, typeof activeTab> = {
      employees: 'employees',
      recruitment: 'recruitment',
      candidates: 'candidates',
      leaves: 'leaves',
      payroll: 'payroll',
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

  async function loadHRData() {
    setLoading(true);
    try {
      // 1. Employees & Sites
      const [empRes, sitesRes] = await Promise.all([
        fetch('/api/v1/employees'),
        fetch('/api/v1/sites'),
      ]);
      if (empRes.ok) setEmployees(await empRes.json());
      if (sitesRes.ok) {
        const sData = await sitesRes.json();
        setSites(Array.isArray(sData) ? sData : []);
      }

      // 2. Recruitment
      const recRes = await fetch('/api/v1/recruitment');
      if (recRes.ok) setRecruitmentData(await recRes.json());

      // 3. Leaves for approval
      const leavesRes = await fetch('/api/v1/leaves?approvalView=true');
      if (leavesRes.ok) {
        const lData = await leavesRes.json();
        setPendingLeaves(lData.requests || []);
      }

      // 4. Payroll
      const payRes = await fetch('/api/v1/payroll');
      if (payRes.ok) setPayrollData(await payRes.json());

      await loadAttendanceHistory(attendanceHistoryMonth, attendanceHistoryYear);
    } catch (err) {
      console.error('HR data load error:', err);
    } finally {
      setLoading(false);
    }
  }

  const filteredCandidates = (recruitmentData?.candidates || []).filter((candidate: CandidateDirectoryEntry) => {
    const search = candidateSearch.trim().toLowerCase();
    const matchesSearch = !search || [
      candidate.fullName,
      candidate.email,
      candidate.phone,
      candidate.id,
      candidate.jobOpening?.title,
    ].some((value) => String(value || '').toLowerCase().includes(search));
    return matchesSearch && (candidateStatusFilter === 'All' || candidate.status === candidateStatusFilter);
  });

  async function handleUploadCandidateDocument(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedCandidateDetails || !candidateDocumentFile) {
      setFeedback({ type: 'error', message: 'Choose a PDF document before uploading.' });
      return;
    }

    setUploadingCandidateDocument(true);
    setFeedback(null);
    try {
      const formData = new FormData();
      formData.set('file', candidateDocumentFile);
      formData.set('documentType', candidateDocumentType);
      const response = await fetch(`/api/v1/recruitment/${selectedCandidateDetails.id}/documents`, {
        method: 'POST',
        body: formData,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not upload candidate document.');
      setFeedback({ type: 'success', message: `${candidateDocumentType} uploaded securely.` });
      setCandidateDocumentFile(null);
      const recruitmentResponse = await fetch('/api/v1/recruitment');
      const recruitmentResult = await recruitmentResponse.json();
      if (!recruitmentResponse.ok) throw new Error(recruitmentResult.error || 'Document uploaded, but candidate details could not refresh.');
      setRecruitmentData(recruitmentResult);
      const updatedCandidate = recruitmentResult.candidates?.find((candidate: CandidateDirectoryEntry) => candidate.id === selectedCandidateDetails.id);
      if (updatedCandidate) setSelectedCandidateDetails(updatedCandidate);
    } catch (error) {
      setFeedback({
        type: 'error',
        message: error instanceof Error ? error.message : 'Could not upload candidate document.',
      });
    } finally {
      setUploadingCandidateDocument(false);
    }
  }

  async function loadAttendanceHistory(month: string, year: string) {
    try {
      const response = await fetch(`/api/v1/attendance?departmentView=true&month=${month}&year=${year}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load attendance history.');
      setDeptAttendance(data);
    } catch (error) {
      setFeedback({
        type: 'error',
        message: error instanceof Error ? error.message : 'Could not load attendance history.',
      });
    }
  }

  const handleRegisterEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      const res = await fetch('/api/v1/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newEmpData),
      });
      const data = await res.json();
      if (res.ok) {
        setCreatedInviteUrl(data.activationUrl);
        setCreatedEmployeeId(data.employee?.id || null);
        setFeedback({
          type: 'success',
          message: `Employee ${newEmpData.firstName} registered. Single-use activation link & Digital ID generated.`,
        });
        loadHRData();
      } else {
        setFeedback({ type: 'error', message: data.error || 'Failed to register employee.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'Connection error during registration.' });
    }
  };

  const handleCreateOpening = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/v1/recruitment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'createOpening', ...newOpening }),
      });
      if (res.ok) {
        setOpeningModalOpen(false);
        setFeedback({ type: 'success', message: 'Job Opening published to recruitment pipeline.' });
        loadHRData();
      }
    } catch (err) {
      console.error('Create opening error:', err);
    }
  };

  const handleAddCandidate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/v1/recruitment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'addCandidate', ...newCandidate }),
      });
      if (res.ok) {
        setCandidateModalOpen(false);
        setFeedback({ type: 'success', message: 'Candidate application added to pipeline.' });
        loadHRData();
      }
    } catch (err) {
      console.error('Add candidate error:', err);
    }
  };

  const handleScheduleInterview = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/v1/recruitment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'scheduleInterview',
          candidateId: selectedCandidateForInterview.id,
          title: interviewTitle,
          scheduledAt: interviewDate,
        }),
      });
      if (res.ok) {
        setInterviewModalOpen(false);
        setFeedback({ type: 'success', message: 'Interview scheduled and candidate stage updated.' });
        loadHRData();
      }
    } catch (err) {
      console.error('Schedule interview error:', err);
    }
  };

  const handleCandidateStatus = async (candidateId: string, status: string) => {
    try {
      const res = await fetch('/api/v1/recruitment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'updateStatus', candidateId, status }),
      });
      if (res.ok) {
        loadHRData();
      }
    } catch (err) {
      console.error('Status update error:', err);
    }
  };

  const [leaveModal, setLeaveModal] = useState<{
    request: LeaveRequestSummary;
    mode: LeaveDecisionMode;
  } | null>(null);
  const [leavePage, setLeavePage] = useState(1);
  const [candidatePage, setCandidatePage] = useState(1);
  const [rejectModalCandidate, setRejectModalCandidate] = useState<ATSCandidate | null>(null);
  const [scheduleModalCandidate, setScheduleModalCandidate] = useState<ATSCandidate | null>(null);

  const handleProcessPayroll = async () => {
    setProcessingPayroll(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/v1/payroll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'process', month: payrollMonth, year: payrollYear }),
      });
      const data = await res.json();
      if (res.ok) {
        setFeedback({ type: 'success', message: data.message });
        loadHRData();
      } else {
        setFeedback({ type: 'error', message: data.error || 'Payroll calculation failed.' });
      }
    } catch {
      setFeedback({ type: 'error', message: 'Network error processing payroll.' });
    } finally {
      setProcessingPayroll(false);
    }
  };

  const handleMarkPaid = async (periodId: string) => {
    try {
      const res = await fetch('/api/v1/payroll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'markPaid', periodId }),
      });
      if (res.ok) {
        setFeedback({ type: 'success', message: 'Payroll period marked as Paid. Reference numbers logged.' });
        loadHRData();
      }
    } catch (err) {
      console.error('Mark paid error:', err);
    }
  };

  // Extract unique departments & designations for filtering
  const hrmsDepartments = Array.from(
    new Set(employees.map((e) => e.department?.name || e.dept?.name || e.department).filter(Boolean))
  ).sort();

  const hrmsDesignations = Array.from(
    new Set(employees.map((e) => e.designation?.title || e.designation || e.role).filter(Boolean))
  ).sort();

  const filteredEmployees = employees.filter((e) => {
    const q = employeeSearch.toLowerCase().trim();
    const deptName = e.department?.name || e.dept?.name || e.department || '';
    const desigTitle = e.designation?.title || e.designation || e.role || '';

    const matchesSearch =
      !q ||
      e.fullName.toLowerCase().includes(q) ||
      e.employeeCode.toLowerCase().includes(q) ||
      (e.workEmail && e.workEmail.toLowerCase().includes(q)) ||
      deptName.toLowerCase().includes(q) ||
      desigTitle.toLowerCase().includes(q);

    const matchesDept = empDeptFilter === 'ALL' || deptName === empDeptFilter;
    const matchesDesig = empDesignationFilter === 'ALL' || desigTitle === empDesignationFilter;

    return matchesSearch && matchesDept && matchesDesig;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* 1. Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border border-slate-800 rounded-2xl p-6 text-white shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-white">HRMS & Talent Management</h1>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold uppercase bg-pink-500/20 text-pink-300 border border-pink-500/30">
              HR Administration Console
            </span>
          </div>
          <p className="text-xs text-slate-300 mt-1">
            Maa Mahamaya Enterprise • Employee Onboarding, Attendance, Leave Approvals, Payroll & Recruitment Pipeline
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              setCreatedInviteUrl(null);
              setRegisterModalOpen(true);
            }}
            className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold uppercase tracking-wider transition flex items-center gap-2 shadow-lg shadow-indigo-600/30"
          >
            <UserPlus className="w-4 h-4" />
            <span>Onboard Employee</span>
          </button>
        </div>
      </div>

      {/* Global Alerts */}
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

      {/* 2. KPI Metrics Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl">
          <span className="text-xs text-slate-400 block font-medium">Total Headcount</span>
          <span className="text-2xl font-bold text-white font-mono mt-1 block">{employees.length}</span>
          <span className="text-[10px] text-indigo-400 mt-0.5 block">Active personnel</span>
        </div>

        <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl">
          <span className="text-xs text-slate-400 block font-medium">Pending Leaves</span>
          <span className="text-2xl font-bold text-amber-400 font-mono mt-1 block">
            {pendingLeaves.filter((l) => l.status === 'Pending').length}
          </span>
          <span className="text-[10px] text-slate-500 mt-0.5 block">Awaiting HR action</span>
        </div>

        <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl">
          <span className="text-xs text-slate-400 block font-medium">Open Job Openings</span>
          <span className="text-2xl font-bold text-emerald-400 font-mono mt-1 block">
            {recruitmentData?.openings?.length || 0}
          </span>
          <span className="text-[10px] text-slate-500 mt-0.5 block">Active hiring drives</span>
        </div>

        <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl">
          <span className="text-xs text-slate-400 block font-medium">Candidate Pipeline</span>
          <span className="text-2xl font-bold text-purple-400 font-mono mt-1 block">
            {recruitmentData?.candidates?.length || 0}
          </span>
          <span className="text-[10px] text-slate-500 mt-0.5 block">Screening to Interview</span>
        </div>
      </div>

      {/* 3. Navigation Tabs */}
      <div className="flex border-b border-slate-700/60 gap-2 overflow-x-auto pb-1 text-sm font-medium">
        <button
          onClick={() => selectTab('employees')}
          className={`px-4 py-2.5 rounded-lg transition flex items-center gap-2 ${
            activeTab === 'employees' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Employee Directory</span>
        </button>

        <button
          onClick={() => selectTab('recruitment')}
          className={`px-4 py-2.5 rounded-lg transition flex items-center gap-2 ${
            activeTab === 'recruitment' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <Briefcase className="w-4 h-4" />
          <span>Recruitment Pipeline</span>
        </button>

        <button
          onClick={() => selectTab('candidates')}
          className={`px-4 py-2.5 rounded-lg transition flex items-center gap-2 ${
            activeTab === 'candidates' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Candidates & Resumes</span>
          <span className="rounded-full bg-slate-800 px-1.5 py-0.5 text-[10px] text-indigo-300">
            {recruitmentData?.candidates?.length || 0}
          </span>
        </button>

        <button
          onClick={() => selectTab('leaves')}
          className={`px-4 py-2.5 rounded-lg transition flex items-center gap-2 ${
            activeTab === 'leaves' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <CalendarCheck className="w-4 h-4" />
          <span>Leave Approvals</span>
          {pendingLeaves.filter((l) => l.status === 'Pending').length > 0 && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-amber-500 text-black font-bold">
              {pendingLeaves.filter((l) => l.status === 'Pending').length}
            </span>
          )}
        </button>

        <button
          onClick={() => selectTab('payroll')}
          className={`px-4 py-2.5 rounded-lg transition flex items-center gap-2 ${
            activeTab === 'payroll' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <DollarSign className="w-4 h-4" />
          <span>Payroll Processing</span>
        </button>

        <button
          onClick={() => selectTab('attendance')}
          className={`px-4 py-2.5 rounded-lg transition flex items-center gap-2 ${
            activeTab === 'attendance' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>Attendance Oversight</span>
        </button>
      </div>

      {/* 4. Tab Views */}

      {/* TAB 1: EMPLOYEE DIRECTORY */}
      {activeTab === 'employees' && (
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-slate-900/60 border border-slate-800 p-3.5 rounded-xl">
            {/* Search Input */}
            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search by name, ID, email, designation..."
                value={employeeSearch}
                onChange={(e) => setEmployeeSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {employeeSearch && (
                <button
                  onClick={() => setEmployeeSearch('')}
                  className="absolute right-3 top-2 text-slate-400 hover:text-white text-xs"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Department & Designation Dropdown Filters */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-semibold text-slate-400">Filter:</span>

              {/* Department Dropdown */}
              <select
                value={empDeptFilter}
                onChange={(e) => setEmpDeptFilter(e.target.value)}
                className="h-8 rounded-lg border border-slate-700 bg-slate-950 px-2.5 text-xs text-slate-200 font-medium focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
              >
                <option value="ALL">All Departments</option>
                {hrmsDepartments.map((dept: any) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>

              {/* Designation Dropdown */}
              <select
                value={empDesignationFilter}
                onChange={(e) => setEmpDesignationFilter(e.target.value)}
                className="h-8 rounded-lg border border-slate-700 bg-slate-950 px-2.5 text-xs text-slate-200 font-medium focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
              >
                <option value="ALL">All Designations</option>
                {hrmsDesignations.map((desig: any) => (
                  <option key={desig} value={desig}>
                    {desig}
                  </option>
                ))}
              </select>

              {(employeeSearch || empDeptFilter !== 'ALL' || empDesignationFilter !== 'ALL') && (
                <button
                  onClick={() => {
                    setEmployeeSearch('');
                    setEmpDeptFilter('ALL');
                    setEmpDesignationFilter('ALL');
                  }}
                  className="text-[11px] font-semibold text-rose-400 hover:underline px-1"
                >
                  Reset
                </button>
              )}

              <span className="text-xs text-slate-400 ml-1">
                Showing <strong className="text-white">{filteredEmployees.length}</strong> of {employees.length}
              </span>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-lg">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950 text-slate-400 uppercase font-mono border-b border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Employee</th>
                    <th className="py-3 px-4">Employee ID</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4">Joined & Service</th>
                    <th className="py-3 px-4">Shift / Site</th>
                    <th className="py-3 px-4">Account Status</th>
                    <th className="py-3 px-4">Gross Salary</th>
                    <th className="py-3 px-4 text-right">Profile</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-300">
                  {filteredEmployees.map((emp) => (
                    <tr key={emp.id} className="hover:bg-slate-800/40">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-white">{emp.fullName}</div>
                        <div className="text-[11px] text-slate-400 font-mono">{emp.workEmail}</div>
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-indigo-400">{emp.employeeCode}</td>
                      <td className="py-3 px-4 text-slate-300">
                        <div>{emp.dept?.name || emp.department || 'Production'}</div>
                        <div className="text-[10px] text-slate-400">{emp.designation?.title || emp.role || 'Staff'}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-slate-200">{emp.joiningDateFormatted || '—'}</div>
                        {emp.serviceDuration && (
                          <div className="text-[10px] font-semibold text-emerald-400" title={emp.serviceDuration.label}>
                            {emp.serviceDuration.shortLabel}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-400">
                        <div>{emp.shift?.name || 'General Shift'}</div>
                        {emp.siteLocation && <div className="text-[10px] text-sky-400">{emp.siteLocation.code}</div>}
                      </td>
                      <td className="py-3 px-4">
                        {emp.user?.lastLoginAt ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                            Active
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                            Pending Activation
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-white">
                        {typeof emp.grossSalary === 'number' || typeof emp.salary === 'number'
                          ? `₹${(emp.grossSalary || emp.salary || 0).toLocaleString()}`
                          : 'Restricted'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Link
                          href={`/app/employees/${emp.id}`}
                          className="inline-flex items-center gap-1 rounded bg-indigo-600/20 border border-indigo-500/30 px-2.5 py-1 text-[10px] font-semibold text-indigo-300 hover:bg-indigo-600 hover:text-white transition"
                        >
                          <ExternalLink className="h-3 w-3" /> Profile / ID
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              totalItems={pendingLeaves.length}
              pageSize={10}
              currentPage={leavePage}
              onPageChange={setLeavePage}
            />
          </div>
        </div>
      )}

      {/* TAB 2: RECRUITMENT PIPELINE */}
      {activeTab === 'recruitment' && (
        <div className="space-y-8">
          {/* Active Job Openings */}
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-lg font-bold text-white">Published Job Openings</h3>
                <p className="text-xs text-slate-400">Current factory & administrative vacancies</p>
              </div>
              <button
                onClick={() => setOpeningModalOpen(true)}
                className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Post Job Opening
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {recruitmentData?.openings?.map((op: any) => (
                <div key={op.id} className="p-5 bg-slate-900 border border-slate-800 rounded-xl space-y-3">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-indigo-400 font-bold">{op.code || 'MMA-JOB'}</span>
                    <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400">{op.status}</span>
                  </div>
                  <h4 className="font-bold text-white text-base">{op.title}</h4>
                  <p className="text-xs text-slate-400 line-clamp-2">{op.description}</p>
                  <div className="pt-3 border-t border-slate-800 flex justify-between text-[11px] text-slate-400">
                    <span>Vacancies: <strong>{op.vacancies}</strong></span>
                    <span>Applied: <strong>{op._count?.candidates || 0}</strong></span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Real DB Recruitment Metrics */}
          {recruitmentData?.metrics && (
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
              {[
                { label: 'Total Applications', value: recruitmentData.metrics.totalApplications },
                { label: 'Submitted', value: recruitmentData.metrics.submitted },
                { label: 'Under Review', value: recruitmentData.metrics.underReview },
                { label: 'Shortlisted', value: recruitmentData.metrics.shortlisted },
                { label: 'Interviews', value: recruitmentData.metrics.interviewScheduled },
                { label: 'Selected / Offers', value: (recruitmentData.metrics.selected || 0) + (recruitmentData.metrics.offerSent || 0) },
              ].map((m) => (
                <div key={m.label} className="rounded-xl border border-slate-800 bg-slate-900/80 p-3">
                  <div className="text-[10px] uppercase text-slate-400 font-semibold">{m.label}</div>
                  <div className="text-xl font-bold text-white mt-0.5">{m.value ?? 0}</div>
                </div>
              ))}
            </div>
          )}

          {/* Candidate Pipeline Kanban */}
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-lg font-bold text-white">Candidate Applications Pipeline</h3>
                <p className="text-xs text-slate-400">End-to-end ATS stages with traceable history &amp; notifications</p>
              </div>
              <button
                onClick={() => setCandidateModalOpen(true)}
                className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-indigo-300 border border-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Add Candidate Application
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-4">
              {['Application Submitted', 'Under Review', 'Shortlisted', 'Interview Scheduled', 'Selected', 'Offer Sent', 'Hired', 'On Hold', 'Rejected'].map((col) => {
                const candidatesInCol =
                  recruitmentData?.candidates?.filter((c: any) => {
                    if (col === 'Application Submitted') return ['Application Submitted', 'Submitted', 'Applied'].includes(c.status);
                    if (col === 'Under Review') return ['Under Review', 'Screening'].includes(c.status);
                    if (col === 'Interview Scheduled') return ['Interview Scheduled', 'Interview Rescheduled', 'InterviewScheduled'].includes(c.status);
                    return c.status === col;
                  }) || [];
                return (
                  <div key={col} className="bg-slate-900/60 border border-slate-800 rounded-xl p-3 flex flex-col">
                    <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-800">
                      <span className="text-[11px] font-bold text-slate-300 uppercase tracking-wider font-mono">
                        {col}
                      </span>
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-indigo-400">
                        {candidatesInCol.length}
                      </span>
                    </div>

                    <div className="space-y-2.5 flex-1">
                      {candidatesInCol.map((c: any) => (
                        <div
                          key={c.id}
                          className="p-3 bg-slate-900 border border-slate-800 rounded-lg text-xs space-y-2 shadow"
                        >
                          <div className="font-bold text-white">{c.fullName}</div>
                          <div className="text-[11px] text-slate-400">{c.jobOpening?.title || 'General Application'}</div>
                          <div className="text-[10px] text-slate-500 font-mono">Exp: {c.experienceYears}y</div>

                          <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2">
                            <button
                              onClick={() => setSelectedCandidateDetails(c)}
                              className="inline-flex items-center gap-1 text-[10px] text-indigo-300 hover:text-white font-semibold"
                            >
                              <Eye className="h-3 w-3" /> Open ATS
                            </button>
                            {col === 'Application Submitted' && (
                              <button
                                onClick={() => handleCandidateStatus(c.id, 'Under Review')}
                                className="text-[10px] text-indigo-400 hover:underline"
                              >
                                Review →
                              </button>
                            )}
                            {col === 'Under Review' && (
                              <button
                                onClick={() => handleCandidateStatus(c.id, 'Shortlisted')}
                                className="text-[10px] text-indigo-400 hover:underline"
                              >
                                Shortlist →
                              </button>
                            )}
                            {col === 'Shortlisted' && (
                              <button
                                onClick={() => setScheduleModalCandidate(c)}
                                className="text-[10px] text-purple-400 hover:underline"
                              >
                                Schedule →
                              </button>
                            )}
                          </div>
                        </div>
                      ))}

                      {candidatesInCol.length === 0 && (
                        <div className="text-center py-4 text-slate-600 text-[11px]">No candidates</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'candidates' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h3 className="text-lg font-bold text-white">Candidate Directory & Documents</h3>
              <p className="mt-1 max-w-3xl text-xs leading-relaxed text-slate-400">
                Job cards show aggregate application counts only. Candidate names, contact details, interview records and documents are available in this authenticated HR workspace; the system does not email applicant identities or resumes.
              </p>
            </div>
            <button
              onClick={() => setCandidateModalOpen(true)}
              className="inline-flex items-center gap-2 self-start rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              <Plus className="h-4 w-4" /> Add Candidate
            </button>
          </div>

          <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900 p-4 sm:flex-row">
            <label className="flex-1">
              <span className="sr-only">Search candidates</span>
              <input
                type="search"
                value={candidateSearch}
                onChange={(event) => setCandidateSearch(event.target.value)}
                placeholder="Search name, email, phone, application ID or job title"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-500"
              />
            </label>
            <label>
              <span className="sr-only">Filter by application status</span>
              <select
                aria-label="Filter by application status"
                value={candidateStatusFilter}
                onChange={(event) => {
                  setCandidateStatusFilter(event.target.value);
                  setCandidatePage(1);
                }}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white sm:w-56"
              >
                {['All', ...RECRUITMENT_STAGES].map((status) => (
                  <option key={status} value={status}>{status}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="border-b border-slate-800 bg-slate-950 text-slate-400">
                <tr>
                  <th className="px-4 py-3">Candidate / Application ID</th>
                  <th className="px-4 py-3">Job Opening</th>
                  <th className="px-4 py-3">Experience</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Documents</th>
                  <th className="px-4 py-3 text-right">Profile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-300">
                {filteredCandidates.slice((candidatePage - 1) * 10, candidatePage * 10).map((candidate: any) => (
                  <tr key={candidate.id} className="hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-white">{candidate.fullName}</div>
                      <div className="mt-1 font-mono text-[10px] text-slate-500">{candidate.id}</div>
                    </td>
                    <td className="px-4 py-3">{candidate.jobOpening?.title || 'General Application'}</td>
                    <td className="px-4 py-3">{candidate.experienceYears} years</td>
                    <td className="px-4 py-3">{candidate.status === 'InterviewScheduled' ? 'Interview Scheduled' : candidate.status}</td>
                    <td className="px-4 py-3">{candidate.documents?.length || 0}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => setSelectedCandidateDetails(candidate)}
                        className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-2.5 py-1.5 font-semibold text-white hover:bg-indigo-500"
                      >
                        <Eye className="h-3 w-3" /> View Details
                      </button>
                    </td>
                  </tr>
                ))}
                {filteredCandidates.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                      {recruitmentData?.candidates?.length ? 'No candidates match the selected search and status.' : 'No candidate applications are recorded yet.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            <Pagination
              totalItems={filteredCandidates.length}
              pageSize={10}
              currentPage={candidatePage}
              onPageChange={setCandidatePage}
            />
          </div>
        </div>
      )}

      {/* TAB 3: LEAVE APPROVALS */}
      {activeTab === 'leaves' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-bold text-white">Pending Leave Applications</h3>
            <span className="text-xs text-slate-400">{pendingLeaves.length} applications recorded</span>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-lg">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950 text-slate-400 uppercase font-mono border-b border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Applicant</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4">Leave Type</th>
                    <th className="py-3 px-4">Dates</th>
                    <th className="py-3 px-4">Days</th>
                    <th className="py-3 px-4">Reason</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-300">
                  {pendingLeaves.slice((leavePage - 1) * 10, leavePage * 10).map((req) => (
                    <tr key={req.id} className="hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-semibold text-white">{req.employee?.fullName}</td>
                      <td className="py-3 px-4 text-slate-400">{req.employee?.dept?.name || 'Production'}</td>
                      <td className="py-3 px-4 font-mono text-indigo-400">{req.leaveType?.name}</td>
                      <td className="py-3 px-4 font-mono">
                        {new Date(req.startDate).toLocaleDateString()} → {new Date(req.endDate).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-white">
                        {req.status === 'Partially Approved' && req.approvedDays != null
                          ? `${req.approvedDays} / ${req.totalDays} d`
                          : `${req.totalDays} d`}
                      </td>
                      <td className="py-3 px-4 max-w-xs truncate text-slate-400" title={req.decisionReason || req.reason}>
                        {req.decisionReason ? `${req.reason} (${req.decisionReason})` : req.reason}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                            req.status === 'Approved'
                              ? 'bg-emerald-500/10 text-emerald-400'
                              : req.status === 'Partially Approved'
                                ? 'bg-amber-500/10 text-amber-400'
                                : req.status === 'Rejected'
                                  ? 'bg-rose-500/10 text-rose-400'
                                  : req.status === 'Cancelled' || req.status === 'Withdrawn'
                                    ? 'bg-slate-700/40 text-slate-400'
                                    : 'bg-sky-500/10 text-sky-400'
                          }`}
                        >
                          {req.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {req.status === 'Pending' ? (
                          <div className="flex justify-end gap-1.5">
                            <button
                              onClick={() => setLeaveModal({ request: req, mode: 'Approved' })}
                              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-[11px] font-semibold"
                            >
                              Approve Full
                            </button>
                            <button
                              onClick={() => setLeaveModal({ request: req, mode: 'Partially Approved' })}
                              className="px-2.5 py-1 bg-amber-600 hover:bg-amber-500 text-white rounded text-[11px] font-semibold"
                            >
                              Partial
                            </button>
                            <button
                              onClick={() => setLeaveModal({ request: req, mode: 'Rejected' })}
                              className="px-2.5 py-1 bg-rose-600 hover:bg-rose-500 text-white rounded text-[11px] font-semibold"
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="text-slate-500 text-[11px] italic">Processed</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {pendingLeaves.length === 0 && (
                    <tr>
                      <td colSpan={8} className="text-center py-8 text-slate-500">
                        No pending leave requests awaiting approval.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <Pagination
              totalItems={pendingLeaves.length}
              pageSize={10}
              currentPage={leavePage}
              onPageChange={setLeavePage}
            />
          </div>
          {leaveModal && (
            <LeaveDecisionModal
              request={leaveModal.request}
              mode={leaveModal.mode}
              onClose={() => setLeaveModal(null)}
              onSuccess={(message) => {
                setFeedback({ type: 'success', message });
                loadHRData();
              }}
            />
          )}
        </div>
      )}

      {/* TAB 4: PAYROLL PROCESSING */}
      {activeTab === 'payroll' && (
        <div className="space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-bold text-white">Monthly Enterprise Payroll Generator</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Calculates Basic, HRA, statutory PF (12%), ESI (0.75%), PT (₹200) and TDS across all active staff.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <select
                value={payrollMonth}
                onChange={(e) => setPayrollMonth(e.target.value)}
                className="px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-xs text-white"
              >
                {Array.from({ length: 12 }, (_, i) => (
                  <option key={i + 1} value={i + 1}>
                    {new Date(2000, i, 1).toLocaleString('en-IN', { month: 'long' })}
                  </option>
                ))}
              </select>

              <select
                value={payrollYear}
                onChange={(e) => setPayrollYear(e.target.value)}
                className="px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-xs text-white font-mono"
              >
                {Array.from({ length: 10 }, (_, index) => {
                  const year = new Date().getFullYear() - index;
                  return <option key={year} value={year}>{year}</option>;
                })}
              </select>

              <button
                onClick={handleProcessPayroll}
                disabled={processingPayroll}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold uppercase tracking-wider transition shadow-md shadow-emerald-600/30 disabled:opacity-50 flex items-center gap-2"
              >
                {processingPayroll ? <Loader2 className="w-4 h-4 animate-spin" /> : <DollarSign className="w-4 h-4" />}
                <span>Calculate & Generate</span>
              </button>
            </div>
          </div>

          {/* Processed Periods Overview */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-lg">
            <div className="p-4 border-b border-slate-800 flex justify-between items-center">
              <h4 className="font-bold text-white text-sm">Processed Payroll Cycles</h4>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950 text-slate-400 uppercase font-mono border-b border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Cycle</th>
                    <th className="py-3 px-4">Total Gross</th>
                    <th className="py-3 px-4">Statutory Deductions</th>
                    <th className="py-3 px-4">Net Disbursed</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-300">
                  {payrollData?.periods?.map((per: any) => (
                    <tr key={per.id} className="hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-mono font-bold text-white">
                        {new Date(per.year, per.month - 1, 1).toLocaleString('en-IN', { month: 'long' })} {per.year}
                      </td>
                      <td className="py-3 px-4 font-mono">₹{per.totalGross?.toLocaleString()}</td>
                      <td className="py-3 px-4 font-mono text-rose-400">-₹{per.totalDeductions?.toLocaleString()}</td>
                      <td className="py-3 px-4 font-mono font-bold text-emerald-400">₹{per.totalNet?.toLocaleString()}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                            per.status === 'Paid'
                              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                              : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                          }`}
                        >
                          {per.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => setSelectedPayrollPeriod(selectedPayrollPeriod === per.id ? null : per.id)}
                            className="px-3 py-1 bg-slate-800 hover:bg-indigo-600 text-white rounded text-xs font-semibold"
                          >
                            {selectedPayrollPeriod === per.id ? 'Hide Payslips' : 'View Payslips'}
                          </button>
                          {per.status !== 'Paid' && (
                            <button
                              onClick={() => handleMarkPaid(per.id)}
                              className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-xs font-semibold"
                            >
                              Mark Disbursed
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {selectedPayrollPeriod && payrollData?.periods?.find((period: any) => period.id === selectedPayrollPeriod) && (
                    <tr>
                      <td colSpan={6} className="p-0">
                        <div className="p-4 bg-slate-950/70">
                          <h5 className="mb-3 text-xs font-bold text-white">Monthly Employee Payslips</h5>
                          <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                              <thead className="text-slate-400">
                                <tr>
                                  <th className="p-2">Employee</th>
                                  <th className="p-2">Gross</th>
                                  <th className="p-2">Deductions</th>
                                  <th className="p-2">Net</th>
                                  <th className="p-2">Payment</th>
                                  <th className="p-2 text-right">Download</th>
                                </tr>
                              </thead>
                              <tbody>
                                {payrollData.payslips
                                  .filter((slip: any) => {
                                    const period = payrollData.periods.find((entry: any) => entry.id === selectedPayrollPeriod);
                                    return slip.month === period.month && slip.year === period.year;
                                  })
                                  .map((slip: any) => (
                                    <tr key={slip.id} className="border-t border-slate-800">
                                      <td className="p-2 text-white">
                                        {slip.employee?.fullName} <span className="text-slate-500">{slip.employee?.employeeCode}</span>
                                      </td>
                                      <td className="p-2">₹{slip.grossEarnings?.toLocaleString()}</td>
                                      <td className="p-2 text-rose-400">₹{slip.totalDeductions?.toLocaleString()}</td>
                                      <td className="p-2 font-semibold text-emerald-400">₹{slip.netSalary?.toLocaleString()}</td>
                                      <td className="p-2">{slip.paymentStatus}</td>
                                      <td className="p-2 text-right">
                                        <button
                                          onClick={() => {
                                            try {
                                              printPayslip(slip);
                                            } catch (error) {
                                              setFeedback({
                                                type: 'error',
                                                message: error instanceof Error ? error.message : 'Could not print payslip.',
                                              });
                                            }
                                          }}
                                          className="rounded bg-indigo-600 px-2.5 py-1 text-white hover:bg-indigo-500"
                                          aria-label={`Print payslip for ${slip.employee?.fullName}`}
                                        >
                                          Print / Save PDF
                                        </button>
                                      </td>
                                    </tr>
                                  ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                  {(!payrollData?.periods || payrollData.periods.length === 0) && (
                    <tr>
                      <td colSpan={6} className="text-center py-8 text-slate-500">
                        No payroll periods processed yet. Click &quot;Calculate & Generate&quot; above to run payroll.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <Pagination
              totalItems={pendingLeaves.length}
              pageSize={10}
              currentPage={leavePage}
              onPageChange={setLeavePage}
            />
          </div>
        </div>
      )}

      {/* TAB 5: ATTENDANCE OVERSIGHT */}
      {activeTab === 'attendance' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 className="text-lg font-bold text-white">
              Plant Attendance History — {new Date(Number(attendanceHistoryYear), Number(attendanceHistoryMonth) - 1, 1).toLocaleString('en-IN', { month: 'long', year: 'numeric' })}
            </h3>
            <div className="flex items-center gap-2">
              <select
                aria-label="Attendance month"
                value={attendanceHistoryMonth}
                onChange={(event) => {
                  setAttendanceHistoryMonth(event.target.value);
                  void loadAttendanceHistory(event.target.value, attendanceHistoryYear);
                }}
                className="px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-xs text-white"
              >
                {Array.from({ length: 12 }, (_, index) => (
                  <option key={index + 1} value={index + 1}>
                    {new Date(2000, index, 1).toLocaleString('en-IN', { month: 'long' })}
                  </option>
                ))}
              </select>
              <select
                aria-label="Attendance year"
                value={attendanceHistoryYear}
                onChange={(event) => {
                  setAttendanceHistoryYear(event.target.value);
                  void loadAttendanceHistory(attendanceHistoryMonth, event.target.value);
                }}
                className="px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-xs text-white"
              >
                {Array.from({ length: 10 }, (_, index) => {
                  const year = new Date().getFullYear() - index;
                  return <option key={year} value={year}>{year}</option>;
                })}
              </select>
              <span className="text-xs text-slate-400">{deptAttendance?.todayList?.length || 0} records</span>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-lg">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950 text-slate-400 uppercase font-mono border-b border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Employee</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4">Clock In</th>
                    <th className="py-3 px-4">Clock Out</th>
                    <th className="py-3 px-4">Duration</th>
                    <th className="py-3 px-4">Status & Verification</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-300">
                  {deptAttendance?.todayList?.map((att: any) => (
                    <tr key={att.id} className="hover:bg-slate-800/40">
                      <td className="py-3 px-4">
                        <span className="font-semibold text-white block">{att.employee?.fullName}</span>
                        <span className="text-[10px] text-indigo-400 font-mono">{att.employee?.employeeCode}</span>
                      </td>
                      <td className="py-3 px-4 text-slate-400">{att.employee?.dept?.name || 'Production'}</td>
                      <td className="py-3 px-4 font-mono text-emerald-400">
                        {att.clockIn ? new Date(att.clockIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-300">
                        {att.clockOut ? new Date(att.clockOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'In Shift'}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-white">{att.workingHours || 0} hrs</td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1.5 items-center">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                              att.status === 'Flagged'
                                ? 'bg-amber-500/15 text-amber-300'
                                : 'bg-emerald-500/10 text-emerald-400'
                            }`}
                          >
                            {att.status}
                          </span>
                          {att.verificationStatus && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-800 text-slate-200 border border-slate-700">
                              {att.verificationStatus}
                            </span>
                          )}
                        </div>
                        {att.verificationReason && (
                          <div className="text-[10px] text-slate-400 mt-1">{att.verificationReason}</div>
                        )}
                      </td>
                    </tr>
                  ))}
                  {(!deptAttendance?.todayList || deptAttendance.todayList.length === 0) && (
                    <tr>
                      <td colSpan={6} className="text-center py-8 text-slate-500">
                        No attendance records for this period. Select another month to view earlier history.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <Pagination
              totalItems={pendingLeaves.length}
              pageSize={10}
              currentPage={leavePage}
              onPageChange={setLeavePage}
            />
          </div>

          <AttendanceCorrectionPanel
            corrections={deptAttendance?.corrections || []}
            auditLogs={deptAttendance?.auditLogs || []}
            canApproveCorrections={true}
            onRefresh={() => loadAttendanceHistory(attendanceHistoryMonth, attendanceHistoryYear)}
          />

          <div className="pt-4 border-t border-slate-800">
            <SiteLocationManager />
          </div>
        </div>
      )}

      {/* MODAL: ONBOARD EMPLOYEE */}
      {registerModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center pb-2 border-b border-slate-800">
              <div>
                <h3 className="text-lg font-bold text-white">Register & Onboard Employee</h3>
                <p className="text-xs text-slate-400">Creates Employee record, User account & activation invite</p>
              </div>
              <button onClick={() => setRegisterModalOpen(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            {createdInviteUrl ? (
              <div className="p-5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl space-y-3">
                <div className="flex items-center gap-2 text-emerald-300 font-bold text-sm">
                  <CheckCircle2 className="w-5 h-5" /> Account Invitation Created!
                </div>
                <p className="text-xs text-slate-300">
                  The linked User account has been provisioned. In this local demonstration environment, copy the single-use activation link below to simulate the employee setting their password:
                </p>
                <div className="p-3 bg-slate-950 border border-slate-800 rounded-lg flex items-center justify-between text-xs font-mono text-indigo-300 break-all">
                  <span>{createdInviteUrl}</span>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(window.location.origin + createdInviteUrl);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    }}
                    className="ml-2 px-2.5 py-1 bg-indigo-600 text-white rounded text-[11px] shrink-0 flex items-center gap-1"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied' : 'Copy Link'}
                  </button>
                </div>
                <div className="pt-2 flex justify-between items-center">
                  {createdEmployeeId ? (
                    <Link
                      href={`/app/employees/${createdEmployeeId}#documents`}
                      className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-sky-300 border border-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1.5"
                    >
                      <FileText className="w-3.5 h-3.5" /> Open Profile & Document Vault
                    </Link>
                  ) : <span />}
                  <button
                    onClick={() => setRegisterModalOpen(false)}
                    className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-xs font-semibold"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleRegisterEmployee} className="space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-400 font-semibold mb-1">First Name</label>
                    <input
                      required
                      type="text"
                      placeholder="e.g. Ramesh"
                      value={newEmpData.firstName}
                      onChange={(e) => setNewEmpData({ ...newEmpData, firstName: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 font-semibold mb-1">Last Name</label>
                    <input
                      required
                      type="text"
                      placeholder="e.g. Verma"
                      value={newEmpData.lastName}
                      onChange={(e) => setNewEmpData({ ...newEmpData, lastName: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-400 font-semibold mb-1">Work Email</label>
                    <input
                      required
                      type="email"
                      placeholder="ramesh@maamahamaya.demo"
                      value={newEmpData.workEmail}
                      onChange={(e) => setNewEmpData({ ...newEmpData, workEmail: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 font-semibold mb-1">Phone Number</label>
                    <input
                      type="tel"
                      placeholder="+91 98765 43210"
                      value={newEmpData.phone}
                      onChange={(e) => setNewEmpData({ ...newEmpData, phone: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-400 font-semibold mb-1">Department</label>
                    <select
                      value={newEmpData.department}
                      onChange={(e) => setNewEmpData({ ...newEmpData, department: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                    >
                      <option value="Production">Production</option>
                      <option value="Maintenance">Maintenance</option>
                      <option value="Inventory">Inventory</option>
                      <option value="Quality">Quality & Inspection</option>
                      <option value="Human Resources">Human Resources</option>
                      <option value="Finance">Finance</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-400 font-semibold mb-1">System Role</label>
                    <select
                      value={newEmpData.role}
                      onChange={(e) => setNewEmpData({ ...newEmpData, role: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                    >
                      <option value="Employee">Employee</option>
                      <option value="Supervisor">Supervisor</option>
                      <option value="Department Manager">Department Manager</option>
                      <option value="HR Admin">HR Admin</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-slate-400 font-semibold mb-1">Joining Date *</label>
                    <input
                      required
                      type="date"
                      value={newEmpData.joiningDate}
                      onChange={(e) => setNewEmpData({ ...newEmpData, joiningDate: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 font-semibold mb-1">Employment Type</label>
                    <select
                      value={newEmpData.employmentType}
                      onChange={(e) => setNewEmpData({ ...newEmpData, employmentType: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                    >
                      <option value="FullTime">FullTime</option>
                      <option value="Contract">Contract</option>
                      <option value="Probation">Probation</option>
                      <option value="Intern">Intern</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-400 font-semibold mb-1">Assigned Site</label>
                    <select
                      value={newEmpData.siteLocationId}
                      onChange={(e) => setNewEmpData({ ...newEmpData, siteLocationId: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                    >
                      <option value="">Default Active Site</option>
                      {sites.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.code})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-800">
                  <div>
                    <label className="block text-slate-400 font-semibold mb-1">Basic Salary (₹)</label>
                    <input
                      type="number"
                      value={newEmpData.basicSalary}
                      onChange={(e) => setNewEmpData({ ...newEmpData, basicSalary: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 font-semibold mb-1">HRA (₹)</label>
                    <input
                      type="number"
                      value={newEmpData.hra}
                      onChange={(e) => setNewEmpData({ ...newEmpData, hra: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white font-mono"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setRegisterModalOpen(false)}
                    className="px-4 py-2 bg-slate-800 text-slate-300 rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-lg shadow-md transition"
                  >
                    Register & Generate Invite
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* MODAL: POST JOB OPENING */}
      {openingModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold text-white">Create Job Opening</h3>
              <button onClick={() => setOpeningModalOpen(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>
            <form onSubmit={handleCreateOpening} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-400 font-semibold mb-1">Job Title</label>
                <input
                  required
                  type="text"
                  placeholder="e.g. Senior CNC Lathe Operator"
                  value={newOpening.title}
                  onChange={(e) => setNewOpening({ ...newOpening, title: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 font-semibold mb-1">Vacancies</label>
                  <input
                    type="number"
                    value={newOpening.vacancies}
                    onChange={(e) => setNewOpening({ ...newOpening, vacancies: parseInt(e.target.value) || 1 })}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 font-semibold mb-1">Experience (Years)</label>
                  <input
                    type="number"
                    value={newOpening.experienceYears}
                    onChange={(e) => setNewOpening({ ...newOpening, experienceYears: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-slate-400 font-semibold mb-1">Role Description</label>
                <textarea
                  required
                  rows={3}
                  value={newOpening.description}
                  onChange={(e) => setNewOpening({ ...newOpening, description: e.target.value })}
                  placeholder="Responsibilities, machine operations, shifts..."
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setOpeningModalOpen(false)} className="px-4 py-2 bg-slate-800 text-slate-300 rounded">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-indigo-600 text-white font-semibold rounded">Publish Vacancy</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedCandidateDetails && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setSelectedCandidateDetails(null);
        }}>
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="candidate-details-title"
            className="h-full w-full max-w-2xl overflow-y-auto border-l border-slate-700 bg-slate-950 p-5 shadow-2xl sm:p-7"
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-wider text-indigo-400">Candidate application</p>
                <h2 id="candidate-details-title" className="mt-1 text-xl font-bold text-white">{selectedCandidateDetails.fullName}</h2>
                <p className="mt-1 break-all font-mono text-[10px] text-slate-500">{selectedCandidateDetails.id}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCandidateDetails(null)}
                aria-label="Close candidate details"
                className="rounded-lg px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[
                ['Email', selectedCandidateDetails.email],
                ['Phone', selectedCandidateDetails.phone],
                ['Applied for', selectedCandidateDetails.jobOpening?.title || 'General Application'],
                ['Status', selectedCandidateDetails.status === 'InterviewScheduled' ? 'Interview Scheduled' : selectedCandidateDetails.status],
                ['Experience', `${selectedCandidateDetails.experienceYears || 0} years`],
                ['Current company', selectedCandidateDetails.currentCompany || 'Not provided'],
                ['Current designation', selectedCandidateDetails.currentDesignation || 'Not provided'],
                ['Expected salary', selectedCandidateDetails.expectedSalary ? `₹${Number(selectedCandidateDetails.expectedSalary).toLocaleString('en-IN')}` : 'Not provided'],
                ['Applied on', selectedCandidateDetails.appliedAt ? new Date(selectedCandidateDetails.appliedAt).toLocaleString('en-IN') : '—'],
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg border border-slate-800 bg-slate-900 p-3">
                  <div className="text-[10px] uppercase tracking-wide text-slate-500">{label}</div>
                  <div className="mt-1 break-words text-xs font-medium text-slate-200">{value}</div>
                </div>
              ))}
            </div>

            <div className="mt-5 rounded-xl border border-slate-800 bg-slate-900 p-4">
              <h3 className="text-sm font-bold text-white">Application notes</h3>
              <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-slate-400">
                {selectedCandidateDetails.notes || 'No application notes have been recorded.'}
              </p>
            </div>

            <div className="mt-5 rounded-xl border border-slate-800 bg-slate-900 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-white">Resume & candidate documents</h3>
                  <p className="mt-1 text-[10px] text-slate-500">Private company storage • PDFs up to 10 MB • every access is audit logged</p>
                </div>
                <span className="rounded-full bg-slate-800 px-2 py-1 text-[10px] text-slate-300">
                  {selectedCandidateDetails.documents?.length || 0} file(s)
                </span>
              </div>

              <div className="mt-3 space-y-2">
                {(selectedCandidateDetails.documents || []).map((document: any) => (
                  <div key={document.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950 p-3">
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-slate-200">{document.originalName}</div>
                      <div className="mt-1 text-[10px] text-slate-500">
                        {document.documentType === 'Resume' ? 'Resume' : 'Supporting document'} · {(document.sizeBytes / 1024).toFixed(0)} KB · {new Date(document.createdAt).toLocaleDateString('en-IN')}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <a
                        href={`/api/v1/recruitment/documents/${document.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-md border border-slate-700 px-2.5 py-1.5 text-[10px] font-semibold text-indigo-300 hover:bg-slate-800"
                      >
                        <Eye className="h-3 w-3" /> View
                      </a>
                      <a
                        href={`/api/v1/recruitment/documents/${document.id}?download=1`}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-700 px-2.5 py-1.5 text-[10px] font-semibold text-slate-300 hover:bg-slate-800"
                      >
                        <Download className="h-3 w-3" /> Download
                      </a>
                    </div>
                  </div>
                ))}
                {(!selectedCandidateDetails.documents || selectedCandidateDetails.documents.length === 0) && (
                  <p className="rounded-lg border border-dashed border-slate-700 p-4 text-center text-xs text-slate-500">
                    No resume or supporting documents uploaded for this candidate.
                  </p>
                )}
              </div>

              <form onSubmit={handleUploadCandidateDocument} className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto_auto]">
                <label className="flex min-w-0 items-center gap-2 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-[10px] text-slate-300">
                  <FileUp className="h-4 w-4 shrink-0 text-indigo-400" />
                  <span className="sr-only">Select PDF candidate document</span>
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={(event) => setCandidateDocumentFile(event.target.files?.[0] || null)}
                    className="min-w-0 w-full text-[10px] file:mr-2 file:rounded file:border-0 file:bg-slate-800 file:px-2 file:py-1 file:text-[10px] file:text-slate-200"
                  />
                </label>
                <label>
                  <span className="sr-only">Document type</span>
                  <select
                    aria-label="Document type"
                    value={candidateDocumentType}
                    onChange={(event) => setCandidateDocumentType(event.target.value as 'Resume' | 'Supporting')}
                    className="h-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  >
                    <option value="Resume">Resume</option>
                    <option value="Supporting">Supporting document</option>
                  </select>
                </label>
                <button
                  type="submit"
                  disabled={uploadingCandidateDocument || !candidateDocumentFile}
                  className="inline-flex items-center justify-center gap-1 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {uploadingCandidateDocument ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileUp className="h-3.5 w-3.5" />}
                  Upload PDF
                </button>
              </form>
            </div>

            <div className="mt-5 rounded-xl border border-slate-800 bg-slate-900 p-4">
              <h3 className="text-sm font-bold text-white">Interview history</h3>
              <div className="mt-3 space-y-2">
                {(selectedCandidateDetails.interviews || []).map((interview: any) => (
                  <div key={interview.id} className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-200">{interview.title}</span>
                      <span className="text-[10px] text-slate-500">{new Date(interview.scheduledAt).toLocaleString('en-IN')}</span>
                    </div>
                    <div className="mt-1 text-[10px] text-slate-400">
                      {interview.status} · Interviewer: {interview.interviewer?.fullName || 'Not assigned'}
                      {interview.rating ? ` · Rating: ${interview.rating}/5` : ''}
                    </div>
                    {interview.feedback && <p className="mt-2 whitespace-pre-wrap text-xs text-slate-400">{interview.feedback}</p>}
                  </div>
                ))}
                {(!selectedCandidateDetails.interviews || selectedCandidateDetails.interviews.length === 0) && (
                  <p className="text-xs text-slate-500">No interviews scheduled yet.</p>
                )}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* MODAL: ADD CANDIDATE */}
      {candidateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold text-white">Register Candidate Application</h3>
              <button onClick={() => setCandidateModalOpen(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>
            <form onSubmit={handleAddCandidate} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-400 font-semibold mb-1">Job Opening</label>
                <select
                  value={newCandidate.jobOpeningId}
                  onChange={(e) => setNewCandidate({ ...newCandidate, jobOpeningId: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                >
                  <option value="">General Application</option>
                  {recruitmentData?.openings?.map((op: any) => (
                    <option key={op.id} value={op.id}>{op.title} ({op.code})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-slate-400 font-semibold mb-1">Full Name</label>
                <input
                  required
                  type="text"
                  placeholder="e.g. Vikas Sharma"
                  value={newCandidate.fullName}
                  onChange={(e) => setNewCandidate({ ...newCandidate, fullName: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 font-semibold mb-1">Email</label>
                  <input
                    required
                    type="email"
                    placeholder="vikas@example.com"
                    value={newCandidate.email}
                    onChange={(e) => setNewCandidate({ ...newCandidate, email: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 font-semibold mb-1">Phone</label>
                  <input
                    required
                    type="tel"
                    placeholder="+91 9876543210"
                    value={newCandidate.phone}
                    onChange={(e) => setNewCandidate({ ...newCandidate, phone: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setCandidateModalOpen(false)} className="px-4 py-2 bg-slate-800 text-slate-300 rounded">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-indigo-600 text-white font-semibold rounded">Add to Pipeline</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: SCHEDULE INTERVIEW */}
      {interviewModalOpen && selectedCandidateForInterview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold text-white">Schedule Interview</h3>
              <button onClick={() => setInterviewModalOpen(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>
            <p className="text-xs text-slate-400">
              Candidate: <strong className="text-white">{selectedCandidateForInterview.fullName}</strong>
            </p>
            <form onSubmit={handleScheduleInterview} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-400 font-semibold mb-1">Interview Round</label>
                <input
                  required
                  type="text"
                  value={interviewTitle}
                  onChange={(e) => setInterviewTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                />
              </div>
              <div>
                <label className="block text-slate-400 font-semibold mb-1">Scheduled Date & Time</label>
                <input
                  required
                  type="datetime-local"
                  value={interviewDate}
                  onChange={(e) => setInterviewDate(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setInterviewModalOpen(false)} className="px-4 py-2 bg-slate-800 text-slate-300 rounded">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-purple-600 text-white font-semibold rounded">Confirm Interview</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedCandidateDetails && (
        <CandidateProfileModal
          candidate={selectedCandidateDetails}
          onClose={() => setSelectedCandidateDetails(null)}
          onRefresh={(message) => {
            if (message) setFeedback({ type: 'success', message });
            setSelectedCandidateDetails(null);
            loadHRData();
          }}
          onOpenReject={(c) => setRejectModalCandidate(c)}
          onOpenSchedule={(c) => setScheduleModalCandidate(c)}
        />
      )}

      {rejectModalCandidate && (
        <RejectCandidateModal
          candidate={rejectModalCandidate}
          onClose={() => setRejectModalCandidate(null)}
          onSuccess={(message) => {
            setFeedback({ type: 'success', message });
            setSelectedCandidateDetails(null);
            loadHRData();
          }}
        />
      )}

      {scheduleModalCandidate && (
        <ScheduleInterviewModal
          candidate={scheduleModalCandidate}
          onClose={() => setScheduleModalCandidate(null)}
          onSuccess={(message) => {
            setFeedback({ type: 'success', message });
            setSelectedCandidateDetails(null);
            loadHRData();
          }}
        />
      )}
    </div>
  );
}
