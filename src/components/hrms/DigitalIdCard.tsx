'use client';

import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  QrCode,
  Printer,
  Download,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  MapPin,
  Calendar,
  Award,
  Camera,
} from 'lucide-react';
import { FactoryOSLogo } from '@/components/factoryos-logo';
import { printDigitalIdCard } from '@/lib/digital-id-print';

export interface DigitalIdCardProps {
  employeeId: string;
  employeeCode: string;
  fullName: string;
  designation: string;
  department: string;
  employmentType: string;
  joiningDateFormatted: string;
  experienceLabel: string;
  status: string;
  siteName?: string | null;
  photoUrl?: string | null;
  qrVerificationToken: string | null;
  companyName: string;
  companyCode: string;
  canEditPhoto?: boolean;
  canRotateToken?: boolean;
  onUpdated?: () => void;
}

export function DigitalIdCard({
  employeeId,
  employeeCode,
  fullName,
  designation,
  department,
  employmentType,
  joiningDateFormatted,
  experienceLabel,
  status,
  siteName,
  photoUrl,
  qrVerificationToken,
  companyName,
  companyCode,
  canEditPhoto = false,
  canRotateToken = false,
  onUpdated,
}: DigitalIdCardProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [rotating, setRotating] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const verifyPath = qrVerificationToken ? `/verify/employee/${qrVerificationToken}` : '';
  const verifyUrl =
    typeof window !== 'undefined' && verifyPath
      ? `${window.location.origin}${verifyPath}`
      : verifyPath;

  useEffect(() => {
    let active = true;
    async function gen() {
      if (!verifyUrl) {
        setQrDataUrl('');
        return;
      }
      try {
        const url = await QRCode.toDataURL(verifyUrl, {
          width: 220,
          margin: 1,
          errorCorrectionLevel: 'M',
          color: { dark: '#0f172a', light: '#ffffff' },
        });
        if (active) setQrDataUrl(url);
      } catch (err) {
        console.error('QR generation failed:', err);
      }
    }
    gen();
    return () => {
      active = false;
    };
  }, [verifyUrl]);

  const handlePrintCard = () => {
    if (!qrDataUrl) return;
    try {
      printDigitalIdCard({
        companyName,
        companyCode,
        employeeCode,
        fullName,
        designation,
        department,
        joiningDateFormatted,
        experienceLabel,
        employmentType,
        status,
        siteName,
        photoDataUrl: photoUrl || null,
        qrDataUrl,
        verifyUrl,
      });
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Unable to open print window.');
    }
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `${employeeCode}-verification-qr.png`;
    link.click();
  };

  const handleRotateToken = async () => {
    setRotating(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/v1/employees/${employeeId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rotateQrToken: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not rotate QR token.');
      setMessage('QR verification token rotated. Previous QR codes are now revoked.');
      onUpdated?.();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Failed to rotate QR token.');
    } finally {
      setRotating(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setMessage(null);
    try {
      const fd = new FormData();
      fd.set('file', file);
      const res = await fetch(`/api/v1/employees/${employeeId}/photo`, {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Photo upload failed.');
      setMessage('Profile photo updated securely.');
      onUpdated?.();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Failed to upload photo.');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const initials =
    fullName
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p.charAt(0).toUpperCase())
      .join('') || 'EM';
  const isActive = status === 'Active';

  return (
    <div className="space-y-4">
      {message && (
        <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-2.5 text-xs text-indigo-300">
          {message}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,380px)_1fr] gap-6 items-start">
        {/* Visual Digital ID Card */}
        <div
          data-testid="digital-id-card"
          className="w-full max-w-[380px] mx-auto lg:mx-0 rounded-2xl overflow-hidden border border-slate-700 bg-slate-950 text-white shadow-2xl"
        >
          {/* Card Header */}
          <div className="bg-gradient-to-r from-indigo-950 via-slate-900 to-slate-950 px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <FactoryOSLogo size={28} iconOnly variant="dark" />
              <div className="min-w-0">
                <div className="text-xs font-extrabold uppercase tracking-wider text-white truncate">
                  {companyName}
                </div>
                <div className="text-[10px] text-sky-300 font-medium">
                  Digital Employee ID • {companyCode}
                </div>
              </div>
            </div>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 border ${
                isActive
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                  : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
              }`}
            >
              {status}
            </span>
          </div>

          {/* Card Body */}
          <div className="p-5 space-y-4">
            <div className="flex items-center gap-4">
              <div className="relative h-18 w-18 rounded-2xl bg-gradient-to-tr from-indigo-600 to-cyan-500 flex items-center justify-center text-xl font-black text-white overflow-hidden border-2 border-slate-700 shrink-0">
                {photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={photoUrl} alt={fullName} className="h-full w-full object-cover" />
                ) : (
                  initials
                )}
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-white truncate">{fullName}</h3>
                <p className="text-xs font-semibold text-indigo-300 truncate">{designation}</p>
                <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                  ID: <span className="text-slate-200 font-semibold">{employeeCode}</span>
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-800 bg-slate-900/80 p-3.5 text-xs">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400">Department</div>
                <div className="font-semibold text-slate-100 mt-0.5 truncate">{department}</div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400">Type</div>
                <div className="font-semibold text-slate-100 mt-0.5">{employmentType}</div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1">
                  <Calendar className="h-3 w-3 text-indigo-400" /> Joined
                </div>
                <div className="font-semibold text-slate-100 mt-0.5">{joiningDateFormatted}</div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1">
                  <Award className="h-3 w-3 text-emerald-400" /> Tenure
                </div>
                <div className="font-semibold text-emerald-300 mt-0.5 truncate" title={experienceLabel}>
                  {experienceLabel}
                </div>
              </div>
              {siteName && (
                <div className="col-span-2 pt-1 border-t border-slate-800/80">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1">
                    <MapPin className="h-3 w-3 text-sky-400" /> Assigned Plant / Site
                  </div>
                  <div className="font-semibold text-slate-100 mt-0.5">{siteName}</div>
                </div>
              )}
            </div>

            {/* Secure QR Verification Box */}
            <div className="rounded-xl bg-white text-slate-900 p-3 flex items-center gap-3.5">
              {qrDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={qrDataUrl}
                  alt={`QR Verification for ${employeeCode}`}
                  className="h-22 w-22 shrink-0 rounded"
                />
              ) : (
                <div className="h-22 w-22 shrink-0 bg-slate-100 rounded flex items-center justify-center">
                  <QrCode className="h-8 w-8 text-slate-400" />
                </div>
              )}
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-1 text-xs font-bold text-slate-900">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  <span>QR Gate Verification</span>
                </div>
                <p className="text-[10px] text-slate-600 leading-snug">
                  Scan to verify active employment status. Tokenized link reveals zero personal IDs, PAN, Aadhaar, or salary data.
                </p>
              </div>
            </div>
          </div>

          <div className="bg-slate-900/90 px-5 py-2.5 border-t border-slate-800 flex items-center justify-between text-[10px] text-slate-400 font-mono">
            <span>{companyCode} VERIFIED ID</span>
            <span>FACTORYOS AI</span>
          </div>
        </div>

        {/* Actions & Security Controls Panel */}
        <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 text-xs">
          <div>
            <h4 className="text-sm font-bold text-white flex items-center gap-2">
              <QrCode className="h-4 w-4 text-indigo-400" /> Digital ID Controls & Security
            </h4>
            <p className="text-slate-400 mt-1 leading-relaxed">
              Your QR verification code resolves to an opaque random token and validates real-time active status at the security gate without exposing sensitive HR records.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handlePrintCard}
              disabled={!qrDataUrl}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-3.5 py-2 font-semibold text-white transition disabled:opacity-50"
            >
              <Printer className="h-3.5 w-3.5" /> Print / Download ID Card
            </button>

            <button
              type="button"
              onClick={handleDownloadQr}
              disabled={!qrDataUrl}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 px-3.5 py-2 font-semibold text-slate-200 transition disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" /> Download QR PNG
            </button>

            {verifyPath && (
              <a
                href={verifyPath}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 hover:bg-slate-800 px-3.5 py-2 font-semibold text-sky-300 transition"
              >
                <ExternalLink className="h-3.5 w-3.5" /> Test Verification Page
              </a>
            )}
          </div>

          {(canEditPhoto || canRotateToken) && (
            <div className="pt-3 border-t border-slate-800 flex flex-wrap gap-3 items-center">
              {canEditPhoto && (
                <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 hover:bg-slate-800 px-3 py-2 font-semibold text-slate-200 cursor-pointer transition">
                  <Camera className="h-3.5 w-3.5 text-sky-400" />
                  <span>{uploadingPhoto ? 'Uploading...' : 'Upload ID Photo (PNG/JPG)'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,.png,.jpg,.jpeg"
                    disabled={uploadingPhoto}
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
              )}

              {canRotateToken && (
                <button
                  type="button"
                  onClick={handleRotateToken}
                  disabled={rotating}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 px-3 py-2 font-semibold text-amber-300 transition disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${rotating ? 'animate-spin' : ''}`} />
                  <span>Rotate / Revoke QR Token</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
