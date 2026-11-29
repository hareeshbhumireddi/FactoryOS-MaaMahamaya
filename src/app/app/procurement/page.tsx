'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { ShoppingCart, CheckCircle2, AlertTriangle, Plus, RefreshCw, FileText, ArrowRight, DollarSign, Users, PackageCheck } from 'lucide-react';

export default function ProcurementPage() {
  const [requisitions, setRequisitions] = useState<any[]>([]);
  const [quotations, setQuotations] = useState<any[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [rawMaterials, setRawMaterials] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'requisitions' | 'quotations' | 'pos' | 'grn'>('requisitions');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Modal controls
  const [showReqModal, setShowReqModal] = useState(false);
  const [showQuoteModal, setShowQuoteModal] = useState(false);
  const [showGRNModal, setShowGRNModal] = useState(false);

  // Form states
  const [selectedMaterial, setSelectedMaterial] = useState('');
  const [reqQuantity, setReqQuantity] = useState(100);
  const [reqUrgency, setReqUrgency] = useState('MEDIUM');

  // Quote state
  const [quoteReqId, setQuoteReqId] = useState('');
  const [quoteSupplierId, setQuoteSupplierId] = useState('');
  const [quoteUnitPrice, setQuoteUnitPrice] = useState(50);
  const [quoteLeadDays, setQuoteLeadDays] = useState(7);

  // GRN state
  const [grnPOId, setGrnPOId] = useState('');
  const [grnSupplierId, setGrnSupplierId] = useState('');
  const [grnMaterialId, setGrnMaterialId] = useState('');
  const [grnQuantity, setGrnQuantity] = useState(100);
  const [grnChallan, setGrnChallan] = useState('');

  const loadProcurement = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/v1/procurement');
      if (res.ok) {
        const data = await res.json();
        setRequisitions(data.requisitions || []);
        setQuotations(data.quotations || []);
        setPurchaseOrders(data.purchaseOrders || []);
        setSuppliers(data.suppliers || []);
        setRawMaterials(data.rawMaterials || []);
        setStats(data.stats || null);
        if (data.rawMaterials?.length > 0 && !selectedMaterial) {
          setSelectedMaterial(data.rawMaterials[0].id);
        }
        if (data.suppliers?.length > 0 && !quoteSupplierId) {
          setQuoteSupplierId(data.suppliers[0].id);
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [quoteSupplierId, selectedMaterial]);

  useEffect(() => {
    let ignore = false;
    async function init() {
      if (!ignore) {
        await loadProcurement();
      }
    }
    init();
    return () => {
      ignore = true;
    };
  }, [loadProcurement]);

  const handleCreateRequisition = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/v1/procurement', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'createRequisition',
          rawMaterialId: selectedMaterial,
          quantity: Number(reqQuantity),
          urgency: reqUrgency,
        }),
      });
      if (res.ok) {
        setMessage('Purchase Requisition logged successfully.');
        setShowReqModal(false);
        loadProcurement();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateQuotation = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/v1/procurement', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'createQuotation',
          requisitionId: quoteReqId,
          supplierId: quoteSupplierId,
          unitPrice: Number(quoteUnitPrice),
          totalAmount: Number(quoteUnitPrice) * 100,
          deliveryLeadDays: Number(quoteLeadDays),
        }),
      });
      if (res.ok) {
        setMessage('Supplier quotation submitted & linked to requisition.');
        setShowQuoteModal(false);
        loadProcurement();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSelectQuotation = async (quoteId: string) => {
    try {
      const res = await fetch('/api/v1/procurement', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'selectQuotation',
          id: quoteId,
          generatePO: true,
        }),
      });
      if (res.ok) {
        setMessage('Quotation awarded & official Purchase Order generated!');
        loadProcurement();
      }
    } catch {
      setMessage('Failed to award quotation.');
    }
  };

  const handleCreateGRN = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/v1/procurement', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'createGRN',
          purchaseOrderId: grnPOId || null,
          supplierId: grnSupplierId,
          rawMaterialId: grnMaterialId,
          quantityReceived: Number(grnQuantity),
          deliveryChallanNo: grnChallan,
        }),
      });
      if (res.ok) {
        setMessage('Goods Receipt Note (GRN) created & quarantined Material Batch spawned!');
        setShowGRNModal(false);
        loadProcurement();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 font-semibold text-xs uppercase tracking-wider">
            <ShoppingCart className="w-4 h-4" /> Supplier Relationship Management (SRM)
          </div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-white mt-1">
            Procurement & Vendor Operations
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Requisitions $\rightarrow$ Multi-vendor RFQ Quotations $\rightarrow$ Purchase Orders $\rightarrow$ Goods Receipt Notes (GRN).
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowReqModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-indigo-600/20 transition"
          >
            <Plus className="w-4 h-4" /> New Requisition
          </button>
          <button
            onClick={() => setShowGRNModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-emerald-600/20 transition"
          >
            <PackageCheck className="w-4 h-4" /> Receive Goods (GRN)
          </button>
          <button
            onClick={() => loadProcurement()}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900 text-slate-600 dark:text-slate-300 transition"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {message && (
        <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          {message}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Purchase Spend</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">₹{Number(stats?.totalSpend || 0).toLocaleString()}</p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">Active Purchase Orders</p>
          <p className="text-2xl font-bold text-indigo-600 dark:text-indigo-400 mt-1">{stats?.totalPOs || purchaseOrders.length}</p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">Pending Requisitions</p>
          <p className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">{stats?.pendingRequisitions || requisitions.length}</p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Vetted Suppliers</p>
          <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">{stats?.activeSuppliers || suppliers.length}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 gap-6">
        <button
          onClick={() => setActiveTab('requisitions')}
          className={`pb-3 text-sm font-semibold transition border-b-2 ${
            activeTab === 'requisitions' ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400' : 'border-transparent text-slate-500'
          }`}
        >
          Purchase Requisitions ({requisitions.length})
        </button>
        <button
          onClick={() => setActiveTab('quotations')}
          className={`pb-3 text-sm font-semibold transition border-b-2 ${
            activeTab === 'quotations' ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400' : 'border-transparent text-slate-500'
          }`}
        >
          Quotations Matrix ({quotations.length})
        </button>
        <button
          onClick={() => setActiveTab('pos')}
          className={`pb-3 text-sm font-semibold transition border-b-2 ${
            activeTab === 'pos' ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400' : 'border-transparent text-slate-500'
          }`}
        >
          Purchase Orders ({purchaseOrders.length})
        </button>
      </div>

      {/* Tab 1: Requisitions */}
      {activeTab === 'requisitions' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-xs uppercase tracking-wider text-slate-500 font-semibold">
                <th className="py-3 px-4">Requisition #</th>
                <th className="py-3 px-4">Raw Material</th>
                <th className="py-3 px-4">Quantity</th>
                <th className="py-3 px-4">Urgency</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Requested By</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {requisitions.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                  <td className="py-3 px-4 font-mono font-semibold text-indigo-600 dark:text-indigo-400">{r.requisitionNumber}</td>
                  <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">{r.rawMaterial?.name}</td>
                  <td className="py-3 px-4 font-mono">{r.quantity} {r.rawMaterial?.unit}</td>
                  <td className="py-3 px-4">
                    <span className={`px-2 py-0.5 rounded text-xs font-semibold ${
                      r.urgency === 'HIGH' ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-700'
                    }`}>{r.urgency}</span>
                  </td>
                  <td className="py-3 px-4 font-semibold text-xs text-indigo-500">{r.status}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-400">{r.requesterName}</td>
                  <td className="py-3 px-4 text-right">
                    <button
                      onClick={() => {
                        setQuoteReqId(r.id);
                        setShowQuoteModal(true);
                      }}
                      className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      + Add Quotation
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab 2: Quotations Matrix */}
      {activeTab === 'quotations' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-xs uppercase tracking-wider text-slate-500 font-semibold">
                <th className="py-3 px-4">Quote #</th>
                <th className="py-3 px-4">Supplier</th>
                <th className="py-3 px-4">Requisition</th>
                <th className="py-3 px-4">Unit Price</th>
                <th className="py-3 px-4">Lead Time</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Award</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {quotations.map((q) => (
                <tr key={q.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                  <td className="py-3 px-4 font-mono font-semibold text-indigo-600">{q.quoteNumber}</td>
                  <td className="py-3 px-4 font-medium">{q.supplier?.name}</td>
                  <td className="py-3 px-4 font-mono text-xs">{q.requisition?.requisitionNumber}</td>
                  <td className="py-3 px-4 font-mono font-bold">₹{q.unitPrice}</td>
                  <td className="py-3 px-4">{q.deliveryLeadDays} days</td>
                  <td className="py-3 px-4 font-semibold text-xs">{q.status}</td>
                  <td className="py-3 px-4 text-right">
                    {q.status === 'PENDING' && (
                      <button
                        onClick={() => handleSelectQuotation(q.id)}
                        className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold"
                      >
                        Award & PO
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab 3: Purchase Orders */}
      {activeTab === 'pos' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-xs uppercase tracking-wider text-slate-500 font-semibold">
                <th className="py-3 px-4">PO #</th>
                <th className="py-3 px-4">Supplier</th>
                <th className="py-3 px-4">Material</th>
                <th className="py-3 px-4">Quantity</th>
                <th className="py-3 px-4">Total Cost</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {purchaseOrders.map((po) => (
                <tr key={po.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                  <td className="py-3 px-4 font-mono font-semibold text-indigo-600">{po.orderNumber}</td>
                  <td className="py-3 px-4 font-medium">{po.supplier?.name}</td>
                  <td className="py-3 px-4">{po.rawMaterial?.name}</td>
                  <td className="py-3 px-4 font-mono">{po.quantity}</td>
                  <td className="py-3 px-4 font-mono font-bold">₹{po.totalCost?.toLocaleString()}</td>
                  <td className="py-3 px-4 font-semibold text-xs text-indigo-500">{po.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* New Requisition Modal */}
      {showReqModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Create Purchase Requisition</h3>
            <form onSubmit={handleCreateRequisition} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Raw Material</label>
                <select
                  value={selectedMaterial}
                  onChange={(e) => setSelectedMaterial(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-sm"
                >
                  {rawMaterials.map((m) => (
                    <option key={m.id} value={m.id}>{m.name} ({m.sku})</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Quantity</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={reqQuantity}
                    onChange={(e) => setReqQuantity(Number(e.target.value))}
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Urgency</label>
                  <select
                    value={reqUrgency}
                    onChange={(e) => setReqUrgency(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-sm"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High (Urgent)</option>
                  </select>
                </div>
              </div>
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowReqModal(false)}
                  className="px-4 py-2 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold"
                >
                  {submitting ? 'Creating...' : 'Submit Requisition'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Quotation Modal */}
      {showQuoteModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Record Supplier Quotation</h3>
            <form onSubmit={handleCreateQuotation} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Supplier</label>
                <select
                  value={quoteSupplierId}
                  onChange={(e) => setQuoteSupplierId(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-sm"
                >
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Unit Price (₹)</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={quoteUnitPrice}
                    onChange={(e) => setQuoteUnitPrice(Number(e.target.value))}
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Lead Time (Days)</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={quoteLeadDays}
                    onChange={(e) => setQuoteLeadDays(Number(e.target.value))}
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                </div>
              </div>
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowQuoteModal(false)}
                  className="px-4 py-2 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold"
                >
                  {submitting ? 'Recording...' : 'Save Quotation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Receive Goods (GRN) Modal */}
      {showGRNModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-900/60 rounded-2xl p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <PackageCheck className="w-5 h-5 text-emerald-500" /> Inward Goods Receipt Note (GRN)
            </h3>
            <form onSubmit={handleCreateGRN} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Supplier</label>
                <select
                  value={grnSupplierId || (suppliers[0]?.id || '')}
                  onChange={(e) => setGrnSupplierId(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-sm"
                >
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Raw Material</label>
                <select
                  value={grnMaterialId || (rawMaterials[0]?.id || '')}
                  onChange={(e) => setGrnMaterialId(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-sm"
                >
                  {rawMaterials.map((m) => (
                    <option key={m.id} value={m.id}>{m.name} ({m.sku})</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Qty Received</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={grnQuantity}
                    onChange={(e) => setGrnQuantity(Number(e.target.value))}
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Delivery Challan #</label>
                  <input
                    type="text"
                    required
                    value={grnChallan}
                    onChange={(e) => setGrnChallan(e.target.value)}
                    placeholder="DC-99214"
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                </div>
              </div>
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowGRNModal(false)}
                  className="px-4 py-2 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-emerald-600/20"
                >
                  {submitting ? 'Processing Inward...' : 'Confirm Inward GRN'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
