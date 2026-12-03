'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import {
  ArrowRight,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  FileText,
  MapPin,
  Search,
  Users,
  X,
} from 'lucide-react';
import { CorporateHeader } from '@/components/public/CorporateHeader';
import { CorporateFooter } from '@/components/public/CorporateFooter';

interface PublicJobOpening {
  id: string;
  title: string;
  code: string | null;
  description: string;
  responsibilities: string | null;
  requirements: string | null;
  skills: string | null;
  qualification: string | null;
  jobType: string;
  experienceLevel: string;
  vacancies: number;
  experienceYears: number;
  location: string;
  closingDate: string | null;
  createdAt: string;
  department: { id: string; name: string } | null;
}

const CAREER_AREAS = [
  'Production & Operations',
  'Steel Melting Shop & DRI',
  'Rolling Mill Operations',
  'Mechanical & Electrical Maintenance',
  'Quality Control & Metallurgy',
  'Safety / EHS',
  'HR & Administration',
  'Finance & Accounts',
  'Logistics & Supply Chain',
  'IT & Digital Transformation',
  'Sales & Marketing',
  'Learning & Career Growth',
];

export default function CareersPage() {
  const [jobs, setJobs] = useState<PublicJobOpening[]>([]);
  const [loading, setLoading] = useState(true);
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [locFilter, setLocFilter] = useState('ALL');
  const [expFilter, setExpFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  const [applyTarget, setApplyTarget] = useState<{ jobOpeningId: string; title: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<{ referenceNumber: string; message: string } | null>(null);
  const [resumeFile, setResumeFile] = useState<File | null>(null);

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    highestQualification: '',
    experienceYears: '0',
    currentLocation: '',
    currentCompany: '',
    noticePeriod: '',
    linkedinUrl: '',
    portfolioUrl: '',
    coverLetter: '',
    additionalInfo: '',
    consent: false,
  });

  useEffect(() => {
    fetch('/api/v1/careers/jobs')
      .then((r) => (r.ok ? r.json() : { jobs: [] }))
      .then((data) => {
        setJobs(Array.isArray(data.jobs) ? data.jobs : []);
      })
      .catch(() => setJobs([]))
      .finally(() => setLoading(false));
  }, []);

  const departments = useMemo(
    () => Array.from(new Set(jobs.map((j) => j.department?.name).filter(Boolean) as string[])),
    [jobs],
  );
  const jobTypes = useMemo(() => Array.from(new Set(jobs.map((j) => j.jobType).filter(Boolean))), [jobs]);
  const locations = useMemo(() => Array.from(new Set(jobs.map((j) => j.location).filter(Boolean))), [jobs]);
  const expLevels = useMemo(() => Array.from(new Set(jobs.map((j) => j.experienceLevel).filter(Boolean))), [jobs]);

  const filteredJobs = useMemo(() => {
    return jobs.filter((j) => {
      if (deptFilter !== 'ALL' && j.department?.name !== deptFilter) return false;
      if (typeFilter !== 'ALL' && j.jobType !== typeFilter) return false;
      if (locFilter !== 'ALL' && j.location !== locFilter) return false;
      if (expFilter !== 'ALL' && j.experienceLevel !== expFilter) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const hay = `${j.title} ${j.description} ${j.department?.name || ''} ${j.skills || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [jobs, deptFilter, typeFilter, locFilter, expFilter, searchTerm]);

  const openApplyModal = (jobOpeningId: string, title: string) => {
    setApplyTarget({ jobOpeningId, title });
    setSubmitError(null);
    setConfirmation(null);
  };

  const handleApplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyTarget) return;
    if (!resumeFile) {
      setSubmitError('Please attach your Resume / CV (PDF, DOC, or DOCX).');
      return;
    }
    setSubmitting(true);
    setSubmitError(null);

    try {
      const fd = new FormData();
      fd.append('fullName', form.fullName);
      fd.append('email', form.email);
      fd.append('phone', form.phone);
      fd.append('position', applyTarget.title);
      if (applyTarget.jobOpeningId) fd.append('jobOpeningId', applyTarget.jobOpeningId);
      fd.append('highestQualification', form.highestQualification);
      fd.append('experienceYears', form.experienceYears);
      fd.append('currentLocation', form.currentLocation);
      fd.append('currentCompany', form.currentCompany);
      fd.append('noticePeriod', form.noticePeriod);
      fd.append('linkedinUrl', form.linkedinUrl);
      fd.append('portfolioUrl', form.portfolioUrl);
      fd.append('coverLetter', form.coverLetter);
      fd.append('additionalInfo', form.additionalInfo);
      fd.append('consent', String(form.consent));
      fd.append('resume', resumeFile);

      const res = await fetch('/api/v1/careers/apply', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (res.ok) {
        setConfirmation({ referenceNumber: data.referenceNumber, message: data.message });
        setForm({
          fullName: '',
          email: '',
          phone: '',
          highestQualification: '',
          experienceYears: '0',
          currentLocation: '',
          currentCompany: '',
          noticePeriod: '',
          linkedinUrl: '',
          portfolioUrl: '',
          coverLetter: '',
          additionalInfo: '',
          consent: false,
        });
        setResumeFile(null);
      } else {
        setSubmitError(data.error || 'Application could not be submitted.');
      }
    } catch {
      setSubmitError('Network error while submitting application.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-zinc-900 flex flex-col">
      <CorporateHeader activePath="/careers" />

      <main className="flex-1">
        {/* CAREERS HERO */}
        <section className="relative bg-zinc-950 text-white overflow-hidden">
          <div className="absolute inset-0">
            <Image
              src="/images/maa-mahamaya/plant-aerial-rolling-mill.png"
              alt="Maa Mahamaya Industries Limited Manufacturing Complex"
              fill
              priority
              className="object-cover opacity-30"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-zinc-950 via-zinc-950/90 to-zinc-950/50" />
          </div>
          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-24 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-600/20 border border-red-500/40 text-red-300 text-xs font-bold uppercase tracking-wider">
              <Users className="h-3.5 w-3.5" /> Careers at Maa Mahamaya Industries Limited
            </div>
            <h1 className="text-4xl sm:text-5xl font-black tracking-tight max-w-3xl leading-[1.1]">
              Build Your Career With <span className="text-red-500">Mangal TMT</span>
            </h1>
            <p className="text-base sm:text-lg text-zinc-300 max-w-2xl leading-relaxed">
              Join a team contributing to steel manufacturing, technology, infrastructure and industrial growth.
              Explore opportunities to learn, grow and build your career with Maa Mahamaya Industries Limited.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <a
                href="#open-positions"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm transition-colors"
              >
                View Open Positions <ArrowRight className="h-4 w-4" />
              </a>
              <button
                type="button"
                onClick={() => openApplyModal('', 'General Application (Future Opportunities)')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-white font-semibold text-sm transition-colors"
              >
                Submit General Profile
              </button>
            </div>
          </div>
        </section>

        {/* WHY WORK WITH US */}
        <section className="py-14 bg-zinc-50 border-b border-zinc-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="max-w-2xl">
              <div className="text-xs font-bold uppercase tracking-widest text-red-600">Why Work With Us</div>
              <h2 className="text-2xl sm:text-3xl font-black text-zinc-900 mt-1">
                Opportunities Across Integrated Steel &amp; Corporate Functions
              </h2>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
              {CAREER_AREAS.map((area) => (
                <div key={area} className="bg-white rounded-xl p-4 border border-zinc-200 flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-zinc-800">
                  <CheckCircle2 className="h-4 w-4 text-red-600 shrink-0" />
                  <span>{area}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* JOB OPENINGS */}
        <section id="open-positions" className="py-16 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-widest text-red-600">Current Opportunities</div>
                <h2 className="text-3xl font-black text-zinc-900 mt-1">Open Positions</h2>
              </div>
              <div className="flex flex-wrap gap-2">
                <div className="relative">
                  <Search className="h-4 w-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search roles..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-9 pr-3 py-2 rounded-lg border border-zinc-300 text-xs focus:outline-none focus:ring-2 focus:ring-red-500"
                  />
                </div>
                <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} aria-label="Filter by Department" className="px-3 py-2 rounded-lg border border-zinc-300 text-xs bg-white">
                  <option value="ALL">All Departments</option>
                  {departments.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
                <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} aria-label="Filter by Job Type" className="px-3 py-2 rounded-lg border border-zinc-300 text-xs bg-white">
                  <option value="ALL">All Job Types</option>
                  {jobTypes.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                <select value={locFilter} onChange={(e) => setLocFilter(e.target.value)} aria-label="Filter by Location" className="px-3 py-2 rounded-lg border border-zinc-300 text-xs bg-white">
                  <option value="ALL">All Locations</option>
                  {locations.map((l) => <option key={l} value={l}>{l}</option>)}
                </select>
                <select value={expFilter} onChange={(e) => setExpFilter(e.target.value)} aria-label="Filter by Experience Level" className="px-3 py-2 rounded-lg border border-zinc-300 text-xs bg-white">
                  <option value="ALL">All Experience Levels</option>
                  {expLevels.map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
              </div>
            </div>

            {loading ? (
              <div className="p-12 text-center text-sm text-zinc-500">Loading current openings...</div>
            ) : filteredJobs.length === 0 ? (
              <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-10 text-center space-y-4">
                <Briefcase className="h-10 w-10 text-zinc-400 mx-auto" />
                <p className="text-base font-bold text-zinc-900">
                  No current openings available. You can still submit your profile for future opportunities.
                </p>
                <button
                  type="button"
                  onClick={() => openApplyModal('', 'General Application (Future Opportunities)')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold"
                >
                  Submit General Application <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredJobs.map((job) => (
                  <article key={job.id} className="rounded-2xl border border-zinc-200 p-6 bg-white shadow-sm hover:border-red-300 transition-colors space-y-4">
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-xl font-bold text-zinc-900">{job.title}</h3>
                          {job.code && <span className="px-2 py-0.5 rounded bg-zinc-100 text-zinc-600 text-[11px] font-mono">{job.code}</span>}
                        </div>
                        <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-600 pt-1">
                          {job.department?.name && (
                            <span className="inline-flex items-center gap-1"><Building2 className="h-3.5 w-3.5 text-red-600" /> {job.department.name}</span>
                          )}
                          <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5 text-red-600" /> {job.location}</span>
                          <span className="inline-flex items-center gap-1"><Briefcase className="h-3.5 w-3.5 text-red-600" /> {job.jobType} · {job.experienceLevel} ({job.experienceYears}+ yrs)</span>
                          <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5 text-red-600" /> Vacancies: {job.vacancies}</span>
                          {job.closingDate && (
                            <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5 text-red-600" /> Deadline: {new Date(job.closingDate).toLocaleDateString('en-IN')}</span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => openApplyModal(job.id, job.title)}
                        className="shrink-0 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-colors"
                      >
                        Apply Now <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="text-sm text-zinc-700 leading-relaxed">{job.description}</p>
                    <div className="grid md:grid-cols-2 gap-4 text-xs text-zinc-600 pt-2 border-t border-zinc-100">
                      {job.responsibilities && (
                        <div>
                          <div className="font-bold text-zinc-900 mb-1">Key Responsibilities</div>
                          <p className="whitespace-pre-line">{job.responsibilities}</p>
                        </div>
                      )}
                      {(job.requirements || job.qualification || job.skills) && (
                        <div className="space-y-1">
                          <div className="font-bold text-zinc-900">Requirements &amp; Skills</div>
                          {job.qualification && <p><strong>Qualification:</strong> {job.qualification}</p>}
                          {job.skills && <p><strong>Skills:</strong> {job.skills}</p>}
                          {job.requirements && <p className="whitespace-pre-line">{job.requirements}</p>}
                        </div>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>

      {/* JOB APPLICATION MODAL */}
      {applyTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto" role="dialog" aria-modal="true">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 sm:p-8 my-8 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-zinc-200 pb-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-red-600">Job Application</div>
                <h3 className="text-xl font-black text-zinc-900">{applyTarget.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setApplyTarget(null)}
                aria-label="Close application form"
                className="p-1.5 rounded-lg hover:bg-zinc-100 text-zinc-500"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {confirmation ? (
              <div className="py-6 space-y-4 text-center">
                <CheckCircle2 className="h-12 w-12 text-emerald-600 mx-auto" />
                <h4 className="text-lg font-bold text-zinc-900">Application Submitted Successfully</h4>
                <div className="inline-block px-4 py-2 rounded-lg bg-zinc-100 font-mono text-sm font-bold text-zinc-900">
                  Reference: {confirmation.referenceNumber}
                </div>
                <p className="text-sm text-zinc-600 max-w-md mx-auto">{confirmation.message}</p>
                <button
                  type="button"
                  onClick={() => setApplyTarget(null)}
                  className="px-6 py-2.5 rounded-xl bg-zinc-900 text-white text-sm font-bold"
                >
                  Close
                </button>
              </div>
            ) : (
              <form onSubmit={handleApplySubmit} className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">Full Name *</label>
                    <input required type="text" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">Email Address *</label>
                    <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">Mobile Number *</label>
                    <input required type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">Highest Qualification *</label>
                    <input required type="text" value={form.highestQualification} onChange={(e) => setForm({ ...form, highestQualification: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">Total Experience (Years) *</label>
                    <input required type="number" min="0" step="0.5" value={form.experienceYears} onChange={(e) => setForm({ ...form, experienceYears: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">Current Location</label>
                    <input type="text" value={form.currentLocation} onChange={(e) => setForm({ ...form, currentLocation: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">Previous / Current Company</label>
                    <input type="text" value={form.currentCompany} onChange={(e) => setForm({ ...form, currentCompany: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">Notice Period</label>
                    <input type="text" placeholder="e.g. 30 days / Immediate" value={form.noticePeriod} onChange={(e) => setForm({ ...form, noticePeriod: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">LinkedIn Profile</label>
                    <input type="url" value={form.linkedinUrl} onChange={(e) => setForm({ ...form, linkedinUrl: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">Portfolio URL</label>
                    <input type="url" value={form.portfolioUrl} onChange={(e) => setForm({ ...form, portfolioUrl: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Resume / CV (PDF, DOC, DOCX · Max 10 MB) *</label>
                  <div className="flex items-center gap-3">
                    <input
                      required
                      type="file"
                      accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                      onChange={(e) => setResumeFile(e.target.files?.[0] || null)}
                      className="text-xs text-zinc-700"
                    />
                    {resumeFile && (
                      <span className="inline-flex items-center gap-1 text-xs text-emerald-700 font-medium">
                        <FileText className="h-3.5 w-3.5" /> {resumeFile.name}
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Cover Letter / Additional Information</label>
                  <textarea rows={3} value={form.coverLetter} onChange={(e) => setForm({ ...form, coverLetter: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm" />
                </div>

                <label className="flex items-start gap-2 text-xs text-zinc-700 cursor-pointer">
                  <input
                    required
                    type="checkbox"
                    checked={form.consent}
                    onChange={(e) => setForm({ ...form, consent: e.target.checked })}
                    className="mt-0.5"
                  />
                  <span>
                    I confirm that the information provided is accurate and consent to Maa Mahamaya Industries Limited
                    processing my application and resume for recruitment purposes.
                  </span>
                </label>

                {submitError && (
                  <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-red-800">
                    {submitError}
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setApplyTarget(null)} className="px-4 py-2 rounded-lg border border-zinc-300 text-xs font-semibold text-zinc-700">
                    Cancel
                  </button>
                  <button type="submit" disabled={submitting} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs font-bold">
                    {submitting ? 'Submitting...' : 'Submit Application'} <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      <CorporateFooter />
    </div>
  );
}
