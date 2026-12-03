'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  User,
  Briefcase,
  Clock,
  FileText,
  QrCode,
  CalendarDays,
  DollarSign,
  History,
  MapPin,
  Award,
  Calendar,
  Save,
  ShieldCheck,
} from 'lucide-react';
import { DigitalIdCard } from '@/components/hrms/DigitalIdCard';
import { EmployeeDocumentVault } from '@/components/hrms/EmployeeDocumentVault';
import { AttendanceCorrectionPanel } from '@/components/hrms/AttendanceCorrectionPanel';

type ProfileTab = 'overview' | 'employment' | 'attendance' | 'documents' | 'id-card' | 'leaves' | 'payroll' | 'audit';

interface SiteOption {
  id: string;
  name: string;
  code: string;
  geofenceRadiusMeters: number;
}

interface AttendanceLogItem {
  id: string;
  date: string;
  clockIn?: string | null;
  clockOut?: string | null;
  status: string;
  verificationStatus?: string | null;
  verificationReason?: string | null;
  siteLocation?: { name: string } | null;
}

interface LeaveBalanceItem {
  id: string;
  remaining: number;
  totalAllocated: number;
  leaveType?: { name: string; code: string } | null;
}

interface AuditHistoryItem {
  id: string;
  action: string;
  entity: string;
  details: string;
  createdAt: string;
  user?: { name: string } | null;
}

interface AttendanceCorrectionAuditItem {
  id: string;
  action: string;
  verificationStatus: string | null;
  originalValues: string | null;
  newValues: string | null;
  reason: string | null;
  approvalDetails: string | null;
  modifiedByName: string;
  modifiedByRole: string;
  createdAt: string;
}

interface EmployeeProfileData {
  id: string;
  employeeCode: string;
  fullName: string;
  designation: string;
  department: string;
  employmentType: string;
  systemRole: string;
  status: string;
  phone?: string | null;
  photoUrl?: string | null;
  qrVerificationToken?: string | null;
  joiningDate?: string;
  joiningDateFormatted: string;
  serviceDuration?: { label: string; years: number; months: number; days: number };
  siteLocation?: SiteOption | null;
  reportingManager?: { fullName: string; employeeCode: string } | null;
  shift?: { name: string; startTime: string; endTime: string } | null;
  company?: { name: string; code: string } | null;
  attendance?: AttendanceLogItem[];
  attendanceAuditLogs?: AttendanceCorrectionAuditItem[];
  leaveBalances?: LeaveBalanceItem[];
  salaryDetails?: {
    basicSalary?: number;
    hra?: number;
    grossSalary?: number;
    bankName?: string | null;
  } | null;
  auditHistory?: AuditHistoryItem[];
  permissions?: {
    canEditProfile?: boolean;
    canUploadDocs?: boolean;
    canVerifyDocs?: boolean;
    canViewSalary?: boolean;
    canViewAuditHistory?: boolean;
  };
}

export default function EmployeeProfilePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const employeeId = params?.id;

  const [profile, setProfile] = useState<EmployeeProfileData | null>(null);
  const [sites, setSites] = useState<SiteOption[]>([]);
  const [activeTab, setActiveTab] = useState<ProfileTab>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Lifecycle Edit Form State (HR/Admin Only)
  const [editJoiningDate, setEditJoiningDate] = useState('');
  const [editEmploymentType, setEditEmploymentType] = useState('FullTime');
  const [editStatus, setEditStatus] = useState('Active');
  const [editSiteId, setEditSiteId] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [saving, setSaving] = useState(false);

  const applyProfileData = useCallback((data: EmployeeProfileData) => {
    setProfile(data);
    if (data.joiningDate) {
      const d = new Date(data.joiningDate);
      const yyyy = d.getUTCFullYear();
      const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
      const dd = String(d.getUTCDate()).padStart(2, '0');
      setEditJoiningDate(`${yyyy}-${mm}-${dd}`);
    }
    setEditEmploymentType(data.employmentType || 'FullTime');
    setEditStatus(data.status || 'Active');
    setEditSiteId(data.siteLocation?.id || '');
    setEditPhone(data.phone || '');
  }, []);

  const loadProfile = useCallback(async () => {
    if (!employeeId) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/v1/employees/${encodeURIComponent(employeeId)}`);
      const data = (await res.json()) as EmployeeProfileData & { error?: string };
      if (!res.ok) throw new Error(data.error || 'Could not load employee profile.');
      applyProfileData(data);
      if (data.permissions?.canEditProfile) {
        const sitesRes = await fetch('/api/v1/sites');
        if (sitesRes.ok) {
          setSites((await sitesRes.json()) as SiteOption[]);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load profile.');
    } finally {
      setLoading(false);
    }
  }, [employeeId, applyProfileData]);

  useEffect(() => {
    if (!employeeId) return;
    let active = true;
    fetch(`/api/v1/employees/${encodeURIComponent(employeeId)}`)
      .then(async (res) => {
        const data = (await res.json()) as EmployeeProfileData & { error?: string };
        if (!res.ok) throw new Error(data.error || 'Could not load employee profile.');
        if (!active) return;
        applyProfileData(data);
        if (data.permissions?.canEditProfile) {
          const sitesRes = await fetch('/api/v1/sites');
          if (sitesRes.ok && active) {
            setSites((await sitesRes.json()) as SiteOption[]);
          }
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load profile.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [employeeId, applyProfileData]);

  useEffect(() => {
    const syncHash = () => {
      const hash = window.location.hash.slice(1);
      const validTabs: ProfileTab[] = ['overview', 'employment', 'attendance', 'documents', 'id-card', 'leaves', 'payroll', 'audit'];
      if (validTabs.includes(hash as ProfileTab)) {
        setActiveTab(hash as ProfileTab);
      }
    };
    const id = window.requestAnimationFrame(syncHash);
    window.addEventListener('hashchange', syncHash);
    return () => {
      window.cancelAnimationFrame(id);
      window.removeEventListener('hashchange', syncHash);
    };
  }, []);

  const handleSaveEmployment = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/v1/employees/${employeeId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          joiningDate: editJoiningDate,
          employmentType: editEmploymentType,
          status: editStatus,
          siteLocationId: editSiteId || null,
          phone: editPhone || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update employment record.');
      setFeedback({ type: 'success', text: 'Employment lifecycle updated. Service duration recalculated automatically.' });
      await loadProfile();
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Update failed.' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto p-6 text-xs text-slate-400">
        Loading employee lifecycle profile...
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="max-w-3xl mx-auto p-6 space-y-4">
        <button onClick={() => router.back()} className="inline-flex items-center gap-1.5 text-xs text-indigo-400 hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Back
        </button>
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-5 text-sm text-rose-300">
          {error || 'Employee record unavailable.'}
        </div>
      </div>
    );
  }

  const tabs: Array<{ id: ProfileTab; label: string; icon: React.ElementType; visible: boolean }> = [
    { id: 'overview', label: 'Overview', icon: User, visible: true },
    { id: 'employment', label: 'Employment', icon: Briefcase, visible: true },
    { id: 'attendance', label: 'Attendance', icon: Clock, visible: true },
    { id: 'documents', label: 'Documents', icon: FileText, visible: true },
    { id: 'id-card', label: 'Digital ID Card', icon: QrCode, visible: true },
    { id: 'leaves', label: 'Leave', icon: CalendarDays, visible: true },
    { id: 'payroll', label: 'Payroll', icon: DollarSign, visible: Boolean(profile.permissions?.canViewSalary) },
    { id: 'audit', label: 'History / Audit', icon: History, visible: Boolean(profile.permissions?.canViewAuditHistory) },
  ];

  const initials =
    profile.fullName
      .split(/\s+/)
      .slice(0, 2)
      .map((p: string) => p.charAt(0).toUpperCase())
      .join('') || 'EM';

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4">
        <Link href="/app/employees" className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-400 hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Employee Directory
        </Link>
      </div>

      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border border-slate-800 rounded-2xl p-6 text-white shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-center gap-4 min-w-0">
          <div className="h-16 w-16 rounded-2xl bg-gradient-to-tr from-indigo-600 to-cyan-500 flex items-center justify-center text-xl font-black text-white overflow-hidden border-2 border-indigo-400/30 shrink-0">
            {profile.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={profile.photoUrl} alt={profile.fullName} className="h-full w-full object-cover" />
            ) : (
              initials
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-white">{profile.fullName}</h1>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                {profile.employeeCode}
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                  profile.status === 'Active'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                }`}
              >
                {profile.status}
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-1">
              {profile.designation} · {profile.department} · Role: <strong className="text-indigo-300">{profile.systemRole}</strong>
            </p>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 mt-1.5">
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-indigo-400" />
                Joined: <strong className="text-slate-200">{profile.joiningDateFormatted}</strong>
              </span>
              <span className="inline-flex items-center gap-1 text-emerald-300 font-semibold bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-md">
                <Award className="h-3.5 w-3.5" />
                Service: {profile.serviceDuration?.label}
              </span>
              {profile.siteLocation && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-sky-400" />
                  {profile.siteLocation.name}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.type === 'success'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
              : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex border-b border-slate-700/60 gap-2 overflow-x-auto pb-1 text-xs font-medium">
        {tabs
          .filter((t) => t.visible)
          .map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => {
                  setActiveTab(t.id);
                  if (typeof window !== 'undefined') window.location.hash = t.id;
                }}
                className={`px-3.5 py-2.5 rounded-lg transition flex items-center gap-2 shrink-0 ${
                  activeTab === t.id
                    ? 'bg-indigo-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <User className="h-4 w-4 text-indigo-400" /> Identity & Assignment
            </h3>
            <div className="space-y-2">
              {[
                ['Employee ID', profile.employeeCode],
                ['Full Name', profile.fullName],
                ['Designation', profile.designation],
                ['Department', profile.department],
                ['Employment Type', profile.employmentType],
                ['System Role', profile.systemRole],
                ['Reporting Manager', profile.reportingManager ? `${profile.reportingManager.fullName} (${profile.reportingManager.employeeCode})` : 'Not assigned'],
                ['Assigned Site', profile.siteLocation ? `${profile.siteLocation.name} (${profile.siteLocation.code})` : 'Not assigned'],
                ['Shift', profile.shift ? `${profile.shift.name} (${profile.shift.startTime} - ${profile.shift.endTime})` : 'General Shift'],
              ].map(([k, v]) => (
                <div key={String(k)} className="flex justify-between py-1.5 border-b border-slate-800/80 last:border-0">
                  <span className="text-slate-400">{k}</span>
                  <span className="font-semibold text-white text-right">{v}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Award className="h-4 w-4 text-emerald-400" /> Dynamic Service Duration
            </h3>
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 space-y-2">
              <div className="text-[10px] uppercase tracking-wider text-emerald-300 font-bold">
                Calculated Tenure (Live from Joining Date)
              </div>
              <div className="text-xl font-extrabold text-white">
                {profile.serviceDuration?.label}
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2 text-center">
                <div className="rounded-lg bg-slate-950 p-2 border border-slate-800">
                  <div className="text-base font-bold font-mono text-white">{profile.serviceDuration?.years ?? 0}</div>
                  <div className="text-[10px] text-slate-400">Years</div>
                </div>
                <div className="rounded-lg bg-slate-950 p-2 border border-slate-800">
                  <div className="text-base font-bold font-mono text-white">{profile.serviceDuration?.months ?? 0}</div>
                  <div className="text-[10px] text-slate-400">Months</div>
                </div>
                <div className="rounded-lg bg-slate-950 p-2 border border-slate-800">
                  <div className="text-base font-bold font-mono text-white">{profile.serviceDuration?.days ?? 0}</div>
                  <div className="text-[10px] text-slate-400">Days</div>
                </div>
              </div>
              <p className="text-[10px] text-slate-400 pt-1">
                Joining Date: <strong className="text-slate-200">{profile.joiningDateFormatted}</strong> · Experience updates automatically and cannot be manually overwritten.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: EMPLOYMENT LIFECYCLE */}
      {activeTab === 'employment' && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-4 text-xs max-w-2xl">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Briefcase className="h-4 w-4 text-indigo-400" /> Employment Configuration & Site Assignment
          </h3>
          {profile.permissions?.canEditProfile ? (
            <form onSubmit={handleSaveEmployment} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-400 font-semibold mb-1">Joining Date</label>
                  <input
                    type="date"
                    required
                    value={editJoiningDate}
                    onChange={(e) => setEditJoiningDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 font-semibold mb-1">Dynamic Experience (Read-Only)</label>
                  <input
                    type="text"
                    disabled
                    value={profile.serviceDuration?.label || ''}
                    className="w-full px-3 py-2 rounded-lg bg-slate-950/60 border border-slate-800 text-emerald-300 font-semibold cursor-not-allowed"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 font-semibold mb-1">Employment Type</label>
                  <select
                    value={editEmploymentType}
                    onChange={(e) => setEditEmploymentType(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
                  >
                    <option value="FullTime">FullTime</option>
                    <option value="Contract">Contract</option>
                    <option value="Probation">Probation</option>
                    <option value="Intern">Intern</option>
                    <option value="PartTime">PartTime</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 font-semibold mb-1">Employment Status</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
                  >
                    <option value="Active">Active</option>
                    <option value="OnLeave">OnLeave</option>
                    <option value="Inactive">Inactive</option>
                    <option value="Resigned">Resigned</option>
                    <option value="Terminated">Terminated</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 font-semibold mb-1">Assigned Work Site (Geofence)</label>
                  <select
                    value={editSiteId}
                    onChange={(e) => setEditSiteId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
                  >
                    <option value="">Unassigned</option>
                    {sites.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.code} · {s.geofenceRadiusMeters}m)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 font-semibold mb-1">Phone Number</label>
                  <input
                    type="text"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-4 py-2 font-semibold text-white"
              >
                <Save className="h-3.5 w-3.5" />
                {saving ? 'Saving...' : 'Save Lifecycle Changes'}
              </button>
            </form>
          ) : (
            <p className="text-slate-400">
              Employment configuration fields can only be edited by HR or Company Administrators.
            </p>
          )}
        </div>
      )}

      {/* TAB 3: ATTENDANCE */}
      {activeTab === 'attendance' && (
        <div className="space-y-6 text-xs">
          <div className="rounded-2xl border border-slate-800 bg-slate-900 overflow-hidden">
            <div className="p-4 border-b border-slate-800">
              <h3 className="text-sm font-bold text-white">Attendance History & Verification Status</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-950 text-slate-400 uppercase font-mono border-b border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Clock In / Out</th>
                    <th className="py-3 px-4">Site</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Verification Signal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-300">
                  {(profile.attendance || []).map((a) => (
                    <tr key={a.id} className="hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-mono">{new Date(a.date).toLocaleDateString('en-IN')}</td>
                      <td className="py-3 px-4 font-mono">
                        {a.clockIn ? new Date(a.clockIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                        {' → '}
                        {a.clockOut ? new Date(a.clockOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                      </td>
                      <td className="py-3 px-4">{a.siteLocation?.name || '—'}</td>
                      <td className="py-3 px-4 font-semibold">{a.status}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-block rounded px-2 py-0.5 text-[10px] font-bold ${
                            a.verificationStatus === 'Verified' || a.verificationStatus === 'Manually Corrected'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-amber-500/15 text-amber-300'
                          }`}
                        >
                          {a.verificationStatus || 'Verified'}
                        </span>
                        {a.verificationReason && (
                          <div className="text-[10px] text-slate-400 mt-0.5">{a.verificationReason}</div>
                        )}
                      </td>
                    </tr>
                  ))}
                  {(!profile.attendance || profile.attendance.length === 0) && (
                    <tr><td colSpan={5} className="p-6 text-center text-slate-500">No attendance logs found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <AttendanceCorrectionPanel
            corrections={[]}
            auditLogs={profile.attendanceAuditLogs || []}
            canApproveCorrections={false}
            onRefresh={loadProfile}
          />
        </div>
      )}

      {/* TAB 4: DOCUMENTS VAULT */}
      {activeTab === 'documents' && (
        <EmployeeDocumentVault
          employeeId={profile.id}
          canUpload={Boolean(profile.permissions?.canUploadDocs)}
          canVerify={Boolean(profile.permissions?.canVerifyDocs)}
          onUpdated={loadProfile}
        />
      )}

      {/* TAB 5: DIGITAL ID CARD */}
      {activeTab === 'id-card' && (
        <DigitalIdCard
          employeeId={profile.id}
          employeeCode={profile.employeeCode}
          fullName={profile.fullName}
          designation={profile.designation}
          department={profile.department}
          employmentType={profile.employmentType}
          joiningDateFormatted={profile.joiningDateFormatted}
          experienceLabel={profile.serviceDuration?.label || ''}
          status={profile.status}
          siteName={profile.siteLocation?.name}
          photoUrl={profile.photoUrl}
          qrVerificationToken={profile.qrVerificationToken ?? null}
          companyName={profile.company?.name || 'Maa Mahamaya'}
          companyCode={profile.company?.code || 'MMA-IND'}
          canEditPhoto={Boolean(profile.permissions?.canUploadDocs)}
          canRotateToken={Boolean(profile.permissions?.canEditProfile)}
          onUpdated={loadProfile}
        />
      )}

      {/* TAB 6: LEAVES */}
      {activeTab === 'leaves' && (
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {(profile.leaveBalances || []).map((b) => (
              <div key={b.id} className="rounded-xl border border-slate-800 bg-slate-900 p-4 space-y-1">
                <div className="font-bold text-white">{b.leaveType?.name} ({b.leaveType?.code})</div>
                <div className="text-lg font-mono font-bold text-indigo-300">
                  {b.remaining} <span className="text-xs text-slate-400 font-normal">/ {b.totalAllocated} remaining</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 7: PAYROLL (RESTRICTED) */}
      {activeTab === 'payroll' && profile.permissions?.canViewSalary && (
        <div className="space-y-4 text-xs">
          {profile.salaryDetails && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5 grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div><div className="text-slate-400">Basic</div><div className="font-bold text-white text-sm">₹{profile.salaryDetails.basicSalary?.toLocaleString()}</div></div>
              <div><div className="text-slate-400">HRA</div><div className="font-bold text-white text-sm">₹{profile.salaryDetails.hra?.toLocaleString()}</div></div>
              <div><div className="text-slate-400">Gross Salary</div><div className="font-bold text-emerald-400 text-sm">₹{profile.salaryDetails.grossSalary?.toLocaleString()}</div></div>
              <div><div className="text-slate-400">Bank</div><div className="font-semibold text-white">{profile.salaryDetails.bankName || '—'}</div></div>
            </div>
          )}
        </div>
      )}

      {/* TAB 8: HISTORY / AUDIT (RESTRICTED) */}
      {activeTab === 'audit' && profile.permissions?.canViewAuditHistory && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900 overflow-hidden text-xs">
          <div className="p-4 border-b border-slate-800">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-400" /> Employee Lifecycle & Document Audit Trail
            </h3>
          </div>
          <div className="divide-y divide-slate-800">
            {(profile.auditHistory || []).map((item) => (
              <div key={item.id} className="p-3.5 flex flex-wrap justify-between gap-2">
                <div>
                  <span className="font-bold text-indigo-300">{item.action}</span>
                  <span className="text-slate-400 ml-2">({item.entity})</span>
                  <div className="text-slate-300 mt-0.5">{item.details}</div>
                </div>
                <div className="text-right text-[10px] text-slate-500 font-mono">
                  <div>{item.user?.name || 'System'}</div>
                  <div>{new Date(item.createdAt).toLocaleString('en-IN')}</div>
                </div>
              </div>
            ))}
            {(!profile.auditHistory || profile.auditHistory.length === 0) && (
              <div className="p-6 text-center text-slate-500">No lifecycle audit events logged yet.</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
