'use client';

import React, { useState } from 'react';
import {
  RECRUITMENT_STAGES,
  REJECTION_CATEGORIES,
} from '@/lib/recruitment-constants';

export interface ATSCandidate {
  id: string;
  referenceNumber?: string | null;
  fullName: string;
  email: string;
  phone: string;
  highestQualification?: string | null;
  skills?: string | null;
  educationDetails?: string | null;
  workExperience?: string | null;
  currentLocation?: string | null;
  currentCompany?: string | null;
  currentDesignation?: string | null;
  experienceYears: number;
  expectedSalary?: number | null;
  status: string;
  rating: number;
  notes?: string | null;
  nextAction?: string | null;
  assignedToId?: string | null;
  assignedHrName?: string | null;
  rejectionCategory?: string | null;
  rejectionReason?: string | null;
  internalHrRemarks?: string | null;
  rejectedAt?: string | null;
  rejectedByName?: string | null;
  hiredEmployeeId?: string | null;
  appliedAt: string;
  jobOpening?: { id: string; title: string; department?: { name: string } | null } | null;
  documents?: Array<{ id: string; originalName: string; documentType: string; sizeBytes: number }>;
  interviews?: Array<{
    id: string;
    title: string;
    interviewType: string;
    roundNumber: number;
    scheduledAt: string;
    durationMinutes: number;
    locationOrLink?: string | null;
    interviewerName?: string | null;
    departmentName?: string | null;
    candidateInstructions?: string | null;
    internalNotes?: string | null;
    status: string;
    rating: number;
    technicalRating?: number | null;
    communicationRating?: number | null;
    experienceRating?: number | null;
    strengths?: string | null;
    areasForImprovement?: string | null;
    feedback?: string | null;
    recommendation?: string | null;
    interviewer?: { fullName: string } | null;
  }>;
  statusHistory?: Array<{
    id: string;
    previousStatus?: string | null;
    newStatus: string;
    changedByName?: string | null;
    reason?: string | null;
    remarks?: string | null;
    createdAt: string;
  }>;
  notifications?: Array<{
    id: string;
    eventType: string;
    subject: string;
    deliveryStatus: string;
    failureReason?: string | null;
    sentAt?: string | null;
    createdAt: string;
  }>;
}

export function RejectCandidateModal({
  candidate,
  onClose,
  onSuccess,
}: {
  candidate: ATSCandidate | null;
  onClose: () => void;
  onSuccess: (msg: string) => void;
}) {
  const [category, setCategory] = useState('');
  const [candidateReason, setCandidateReason] = useState('');
  const [internalRemarks, setInternalRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!candidate) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!category || !candidateReason.trim()) {
      setError('Both a rejection category and a candidate-facing explanation are mandatory.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/v1/recruitment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'updateStatus',
          candidateId: candidate.id,
          status: 'Rejected',
          rejectionCategory: category,
          rejectionReason: candidateReason.trim(),
          internalHrRemarks: internalRemarks.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to reject candidate.');
        return;
      }
      onSuccess(`Candidate ${candidate.fullName} rejected with recorded explanation.`);
      onClose();
    } catch {
      setError('Network error while rejecting candidate.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 className="text-base font-bold text-white">Reject Candidate — {candidate.fullName}</h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white text-sm">
            ✕
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-300 mb-1">
              Rejection Category <span className="text-rose-400">*</span>
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              required
            >
              <option value="">Select category...</option>
              {REJECTION_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-300 mb-1">
              Candidate-Facing Explanation <span className="text-rose-400">*</span>
            </label>
            <textarea
              rows={3}
              value={candidateReason}
              onChange={(e) => setCandidateReason(e.target.value)}
              placeholder="Professional explanation visible to the candidate in their notification and tracking portal..."
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              required
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-300 mb-1">
              Confidential Internal HR Remarks (Optional — Never shared with candidate)
            </label>
            <textarea
              rows={2}
              value={internalRemarks}
              onChange={(e) => setInternalRemarks(e.target.value)}
              placeholder="Internal HR / panel notes (strictly confidential)..."
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
            />
          </div>
          {error && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-2.5 text-rose-300">{error}</div>
          )}
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 px-3.5 py-2 text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-rose-600 hover:bg-rose-500 px-4 py-2 text-white font-semibold disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Confirm Rejection'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ScheduleInterviewModal({
  candidate,
  onClose,
  onSuccess,
}: {
  candidate: ATSCandidate | null;
  onClose: () => void;
  onSuccess: (msg: string) => void;
}) {
  const [title, setTitle] = useState('Technical Round 1');
  const [roundNumber, setRoundNumber] = useState(() => (candidate?.interviews?.length || 0) + 1);
  const [interviewType, setInterviewType] = useState('In-Person');
  const [scheduledAt, setScheduledAt] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [locationOrLink, setLocationOrLink] = useState('MMIL Plant Conference Room');
  const [interviewerName, setInterviewerName] = useState('');
  const [departmentName, setDepartmentName] = useState(candidate?.jobOpening?.department?.name || 'Production');
  const [candidateInstructions, setCandidateInstructions] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!candidate) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/v1/recruitment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'scheduleInterview',
          candidateId: candidate.id,
          jobOpeningId: candidate.jobOpening?.id,
          title,
          roundNumber,
          interviewType,
          scheduledAt,
          durationMinutes,
          locationOrLink,
          interviewerName,
          departmentName,
          candidateInstructions,
          internalNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to schedule interview.');
        return;
      }
      onSuccess(`Interview "${title}" scheduled for ${candidate.fullName}.`);
      onClose();
    } catch {
      setError('Network error while scheduling interview.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 className="text-base font-bold text-white">Schedule Interview — {candidate.fullName}</h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white text-sm">
            ✕
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-300 mb-1">Round Name *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                required
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-300 mb-1">Interview Type *</label>
              <select
                value={interviewType}
                onChange={(e) => setInterviewType(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              >
                <option value="In-Person">In-Person</option>
                <option value="Video">Video</option>
                <option value="Phone">Phone</option>
                <option value="Technical Panel">Technical Panel</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block font-semibold text-slate-300 mb-1">Date & Time *</label>
              <input
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                required
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-300 mb-1">Round # / Mins</label>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  min={1}
                  value={roundNumber}
                  onChange={(e) => setRoundNumber(Number(e.target.value))}
                  className="w-1/2 rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-white"
                />
                <input
                  type="number"
                  min={15}
                  step={15}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="w-1/2 rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-white"
                />
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-300 mb-1">Interviewer Name</label>
              <input
                type="text"
                value={interviewerName}
                onChange={(e) => setInterviewerName(e.target.value)}
                placeholder="e.g. Arvind Swaminathan"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-300 mb-1">Department</label>
              <input
                type="text"
                value={departmentName}
                onChange={(e) => setDepartmentName(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-300 mb-1">Location or Meeting Link</label>
            <input
              type="text"
              value={locationOrLink}
              onChange={(e) => setLocationOrLink(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-300 mb-1">Instructions for Candidate</label>
            <textarea
              rows={2}
              value={candidateInstructions}
              onChange={(e) => setCandidateInstructions(e.target.value)}
              placeholder="Bring original certificates / join 10 mins early..."
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-300 mb-1">Internal Panel Notes (Confidential)</label>
            <textarea
              rows={2}
              value={internalNotes}
              onChange={(e) => setInternalNotes(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
            />
          </div>
          {error && <div className="rounded-lg bg-rose-500/10 p-2 text-rose-300">{error}</div>}
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 px-3.5 py-2 text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-white font-semibold"
            >
              {submitting ? 'Scheduling...' : 'Schedule Interview'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function CandidateProfileModal({
  candidate,
  onClose,
  onRefresh,
  onOpenReject,
  onOpenSchedule,
}: {
  candidate: ATSCandidate | null;
  onClose: () => void;
  onRefresh: (msg?: string) => void;
  onOpenReject: (c: ATSCandidate) => void;
  onOpenSchedule: (c: ATSCandidate) => void;
}) {
  const [nextAction, setNextAction] = useState(candidate?.nextAction || '');
  const [internalRemarks, setInternalRemarks] = useState(candidate?.internalHrRemarks || '');
  const [skills, setSkills] = useState(candidate?.skills || '');
  const [feedbackInterviewId, setFeedbackInterviewId] = useState<string | null>(null);
  const [techRating, setTechRating] = useState(4);
  const [commRating, setCommRating] = useState(4);
  const [expRating, setExpRating] = useState(4);
  const [strengths, setStrengths] = useState('');
  const [improvements, setImprovements] = useState('');
  const [recommendation, setRecommendation] = useState<'Select' | 'Reject' | 'Further Interview'>('Select');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  if (!candidate) return null;

  const handleStageChange = async (newStage: string) => {
    if (newStage === 'Rejected') {
      onOpenReject(candidate);
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch('/api/v1/recruitment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'updateStatus',
          candidateId: candidate.id,
          status: newStage,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg(data.error || 'Failed to update stage.');
        return;
      }
      onRefresh(`Moved ${candidate.fullName} to "${newStage}".`);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProfile = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/v1/recruitment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'updateProfile',
          candidateId: candidate.id,
          skills,
          nextAction,
          internalHrRemarks: internalRemarks,
        }),
      });
      if (res.ok) onRefresh('Candidate profile updated.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackInterviewId) return;
    setBusy(true);
    try {
      const res = await fetch('/api/v1/recruitment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'submitFeedback',
          interviewId: feedbackInterviewId,
          technicalRating: techRating,
          communicationRating: commRating,
          experienceRating: expRating,
          strengths,
          areasForImprovement: improvements,
          recommendation,
        }),
      });
      if (res.ok) {
        setFeedbackInterviewId(null);
        onRefresh('Interview evaluation recorded.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleInitiateOnboarding = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch('/api/v1/recruitment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'initiateOnboarding',
          candidateId: candidate.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg(data.error || 'Failed to initiate onboarding.');
        return;
      }
      onRefresh(
        `Onboarding initiated (${data.employee?.employeeCode}). Activation link: ${data.activationUrl}`,
      );
    } finally {
      setBusy(false);
    }
  };

  const handleReissueToken = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/v1/recruitment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reissueTrackingToken', candidateId: candidate.id }),
      });
      const data = await res.json();
      if (res.ok) setMsg(`New candidate tracking link issued: ${data.trackingUrl}`);
    } finally {
      setBusy(false);
    }
  };

  const handleRetryNotification = async (notificationId: string) => {
    setBusy(true);
    try {
      const res = await fetch('/api/v1/recruitment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'retryNotification', notificationId }),
      });
      const data = await res.json();
      if (res.ok) {
        onRefresh(`Notification retry status: ${data.notification?.deliveryStatus}`);
      } else {
        setMsg(data.error || 'Retry failed.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl space-y-6 text-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <div className="text-[11px] font-mono text-slate-400">
              {candidate.referenceNumber || 'Candidate Profile'} • Applied{' '}
              {new Date(candidate.appliedAt).toLocaleDateString()}
            </div>
            <h2 className="text-lg font-bold text-white">{candidate.fullName}</h2>
            <p className="text-slate-400">
              {candidate.email} • {candidate.phone} • {candidate.jobOpening?.title || 'General'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={candidate.status}
              disabled={busy}
              onChange={(e) => handleStageChange(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-white font-semibold"
            >
              {RECRUITMENT_STAGES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-slate-300 hover:bg-slate-800"
            >
              Close
            </button>
          </div>
        </div>

        {msg && (
          <div className="rounded-xl border border-indigo-500/40 bg-indigo-500/10 p-3 text-indigo-200 break-all">
            {msg}
          </div>
        )}

        {/* Quick Actions */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onOpenSchedule(candidate)}
            className="rounded-lg bg-indigo-600 hover:bg-indigo-500 px-3 py-1.5 text-white font-semibold"
          >
            + Schedule Interview
          </button>
          <button
            type="button"
            onClick={() => onOpenReject(candidate)}
            className="rounded-lg bg-rose-600 hover:bg-rose-500 px-3 py-1.5 text-white font-semibold"
          >
            Reject Candidate
          </button>
          <button
            type="button"
            onClick={handleReissueToken}
            className="rounded-lg border border-slate-700 hover:bg-slate-800 px-3 py-1.5 text-slate-200 font-semibold"
          >
            Generate Tracking Link
          </button>
          {['Offer Accepted', 'Hired'].includes(candidate.status) && !candidate.hiredEmployeeId && (
            <button
              type="button"
              onClick={handleInitiateOnboarding}
              disabled={busy}
              className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-white font-semibold"
            >
              Initiate Employee Onboarding
            </button>
          )}
          {candidate.hiredEmployeeId && (
            <span className="rounded-lg bg-emerald-500/15 border border-emerald-500/30 px-3 py-1.5 text-emerald-300 font-semibold">
              Linked Employee ID: {candidate.hiredEmployeeId.slice(0, 8)}...
            </span>
          )}
        </div>

        {/* Profile & Confidential HR Notes */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-2">
            <h4 className="font-bold text-white uppercase text-[11px]">Qualification, Experience & Documents</h4>
            <div className="text-slate-300">Qualification: {candidate.highestQualification || '—'}</div>
            <div className="text-slate-300">Experience: {candidate.experienceYears} years</div>
            <div>
              <label className="block text-slate-400 mb-1">Skills</label>
              <input
                type="text"
                value={skills}
                onChange={(e) => setSkills(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white"
              />
            </div>
            <div className="pt-2 space-y-1">
              <div className="text-slate-400 font-semibold">Encrypted Documents:</div>
              {candidate.documents && candidate.documents.length > 0 ? (
                candidate.documents.map((doc) => (
                  <a
                    key={doc.id}
                    href={`/api/v1/recruitment/documents/${doc.id}`}
                    target="_blank"
                    rel="noreferrer"
                    className="block text-indigo-400 hover:underline"
                  >
                    {doc.originalName} ({doc.documentType})
                  </a>
                ))
              ) : (
                <span className="text-slate-500">No documents attached.</span>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-2">
            <h4 className="font-bold text-white uppercase text-[11px]">HR Action & Confidential Notes</h4>
            <div>
              <label className="block text-slate-400 mb-1">Next Action (Visible on Tracker)</label>
              <input
                type="text"
                value={nextAction}
                onChange={(e) => setNextAction(e.target.value)}
                placeholder="e.g. Technical Round 2 scheduled"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Confidential Internal HR Remarks</label>
              <textarea
                rows={3}
                value={internalRemarks}
                onChange={(e) => setInternalRemarks(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white"
              />
            </div>
            <button
              type="button"
              onClick={handleSaveProfile}
              disabled={busy}
              className="rounded-lg bg-slate-800 hover:bg-slate-700 px-3 py-1.5 text-white font-semibold"
            >
              Save Profile Notes
            </button>
          </div>
        </div>

        {/* Interviews */}
        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-3">
          <h4 className="font-bold text-white uppercase text-[11px]">Interview Rounds & Evaluations</h4>
          {candidate.interviews && candidate.interviews.length > 0 ? (
            candidate.interviews.map((iv) => (
              <div key={iv.id} className="rounded-lg border border-slate-800 bg-slate-900 p-3 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-white">
                    Round {iv.roundNumber}: {iv.title} ({iv.interviewType})
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300">{iv.status}</span>
                    {iv.status !== 'Completed' && iv.status !== 'Cancelled' && (
                      <button
                        type="button"
                        onClick={() => setFeedbackInterviewId(iv.id)}
                        className="px-2 py-0.5 rounded bg-emerald-600 text-white font-semibold"
                      >
                        Submit Feedback
                      </button>
                    )}
                  </div>
                </div>
                <div className="text-slate-400">
                  {new Date(iv.scheduledAt).toLocaleString()} • {iv.locationOrLink || 'Plant Office'}
                </div>
                {iv.status === 'Completed' && (
                  <div className="text-emerald-300">
                    Overall: {iv.rating}/5 • Recommendation: {iv.recommendation || '—'}
                    {iv.strengths ? ` • Strengths: ${iv.strengths}` : ''}
                  </div>
                )}
              </div>
            ))
          ) : (
            <div className="text-slate-500">No interviews scheduled yet.</div>
          )}

          {feedbackInterviewId && (
            <form onSubmit={handleSubmitFeedback} className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3 space-y-2">
              <div className="font-bold text-emerald-300">Internal Interviewer Evaluation</div>
              <div className="grid grid-cols-3 gap-2">
                <label className="text-slate-300">
                  Technical (1-5)
                  <input type="number" min={1} max={5} value={techRating} onChange={(e) => setTechRating(Number(e.target.value))} className="w-full mt-1 rounded bg-slate-950 border border-slate-700 px-2 py-1 text-white" />
                </label>
                <label className="text-slate-300">
                  Communication (1-5)
                  <input type="number" min={1} max={5} value={commRating} onChange={(e) => setCommRating(Number(e.target.value))} className="w-full mt-1 rounded bg-slate-950 border border-slate-700 px-2 py-1 text-white" />
                </label>
                <label className="text-slate-300">
                  Experience (1-5)
                  <input type="number" min={1} max={5} value={expRating} onChange={(e) => setExpRating(Number(e.target.value))} className="w-full mt-1 rounded bg-slate-950 border border-slate-700 px-2 py-1 text-white" />
                </label>
              </div>
              <input type="text" placeholder="Strengths" value={strengths} onChange={(e) => setStrengths(e.target.value)} className="w-full rounded bg-slate-950 border border-slate-700 px-2 py-1 text-white" />
              <input type="text" placeholder="Areas for improvement" value={improvements} onChange={(e) => setImprovements(e.target.value)} className="w-full rounded bg-slate-950 border border-slate-700 px-2 py-1 text-white" />
              <select value={recommendation} onChange={(e) => setRecommendation(e.target.value as 'Select' | 'Reject' | 'Further Interview')} className="w-full rounded bg-slate-950 border border-slate-700 px-2 py-1 text-white">
                <option value="Select">Recommend: Select</option>
                <option value="Further Interview">Recommend: Further Interview</option>
                <option value="Reject">Recommend: Reject</option>
              </select>
              <button type="submit" className="rounded bg-emerald-600 px-3 py-1 text-white font-semibold">Save Evaluation</button>
            </form>
          )}
        </div>

        {/* Timeline & Communications */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-2">
            <h4 className="font-bold text-white uppercase text-[11px]">Permanent Status History</h4>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {candidate.statusHistory?.map((h) => (
                <div key={h.id} className="border-l-2 border-indigo-500 pl-2.5">
                  <div className="font-semibold text-white">
                    {h.previousStatus ? `${h.previousStatus} → ` : ''}
                    {h.newStatus}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {h.changedByName || 'System'} • {new Date(h.createdAt).toLocaleString()}
                  </div>
                  {h.reason && <div className="text-slate-300">{h.reason}</div>}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-2">
            <h4 className="font-bold text-white uppercase text-[11px]">Candidate Communications</h4>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {candidate.notifications && candidate.notifications.length > 0 ? (
                candidate.notifications.map((n) => (
                  <div key={n.id} className="rounded border border-slate-800 bg-slate-900 p-2">
                    <div className="flex justify-between items-center gap-2">
                      <span className="font-semibold text-white">{n.eventType}</span>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] ${
                            n.deliveryStatus === 'sent'
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : n.deliveryStatus === 'failed'
                                ? 'bg-rose-500/15 text-rose-400'
                                : 'bg-amber-500/15 text-amber-300'
                          }`}
                        >
                          {n.deliveryStatus}
                        </span>
                        {n.deliveryStatus !== 'sent' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleRetryNotification(n.id)}
                            className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-indigo-300"
                          >
                            Retry
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="text-slate-400 truncate">{n.subject}</div>
                  </div>
                ))
              ) : (
                <div className="text-slate-500">No communications logged yet.</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
