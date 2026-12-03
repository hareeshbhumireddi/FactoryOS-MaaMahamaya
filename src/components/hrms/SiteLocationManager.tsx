'use client';

import React, { useCallback, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { MapPin, Plus, QrCode, RefreshCw, Save, ShieldCheck } from 'lucide-react';

interface SiteLocation {
  id: string;
  name: string;
  code: string;
  address: string | null;
  latitude: number;
  longitude: number;
  geofenceRadiusMeters: number;
  maxGpsAccuracyMeters: number;
  outsideGeofencePolicy: string;
  qrVerificationMode?: string;
  qrToken?: string | null;
  qrRotatedAt?: string | null;
  qrExpiresAt?: string | null;
  status: string;
  _count?: { employees: number };
}

export function SiteLocationManager() {
  const [sites, setSites] = useState<SiteLocation[]>([]);
  const [qrImages, setQrImages] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [newSite, setNewSite] = useState({
    name: '',
    code: '',
    address: '',
    latitude: '22.7196',
    longitude: '75.8577',
    geofenceRadiusMeters: '100',
    maxGpsAccuracyMeters: '150',
    outsideGeofencePolicy: 'STRICT_REJECT',
  });

  const buildQrPreviews = useCallback(async (siteList: SiteLocation[]) => {
    const entries: Record<string, string> = {};
    for (const s of siteList) {
      if (s.qrToken) {
        try {
          entries[s.id] = await QRCode.toDataURL(s.qrToken, { width: 120, margin: 1 });
        } catch {
          // ignore QR preview failure
        }
      }
    }
    setQrImages(entries);
  }, []);

  const loadSites = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/v1/sites');
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data) ? data : [];
        setSites(list);
        await buildQrPreviews(list);
      }
    } catch (err) {
      console.error('Failed to load sites:', err);
    } finally {
      setLoading(false);
    }
  }, [buildQrPreviews]);

  useEffect(() => {
    let active = true;
    fetch('/api/v1/sites')
      .then(async (res) => {
        if (res.ok && active) {
          const data = await res.json();
          const list = Array.isArray(data) ? data : [];
          setSites(list);
          await buildQrPreviews(list);
        }
      })
      .catch((err) => console.error('Failed to load sites:', err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [buildQrPreviews]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      const res = await fetch('/api/v1/sites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newSite),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not create site location.');
      setFeedback({ type: 'success', text: `Site "${data.name}" configured.` });
      setShowCreate(false);
      setNewSite({
        name: '',
        code: '',
        address: '',
        latitude: '22.7196',
        longitude: '75.8577',
        geofenceRadiusMeters: '250',
        maxGpsAccuracyMeters: '150',
        outsideGeofencePolicy: 'FLAG_FOR_REVIEW',
      });
      loadSites();
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Failed to save site.' });
    }
  };

  const handleUpdateSite = async (
    site: SiteLocation,
    updates: Partial<SiteLocation> & { rotateQrToken?: boolean; qrExpiresInHours?: number | null },
  ) => {
    setFeedback(null);
    try {
      const res = await fetch('/api/v1/sites', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: site.id, ...updates }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update site settings.');
      setFeedback({ type: 'success', text: `Updated geofence policy for ${site.name}.` });
      loadSites();
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Failed to update site.' });
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <MapPin className="h-4 w-4 text-emerald-400" /> Plant Sites & Attendance Geofence Policies
          </h3>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Configure plant coordinates, allowable radius, GPS accuracy threshold, and outside-geofence policy. GPS is evaluated as a security signal alongside server timestamps.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate(!showCreate)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-3 py-2 font-semibold text-white"
        >
          <Plus className="h-3.5 w-3.5" /> Add Plant Site
        </button>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-2.5 ${feedback.type === 'success'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
              : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
            }`}
        >
          {feedback.text}
        </div>
      )}

      {showCreate && (
        <form onSubmit={handleCreate} className="rounded-xl border border-slate-700 bg-slate-900 p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-slate-400 font-semibold mb-1">Site Name *</label>
              <input
                required
                value={newSite.name}
                onChange={(e) => setNewSite({ ...newSite, name: e.target.value })}
                placeholder="e.g. Unit 2 Forging Plant"
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 font-semibold mb-1">Site Code</label>
              <input
                value={newSite.code}
                onChange={(e) => setNewSite({ ...newSite, code: e.target.value })}
                placeholder="SITE-UNIT2"
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-400 font-semibold mb-1">Outside Geofence Policy</label>
              <select
                value={newSite.outsideGeofencePolicy}
                onChange={(e) => setNewSite({ ...newSite, outsideGeofencePolicy: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
              >
                <option value="FLAG_FOR_REVIEW">Flag / Pending Review (Do not count Present)</option>
                <option value="STRICT_REJECT">Strict Reject Check-In</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-slate-400 font-semibold mb-1">Latitude *</label>
              <input
                required
                type="number"
                step="any"
                value={newSite.latitude}
                onChange={(e) => setNewSite({ ...newSite, latitude: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-400 font-semibold mb-1">Longitude *</label>
              <input
                required
                type="number"
                step="any"
                value={newSite.longitude}
                onChange={(e) => setNewSite({ ...newSite, longitude: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-400 font-semibold mb-1">Radius (meters)</label>
              <input
                required
                type="number"
                min={50}
                max={100}
                value={newSite.geofenceRadiusMeters}
                onChange={(e) => setNewSite({ ...newSite, geofenceRadiusMeters: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-400 font-semibold mb-1">Max Accuracy (m)</label>
              <input
                required
                type="number"
                min={10}
                max={2000}
                value={newSite.maxGpsAccuracyMeters}
                onChange={(e) => setNewSite({ ...newSite, maxGpsAccuracyMeters: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white font-mono"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowCreate(false)} className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300">
              Cancel
            </button>
            <button type="submit" className="inline-flex items-center gap-1 px-4 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold">
              <Save className="h-3.5 w-3.5" /> Save Site
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="p-4 text-slate-400">Loading sites...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sites.map((site) => (
            <div key={site.id} className="rounded-xl border border-slate-800 bg-slate-900 p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-bold text-white text-sm flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-emerald-400" />
                    <span>{site.name}</span>
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono">
                    {site.code} · {site.latitude.toFixed(4)}, {site.longitude.toFixed(4)}
                  </div>
                </div>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${site.status === 'Active' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-slate-800 text-slate-400'}`}>
                  {site.status}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 bg-slate-950 p-2.5 rounded-lg border border-slate-800 text-center">
                <div>
                  <div className="text-[10px] text-slate-400">Geofence Radius</div>
                  <div className="font-mono font-bold text-white">{site.geofenceRadiusMeters} m</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">GPS Accuracy Limit</div>
                  <div className="font-mono font-bold text-white">±{site.maxGpsAccuracyMeters} m</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">Assigned Staff</div>
                  <div className="font-mono font-bold text-indigo-300">{site._count?.employees ?? 0}</div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <select
                  aria-label={`Geofence policy for ${site.name}`}
                  value={site.outsideGeofencePolicy}
                  onChange={(e) => handleUpdateSite(site, { outsideGeofencePolicy: e.target.value })}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-slate-200 text-[11px]"
                >
                  <option value="FLAG_FOR_REVIEW">Policy: Flag Outside Geofence</option>
                  <option value="STRICT_REJECT">Policy: Reject Outside Geofence</option>
                </select>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleUpdateSite(site, {
                        geofenceRadiusMeters: site.geofenceRadiusMeters === 100 ? 50 : 100,
                      })
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-950 hover:bg-slate-800 text-[11px] text-indigo-300"
                  >
                    Toggle 50m/100m
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleUpdateSite(site, { status: site.status === 'Active' ? 'Inactive' : 'Active' })
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-950 hover:bg-slate-800 text-[11px] text-slate-300"
                  >
                    {site.status === 'Active' ? 'Deactivate' : 'Activate'}
                  </button>
                </div>
              </div>

              {/* Site Gate QR Attendance Controls (SEC-07) */}
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-3 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1.5 flex-1 min-w-[200px]">
                  <div className="flex items-center gap-1.5 font-semibold text-indigo-300 text-[11px]">
                    <QrCode className="h-3.5 w-3.5" /> Site Check-In QR Gate
                  </div>
                  <div className="flex flex-wrap gap-2 items-center">
                    <select
                      aria-label={`Site QR mode for ${site.name}`}
                      value={site.qrVerificationMode || 'OPTIONAL'}
                      onChange={(e) => handleUpdateSite(site, { qrVerificationMode: e.target.value })}
                      className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-[11px] text-white"
                    >
                      <option value="DISABLED">QR: Disabled</option>
                      <option value="OPTIONAL">QR: Optional Bonus Signal</option>
                      <option value="REQUIRED">QR: Required With Geofence</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => handleUpdateSite(site, { rotateQrToken: true })}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 hover:bg-indigo-500/25 text-[11px]"
                    >
                      <RefreshCw className="h-3 w-3" /> Rotate Site QR
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateSite(site, {
                          qrExpiresInHours: site.qrExpiresAt ? null : 24,
                        })
                      }
                      className="px-2 py-1 rounded border border-slate-700 bg-slate-900 text-[11px] text-slate-300 hover:bg-slate-800"
                    >
                      {site.qrExpiresAt ? 'Set Static (No Expiry)' : 'Set 24h Expiry'}
                    </button>
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {site.qrExpiresAt
                      ? `Expires: ${new Date(site.qrExpiresAt).toLocaleString('en-IN')}`
                      : 'Static poster token (valid until rotated by HR/Admin)'}
                  </div>
                </div>
                {qrImages[site.id] && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={qrImages[site.id]}
                    alt={`Gate QR for ${site.code}`}
                    className="h-16 w-16 rounded border border-slate-700 bg-white p-0.5 shrink-0"
                  />
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
