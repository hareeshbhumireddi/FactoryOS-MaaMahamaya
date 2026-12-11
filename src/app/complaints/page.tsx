'use client';

import React, { useState } from 'react';
import { CorporateHeader } from '@/components/public/CorporateHeader';
import { CorporateFooter } from '@/components/public/CorporateFooter';
import { CheckCircle2, FileText, Send, Trash2, Upload } from 'lucide-react';

const VILLAGE_CATEGORIES = [
  'Water Supply Problem',
  'Road and Infrastructure Issues',
  'Pollution',
  'Dust and Air Quality',
  'Noise Pollution',
  'Industrial Emissions and Environmental Concerns',
  'Drainage and Sewage Problems',
  'Transportation Issues',
  'Public Safety Concerns',
  'Employment-Related Requests',
  'Community Development',
  'Waste Disposal and Sanitation',
  'Other',
] as const;

const MAX_FILES = 5;
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

interface SelectedFile {
  file: File;
  previewUrl: string | null;
}

interface ConfirmationData {
  complaintNumber: string;
  recordedDate: string;
  categoryName: string;
  villageName: string;
}

export default function PublicComplaintsPage() {
  const [categoryName, setCategoryName] = useState<string>('');
  const [customCategory, setCustomCategory] = useState('');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');

  const [villageName, setVillageName] = useState('');
  const [mandal, setMandal] = useState('');
  const [district, setDistrict] = useState('');
  const [landmark, setLandmark] = useState('');

  const [complainantName, setComplainantName] = useState('');
  const [complainantContact, setComplainantContact] = useState('');
  const [complainantEmail, setComplainantEmail] = useState('');

  const [attachments, setAttachments] = useState<SelectedFile[]>([]);
  const [acknowledged, setAcknowledged] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<ConfirmationData | null>(null);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    if (attachments.length + files.length > MAX_FILES) {
      setError(`You can upload a maximum of ${MAX_FILES} supporting files.`);
      e.target.value = '';
      return;
    }

    const next: SelectedFile[] = [];
    for (const file of files) {
      if (!ALLOWED_TYPES.has(file.type)) {
        setError(`Unsupported file format for "${file.name}". Allowed: JPG, JPEG, PNG, WEBP, PDF.`);
        e.target.value = '';
        return;
      }
      if (file.size > MAX_FILE_SIZE) {
        setError(`"${file.name}" exceeds the 10 MB per-file limit.`);
        e.target.value = '';
        return;
      }
      const previewUrl = file.type.startsWith('image/') ? URL.createObjectURL(file) : null;
      next.push({ file, previewUrl });
    }

    setAttachments((prev) => [...prev, ...next]);
    e.target.value = '';
  };

  const removeAttachment = (index: number) => {
    setAttachments((prev) => {
      const target = prev[index];
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, i) => i !== index);
    });
  };

  const resetForm = () => {
    attachments.forEach((a) => {
      if (a.previewUrl) URL.revokeObjectURL(a.previewUrl);
    });
    setCategoryName('');
    setCustomCategory('');
    setSubject('');
    setDescription('');
    setVillageName('');
    setMandal('');
    setDistrict('');
    setLandmark('');
    setComplainantName('');
    setComplainantContact('');
    setComplainantEmail('');
    setAttachments([]);
    setAcknowledged(false);
    setError(null);
    setConfirmation(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!categoryName) {
      setError('Please select a Village Complaint Category.');
      return;
    }
    if (categoryName === 'Other' && !customCategory.trim()) {
      setError('Please specify the complaint category.');
      return;
    }
    if (!acknowledged) {
      setError('Please confirm the privacy and information accuracy acknowledgement.');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('categoryName', categoryName);
      if (categoryName === 'Other') formData.append('customCategory', customCategory.trim());
      formData.append('subject', subject.trim());
      formData.append('description', description.trim());
      formData.append('villageName', villageName.trim());
      formData.append('mandal', mandal.trim());
      formData.append('district', district.trim());
      if (landmark.trim()) formData.append('landmark', landmark.trim());
      if (complainantName.trim()) formData.append('complainantName', complainantName.trim());
      if (complainantContact.trim()) formData.append('complainantContact', complainantContact.trim());
      if (complainantEmail.trim()) formData.append('complainantEmail', complainantEmail.trim());
      attachments.forEach((item) => formData.append('files', item.file));

      const res = await fetch('/api/v1/public/complaints', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to submit complaint.');
        return;
      }

      setConfirmation(data);
    } catch {
      setError('Network error while submitting complaint. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-zinc-50 text-zinc-900">
      <CorporateHeader />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="mb-8 space-y-2">
          <div className="text-xs font-bold uppercase tracking-widest text-red-600">
            Community Grievance Portal · Maa Mahamaya Industries Limited
          </div>
          <h1 className="text-3xl font-black tracking-tight text-zinc-900">
            Village-Level Complaint Registration
          </h1>
          <p className="text-sm text-zinc-600">
            Report village or community concerns surrounding our manufacturing facility. All submissions are reviewed by our authorized community-relations and administrative team.
          </p>
        </div>

        {confirmation ? (
          <div className="bg-white rounded-2xl border border-emerald-200 p-8 space-y-6 shadow-sm">
            <div className="text-center space-y-3">
              <CheckCircle2 className="h-12 w-12 text-emerald-600 mx-auto" />
              <h2 className="text-2xl font-bold text-zinc-900">
                Your complaint has been submitted successfully.
              </h2>
              <p className="text-sm text-zinc-600">
                Your complaint has been recorded and will be reviewed by the authorized team.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 bg-zinc-50 rounded-xl p-4 border border-zinc-200 text-sm">
              <div>
                <div className="text-xs text-zinc-500">Complaint Reference ID</div>
                <div className="font-mono font-bold text-zinc-900">{confirmation.complaintNumber}</div>
              </div>
              <div>
                <div className="text-xs text-zinc-500">Submission Date</div>
                <div className="font-semibold text-zinc-900">
                  {new Date(confirmation.recordedDate).toLocaleDateString()}
                </div>
              </div>
              <div>
                <div className="text-xs text-zinc-500">Complaint Category</div>
                <div className="font-semibold text-zinc-900">{confirmation.categoryName}</div>
              </div>
              <div>
                <div className="text-xs text-zinc-500">Village Name</div>
                <div className="font-semibold text-zinc-900">{confirmation.villageName}</div>
              </div>
            </div>

            <div className="text-center">
              <button
                onClick={resetForm}
                className="px-5 py-2.5 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700"
              >
                Submit Another Complaint
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-zinc-200 p-6 sm:p-8 space-y-8 shadow-sm">
            {error && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium">
                {error}
              </div>
            )}

            <section className="space-y-4">
              <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-900 border-b border-zinc-200 pb-2">
                Section A – Complaint Information
              </h2>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Village Complaint Category *</label>
                <select
                  required
                  value={categoryName}
                  onChange={(e) => setCategoryName(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-zinc-300 bg-white text-sm"
                >
                  <option value="">Select a category...</option>
                  {VILLAGE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              {categoryName === 'Other' && (
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Specify Complaint Category *</label>
                  <input
                    type="text"
                    required
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value)}
                    placeholder="Please specify the issue category"
                    className="w-full px-3 py-2.5 rounded-xl border border-zinc-300 bg-white text-sm"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Complaint Subject *</label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Brief summary of the complaint"
                  className="w-full px-3 py-2.5 rounded-xl border border-zinc-300 bg-white text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Detailed Complaint Description *</label>
                <textarea
                  required
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the issue, location, and impact in detail..."
                  className="w-full px-3 py-2.5 rounded-xl border border-zinc-300 bg-white text-sm"
                />
              </div>
            </section>

            <section className="space-y-4">
              <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-900 border-b border-zinc-200 pb-2">
                Section B – Location Information
              </h2>

              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Village Name *</label>
                  <input
                    type="text"
                    required
                    value={villageName}
                    onChange={(e) => setVillageName(e.target.value)}
                    placeholder="e.g., R.G. Peta"
                    className="w-full px-3 py-2.5 rounded-xl border border-zinc-300 bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Mandal *</label>
                  <input
                    type="text"
                    required
                    value={mandal}
                    onChange={(e) => setMandal(e.target.value)}
                    placeholder="e.g., L. Kota"
                    className="w-full px-3 py-2.5 rounded-xl border border-zinc-300 bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">District *</label>
                  <input
                    type="text"
                    required
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    placeholder="e.g., Vizianagaram"
                    className="w-full px-3 py-2.5 rounded-xl border border-zinc-300 bg-white text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Nearby Location / Landmark (Optional)</label>
                <input
                  type="text"
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  placeholder="e.g., Near Panchayat Office or Main Road"
                  className="w-full px-3 py-2.5 rounded-xl border border-zinc-300 bg-white text-sm"
                />
              </div>
            </section>

            <section className="space-y-4">
              <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-900 border-b border-zinc-200 pb-2">
                Section C – Complainant Information
              </h2>

              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Full Name (Optional)</label>
                  <input
                    type="text"
                    value={complainantName}
                    onChange={(e) => setComplainantName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full px-3 py-2.5 rounded-xl border border-zinc-300 bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Phone Number</label>
                  <input
                    type="tel"
                    value={complainantContact}
                    onChange={(e) => setComplainantContact(e.target.value)}
                    placeholder="e.g., 9876543210"
                    className="w-full px-3 py-2.5 rounded-xl border border-zinc-300 bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Email Address (Optional)</label>
                  <input
                    type="email"
                    value={complainantEmail}
                    onChange={(e) => setComplainantEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full px-3 py-2.5 rounded-xl border border-zinc-300 bg-white text-sm"
                  />
                </div>
              </div>
            </section>

            <section className="space-y-4">
              <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-900 border-b border-zinc-200 pb-2">
                Section D – Upload Supporting Evidence
              </h2>

              <label className="flex flex-col items-center justify-center border-2 border-dashed border-zinc-300 rounded-xl p-6 cursor-pointer hover:border-red-500 transition-colors bg-zinc-50">
                <Upload className="h-6 w-6 text-zinc-500 mb-2" />
                <span className="text-sm font-semibold text-zinc-800">Click to upload images or PDF documents</span>
                <span className="text-xs text-zinc-500 mt-1">
                  JPG, JPEG, PNG, WEBP, PDF · Max 10 MB per file · Up to {MAX_FILES} files
                </span>
                <input
                  type="file"
                  multiple
                  accept=".jpg,.jpeg,.png,.webp,.pdf"
                  onChange={handleFileSelect}
                  className="hidden"
                />
              </label>

              {attachments.length > 0 && (
                <div className="grid sm:grid-cols-2 gap-3">
                  {attachments.map((item, idx) => (
                    <div key={`${item.file.name}-${idx}`} className="flex items-center justify-between p-2.5 rounded-xl border border-zinc-200 bg-zinc-50">
                      <div className="flex items-center gap-3 min-w-0">
                        {item.previewUrl ? (
                          <img src={item.previewUrl} alt={item.file.name} className="h-10 w-10 rounded-lg object-cover shrink-0 border border-zinc-200" />
                        ) : (
                          <FileText className="h-8 w-8 text-red-600 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-zinc-900 truncate">{item.file.name}</div>
                          <div className="text-[11px] text-zinc-500">{(item.file.size / 1024).toFixed(1)} KB</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeAttachment(idx)}
                        className="p-1.5 rounded-lg text-zinc-500 hover:text-red-600 hover:bg-red-50"
                        aria-label={`Remove ${item.file.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="space-y-4 pt-2 border-t border-zinc-200">
              <label className="flex items-start gap-2.5 text-xs text-zinc-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={acknowledged}
                  onChange={(e) => setAcknowledged(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  I confirm that the information provided above is accurate to the best of my knowledge and consent to its review by Maa Mahamaya Industries Limited&apos;s authorized grievance team.
                </span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm transition-colors disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                {submitting ? 'Submitting Complaint...' : 'Submit Complaint'}
              </button>
            </section>
          </form>
        )}
      </main>

      <CorporateFooter />
    </div>
  );
}
