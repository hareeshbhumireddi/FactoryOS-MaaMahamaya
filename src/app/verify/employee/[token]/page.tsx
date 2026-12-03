'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { ShieldCheck, ShieldAlert, XCircle, Building2, MapPin, Calendar, Award, BadgeCheck } from 'lucide-react';
import { FactoryOSLogo } from '@/components/factoryos-logo';

interface VerificationPayload {
  valid: boolean;
  verificationStatus: 'ACTIVE_VERIFIED' | 'INACTIVE_EMPLOYEE' | 'INVALID_TOKEN';
  verifiedAt?: string;
  message?: string;
  company?: {
    name: string;
    code: string;
    industryType?: string | null;
  };
  employee?: {
    employeeCode: string;
    fullName: string;
    designation: string;
    department: string;
    employmentType: string;
    joiningDateFormatted: string;
    tenureLabel: string;
    status: string;
    siteName: string | null;
    siteCode: string | null;
  };
}

export default function VerifyEmployeeQrPage() {
  const params = useParams<{ token: string }>();
  const token = params?.token;
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState<VerificationPayload | null>(null);

  useEffect(() => {
    let active = true;
    async function verify() {
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const res = await fetch(`/api/v1/employees/verify/${encodeURIComponent(token)}`);
        const data = await res.json();
        if (active) setResult(data);
      } catch {
        if (active) {
          setResult({
            valid: false,
            verificationStatus: 'INVALID_TOKEN',
            message: 'Unable to reach verification gateway.',
          });
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    verify();
    return () => {
      active = false;
    };
  }, [token]);

  const status = result?.verificationStatus || 'INVALID_TOKEN';

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl overflow-hidden">
        <div className="bg-slate-950/90 px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <FactoryOSLogo size={26} variant="dark" />
          <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
            ID Gate Verification
          </span>
        </div>

        <div className="p-6 space-y-5">
          {loading ? (
            <div className="py-12 text-center text-xs text-slate-400">
              Validating personnel verification token...
            </div>
          ) : status === 'ACTIVE_VERIFIED' && result?.employee ? (
            <>
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 flex items-center gap-3">
                <ShieldCheck className="h-8 w-8 text-emerald-400 shrink-0" />
                <div>
                  <div className="text-sm font-bold text-emerald-300">Active Employee Verified</div>
                  <p className="text-[11px] text-emerald-200/80">
                    Token matches an active employment record.
                  </p>
                </div>
              </div>

              <div className="space-y-1 text-center py-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-mono text-indigo-300 bg-indigo-500/10 border border-indigo-500/20 px-3 py-1 rounded-full">
                  <BadgeCheck className="h-3.5 w-3.5" />
                  {result.employee.employeeCode}
                </div>
                <h1 className="text-xl font-bold text-white pt-1">{result.employee.fullName}</h1>
                <p className="text-xs text-slate-300">
                  {result.employee.designation} · {result.employee.department}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-800 bg-slate-950 p-4 text-xs">
                <div>
                  <div className="text-[10px] text-slate-500 uppercase flex items-center gap-1">
                    <Building2 className="h-3 w-3" /> Organization
                  </div>
                  <div className="font-semibold text-white mt-0.5">{result.company?.name}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500 uppercase">Status</div>
                  <div className="font-bold text-emerald-400 mt-0.5">{result.employee.status}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500 uppercase flex items-center gap-1">
                    <Calendar className="h-3 w-3" /> Joining Date
                  </div>
                  <div className="font-semibold text-slate-200 mt-0.5">
                    {result.employee.joiningDateFormatted}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500 uppercase flex items-center gap-1">
                    <Award className="h-3 w-3" /> Service
                  </div>
                  <div className="font-semibold text-slate-200 mt-0.5">
                    {result.employee.tenureLabel}
                  </div>
                </div>
                {result.employee.siteName && (
                  <div className="col-span-2 pt-2 border-t border-slate-800">
                    <div className="text-[10px] text-slate-500 uppercase flex items-center gap-1">
                      <MapPin className="h-3 w-3" /> Authorized Plant / Site
                    </div>
                    <div className="font-semibold text-slate-200 mt-0.5">
                      {result.employee.siteName} ({result.employee.siteCode})
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : status === 'INACTIVE_EMPLOYEE' && result?.employee ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 flex items-center gap-3">
                <ShieldAlert className="h-8 w-8 text-amber-400 shrink-0" />
                <div>
                  <div className="text-sm font-bold text-amber-300">
                    Inactive Employee Record ({result.employee.status})
                  </div>
                  <p className="text-[11px] text-amber-200/80">{result.message}</p>
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-4 text-xs space-y-1">
                <div className="font-bold text-white">{result.employee.fullName}</div>
                <div className="font-mono text-slate-400">
                  {result.employee.employeeCode} · {result.company?.name}
                </div>
                <div className="text-rose-400 font-semibold pt-1">
                  Status: {result.employee.status}
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-5 text-center space-y-2">
              <XCircle className="h-10 w-10 text-rose-400 mx-auto" />
              <div className="text-sm font-bold text-rose-300">Invalid or Revoked ID Card</div>
              <p className="text-xs text-rose-200/80">
                {result?.message || 'This QR verification token is invalid, expired, or has been revoked.'}
              </p>
            </div>
          )}

          <div className="text-[10px] text-center text-slate-500 border-t border-slate-800 pt-4">
            Privacy Notice: Verification exposes employment status only. Sensitive IDs (Aadhaar, PAN, bank details, and HR vault documents) are strictly restricted.
          </div>
        </div>
      </div>
    </div>
  );
}
