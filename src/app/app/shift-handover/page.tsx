'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Repeat,
  Sparkles,
  Plus,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ArrowRight,
  ShieldCheck,
  Cpu,
  Package,
  Layers,
  FileText,
  Search,
  Filter,
  RefreshCw,
  Printer,
  ChevronRight,
  User,
  Calendar,
  AlertCircle,
  ClipboardList,
} from 'lucide-react';

interface ShiftHandoverTaskItem {
  id: string;
  title: string;
  description: string | null;
  relatedModule: string | null;
  priority: string;
  assignedTo: string | null;
  status: string;
}

interface ShiftHandoverHistoryItem {
  id: string;
  actorName: string;
  actorRole: string | null;
  action: string;
  remarks: string | null;
  timestamp: string;
}

interface ShiftHandoverItem {
  id: string;
  handoverNumber: string;
  date: string;
  shift: string;
  startTime: string | null;
  endTime: string | null;
  outgoingSupervisorName: string;
  incomingSupervisorName: string;
  productionTarget: number;
  actualProduction: number;
  achievementPercentage: number;
  productionLosses: number;
  summary: string | null;
  aiSummary: string | null;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  riskReason: string | null;
  status: 'Draft' | 'Submitted' | 'Acknowledged' | 'RequiresAttention';
  remarks: string | null;
  operationalSnapshot: string | null;
  submittedAt: string | null;
  acknowledgedAt: string | null;
  acknowledgementNotes: string | null;
  tasks: ShiftHandoverTaskItem[];
  history: ShiftHandoverHistoryItem[];
}

export default function ShiftHandoverPage() {
  const [handovers, setHandovers] = useState<ShiftHandoverItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedHandover, setSelectedHandover] = useState<ShiftHandoverItem | null>(null);
  const [filterShift, setFilterShift] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterRisk, setFilterRisk] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Creation Wizard Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createShift, setCreateShift] = useState('Morning');
  const [createDate, setCreateDate] = useState(new Date().toISOString().split('T')[0]);
  const [createStartTime, setCreateStartTime] = useState('06:00');
  const [createEndTime, setCreateEndTime] = useState('14:00');
  const [incomingName, setIncomingName] = useState('Vikram Singh');
  const [incomingId, setIncomingId] = useState('emp-sup-02');
  const [prodTarget, setProdTarget] = useState('500');
  const [actualProd, setActualProd] = useState('485');
  const [prodLosses, setProdLosses] = useState('15');
  const [initialRemarks, setInitialRemarks] = useState('');
  const [creating, setCreating] = useState(false);

  // Task adding state
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskModule, setNewTaskModule] = useState('Production');
  const [newTaskPriority, setNewTaskPriority] = useState('Medium');
  const [newTaskDesc, setNewTaskDesc] = useState('');
  const [addingTask, setAddingTask] = useState(false);

  // Actions state
  const [actionLoading, setActionLoading] = useState(false);
  const [ackNotes, setAckNotes] = useState('');
  const [showAckModal, setShowAckModal] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const fetchHandovers = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (filterShift !== 'all') params.set('shift', filterShift);
      if (filterStatus !== 'all') params.set('status', filterStatus);
      if (filterRisk !== 'all') params.set('riskLevel', filterRisk);

      const res = await fetch(`/api/v1/shift-handovers?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setHandovers(data.handovers || []);
        if (data.handovers && data.handovers.length > 0 && !selectedHandover) {
          setSelectedHandover(data.handovers[0]);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [filterShift, filterStatus, filterRisk, selectedHandover]);

  useEffect(() => {
    let ignore = false;
    async function init() {
      if (!ignore) {
        await fetchHandovers();
      }
    }
    init();
    return () => {
      ignore = true;
    };
  }, [fetchHandovers]);

  // Create Handover
  const handleCreateHandover = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/v1/shift-handovers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shift: createShift,
          date: createDate,
          startTime: createStartTime,
          endTime: createEndTime,
          incomingSupervisorId: incomingId,
          incomingSupervisorName: incomingName,
          productionTarget: Number(prodTarget),
          actualProduction: Number(actualProd),
          productionLosses: Number(prodLosses),
          remarks: initialRemarks,
          initialTasks: [
            {
              title: `Inspect line tooling for ${createShift} shift continuation`,
              priority: 'High',
              relatedModule: 'Maintenance',
            },
          ],
        }),
      });

      const data = await res.json();
      if (res.ok) {
        setShowCreateModal(false);
        setStatusMessage({ text: `Handover #${data.handover.handoverNumber} initiated as Draft!`, type: 'success' });
        await fetchHandovers();
        setSelectedHandover(data.handover);
      } else {
        setStatusMessage({ text: data.error || 'Failed to create handover', type: 'error' });
      }
    } catch (err) {
      console.error(err);
      setStatusMessage({ text: 'Error connecting to handover service', type: 'error' });
    } finally {
      setCreating(false);
    }
  };

  // Generate AI Summary
  const handleGenerateAISummary = async () => {
    if (!selectedHandover) return;
    setActionLoading(true);
    try {
      const res = await fetch(`/api/v1/shift-handovers/${selectedHandover.id}/generate-summary`, {
        method: 'POST',
      });
      const data = await res.json();
      if (res.ok) {
        setSelectedHandover(data.handover);
        setStatusMessage({ text: 'AI Shift Summary generated and risk evaluated successfully!', type: 'success' });
        await fetchHandovers();
      } else {
        setStatusMessage({ text: data.error || 'Failed to generate summary', type: 'error' });
      }
    } catch (err) {
      console.error(err);
      setStatusMessage({ text: 'Error executing AI shift intelligence', type: 'error' });
    } finally {
      setActionLoading(false);
    }
  };

  // Submit Handover
  const handleSubmitHandover = async () => {
    if (!selectedHandover) return;
    setActionLoading(true);
    try {
      const res = await fetch(`/api/v1/shift-handovers/${selectedHandover.id}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ remarks: selectedHandover.remarks }),
      });
      const data = await res.json();
      if (res.ok) {
        setSelectedHandover(data.handover);
        setStatusMessage({ text: `Handover #${data.handover.handoverNumber} officially Submitted!`, type: 'success' });
        await fetchHandovers();
      } else {
        setStatusMessage({ text: data.error || 'Failed to submit handover', type: 'error' });
      }
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoading(false);
    }
  };

  // Acknowledge Handover
  const handleAcknowledgeHandover = async (overrideStatus?: string) => {
    if (!selectedHandover) return;
    setActionLoading(true);
    try {
      const res = await fetch(`/api/v1/shift-handovers/${selectedHandover.id}/acknowledge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          acknowledgementNotes: ackNotes,
          statusOverride: overrideStatus,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setSelectedHandover(data.handover);
        setShowAckModal(false);
        setAckNotes('');
        setStatusMessage({ text: `Shift Handover acknowledged and pending tasks transferred!`, type: 'success' });
        await fetchHandovers();
      } else {
        setStatusMessage({ text: data.error || 'Failed to acknowledge handover', type: 'error' });
      }
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoading(false);
    }
  };

  // Add Task
  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedHandover || !newTaskTitle) return;
    setAddingTask(true);
    try {
      const res = await fetch(`/api/v1/shift-handovers/${selectedHandover.id}/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newTaskTitle,
          description: newTaskDesc,
          relatedModule: newTaskModule,
          priority: newTaskPriority,
        }),
      });
      if (res.ok) {
        setNewTaskTitle('');
        setNewTaskDesc('');
        const refresh = await fetch(`/api/v1/shift-handovers/${selectedHandover.id}`);
        const data = await refresh.json();
        if (refresh.ok) setSelectedHandover(data.handover);
        setStatusMessage({ text: 'Pending responsibility transferred to handover roster.', type: 'success' });
      }
    } catch (err) {
      console.error(err);
    } finally {
      setAddingTask(false);
    }
  };

  // Filtered List
  const filteredHandovers = handovers.filter((h) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      h.handoverNumber.toLowerCase().includes(q) ||
      h.outgoingSupervisorName.toLowerCase().includes(q) ||
      h.incomingSupervisorName.toLowerCase().includes(q) ||
      h.shift.toLowerCase().includes(q)
    );
  });

  const getRiskBadge = (risk: string) => {
    switch (risk) {
      case 'CRITICAL':
        return <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-red-950/80 text-red-400 border border-red-800">Critical Risk</span>;
      case 'HIGH':
        return <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-orange-950/80 text-orange-400 border border-orange-800">High Risk</span>;
      case 'MEDIUM':
        return <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-amber-950/80 text-amber-400 border border-amber-800">Medium Risk</span>;
      default:
        return <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-emerald-950/80 text-emerald-400 border border-emerald-800">Low Risk</span>;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Acknowledged':
        return <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-emerald-950/80 text-emerald-300 border border-emerald-700 flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> Acknowledged</span>;
      case 'Submitted':
        return <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-blue-950/80 text-blue-300 border border-blue-700 flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> Submitted (Awaiting Ack)</span>;
      case 'RequiresAttention':
        return <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-red-950/80 text-red-300 border border-red-700 flex items-center gap-1"><AlertCircle className="w-3.5 h-3.5" /> Requires Attention</span>;
      default:
        return <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-slate-800 text-slate-300 border border-slate-700 flex items-center gap-1"><FileText className="w-3.5 h-3.5" /> Draft</span>;
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-8">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-blue-600/20 border border-blue-500/40 rounded-xl text-blue-400">
              <Repeat className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
                Shift Handover Intelligence
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-400 border border-blue-500/30 flex items-center gap-1 font-normal">
                  <Sparkles className="w-3 h-3" /> AI Operations
                </span>
              </h1>
              <p className="text-sm text-slate-400">
                Maa Mahamaya Industries — Seamless transition of production targets, machines, safety, and pending tasks.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => fetchHandovers()}
            className="p-2.5 text-slate-400 hover:text-white bg-slate-900 border border-slate-800 rounded-lg hover:bg-slate-800 transition"
            title="Refresh handovers"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-medium rounded-lg text-sm shadow-lg shadow-blue-600/20 transition"
          >
            <Plus className="w-4 h-4" /> New Shift Handover
          </button>
        </div>
      </div>

      {/* Notifications */}
      {statusMessage && (
        <div
          className={`mt-4 p-3.5 rounded-lg text-sm border flex items-center justify-between ${
            statusMessage.type === 'success'
              ? 'bg-emerald-950/70 border-emerald-800 text-emerald-300'
              : 'bg-red-950/70 border-red-800 text-red-300'
          }`}
        >
          <span>{statusMessage.text}</span>
          <button onClick={() => setStatusMessage(null)} className="text-xs opacity-75 hover:opacity-100">
            Dismiss
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">
        <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800">
          <div className="text-xs text-slate-400 font-medium">Total Handover Logs</div>
          <div className="text-2xl font-bold text-white mt-1">{handovers.length}</div>
          <div className="text-xs text-slate-500 mt-1">Recorded in system</div>
        </div>
        <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800">
          <div className="text-xs text-slate-400 font-medium">Pending Acknowledgment</div>
          <div className="text-2xl font-bold text-amber-400 mt-1">
            {handovers.filter((h) => h.status === 'Submitted').length}
          </div>
          <div className="text-xs text-amber-500/80 mt-1">Awaiting incoming sign-off</div>
        </div>
        <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800">
          <div className="text-xs text-slate-400 font-medium">High / Critical Shifts</div>
          <div className="text-2xl font-bold text-red-400 mt-1">
            {handovers.filter((h) => h.riskLevel === 'HIGH' || h.riskLevel === 'CRITICAL').length}
          </div>
          <div className="text-xs text-red-500/80 mt-1">Requiring supervisor attention</div>
        </div>
        <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800">
          <div className="text-xs text-slate-400 font-medium">Avg Target Achievement</div>
          <div className="text-2xl font-bold text-emerald-400 mt-1">
            {handovers.length > 0
              ? (
                  handovers.reduce((acc, h) => acc + h.achievementPercentage, 0) / handovers.length
                ).toFixed(1)
              : '0.0'}
            %
          </div>
          <div className="text-xs text-emerald-500/80 mt-1">Production output rate</div>
        </div>
      </div>

      {/* Main Workspace: Left Column List, Right Column Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6">
        {/* Left Column: Filter & List (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
              <input
                type="text"
                placeholder="Search handover, supervisor..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-2 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs">
              <select
                value={filterShift}
                onChange={(e) => setFilterShift(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded p-2 text-slate-300"
              >
                <option value="all">All Shifts</option>
                <option value="Morning">Morning</option>
                <option value="Afternoon">Afternoon</option>
                <option value="Night">Night</option>
              </select>

              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded p-2 text-slate-300"
              >
                <option value="all">All Status</option>
                <option value="Draft">Draft</option>
                <option value="Submitted">Submitted</option>
                <option value="Acknowledged">Acknowledged</option>
                <option value="RequiresAttention">Requires Attention</option>
              </select>

              <select
                value={filterRisk}
                onChange={(e) => setFilterRisk(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded p-2 text-slate-300"
              >
                <option value="all">All Risks</option>
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="CRITICAL">Critical</option>
              </select>
            </div>
          </div>

          {/* List items */}
          <div className="space-y-2.5 max-h-[700px] overflow-y-auto pr-1">
            {loading ? (
              <div className="p-8 text-center text-slate-500 bg-slate-900/40 rounded-xl border border-slate-800">
                Loading shift handovers...
              </div>
            ) : filteredHandovers.length === 0 ? (
              <div className="p-8 text-center text-slate-500 bg-slate-900/40 rounded-xl border border-slate-800">
                No shift handovers found for the selected criteria.
              </div>
            ) : (
              filteredHandovers.map((h) => {
                const isSelected = selectedHandover?.id === h.id;
                return (
                  <div
                    key={h.id}
                    onClick={() => setSelectedHandover(h)}
                    className={`p-4 rounded-xl border cursor-pointer transition ${
                      isSelected
                        ? 'bg-slate-900 border-blue-500 shadow-lg shadow-blue-500/10'
                        : 'bg-slate-900/60 border-slate-800 hover:border-slate-700 hover:bg-slate-900'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold text-blue-400">
                        {h.handoverNumber}
                      </span>
                      {getStatusBadge(h.status)}
                    </div>

                    <div className="mt-2.5 flex items-center justify-between text-sm">
                      <span className="font-semibold text-slate-200">
                        {h.shift} Shift
                      </span>
                      <span className="text-xs text-slate-400">
                        {new Date(h.date).toLocaleDateString()}
                      </span>
                    </div>

                    <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-400">
                      <span>{h.outgoingSupervisorName}</span>
                      <ArrowRight className="w-3 h-3 text-slate-600" />
                      <span className="text-slate-300">{h.incomingSupervisorName}</span>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        {getRiskBadge(h.riskLevel)}
                        <span className="text-slate-400">{h.tasks?.length || 0} tasks</span>
                      </div>
                      <span className="font-mono text-emerald-400 font-medium">
                        {h.achievementPercentage}% Achieved
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Selected Handover Details & Actions (7 cols) */}
        <div className="lg:col-span-7">
          {selectedHandover ? (
            <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 md:p-6 space-y-6">
              {/* Header actions */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-slate-800">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-xl font-bold text-white font-mono">
                      {selectedHandover.handoverNumber}
                    </h2>
                    {getStatusBadge(selectedHandover.status)}
                    {getRiskBadge(selectedHandover.riskLevel)}
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    {selectedHandover.shift} Shift &bull; {new Date(selectedHandover.date).toLocaleDateString()} ({selectedHandover.startTime || '06:00'} - {selectedHandover.endTime || '14:00'})
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => window.print()}
                    className="p-2 text-slate-400 hover:text-white bg-slate-950 border border-slate-800 rounded-lg hover:bg-slate-800 transition"
                    title="Print Handover Report"
                  >
                    <Printer className="w-4 h-4" />
                  </button>

                  {/* AI Generate Summary Button */}
                  <button
                    onClick={handleGenerateAISummary}
                    disabled={actionLoading}
                    className="flex items-center gap-1.5 px-3 py-2 bg-purple-600/20 text-purple-300 border border-purple-500/30 hover:bg-purple-600/30 rounded-lg text-xs font-semibold transition"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {selectedHandover.aiSummary ? 'Regenerate AI Analysis' : 'Run AI Shift Synthesis'}
                  </button>

                  {/* Submit button for Outgoing */}
                  {selectedHandover.status === 'Draft' && (
                    <button
                      onClick={handleSubmitHandover}
                      disabled={actionLoading}
                      className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold shadow transition"
                    >
                      Submit Handover
                    </button>
                  )}

                  {/* Acknowledge button for Incoming */}
                  {selectedHandover.status === 'Submitted' && (
                    <button
                      onClick={() => setShowAckModal(true)}
                      disabled={actionLoading}
                      className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold shadow transition flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Acknowledge Receipt
                    </button>
                  )}
                </div>
              </div>

              {/* Supervisors Card */}
              <div className="grid grid-cols-2 gap-4 p-4 rounded-xl bg-slate-950 border border-slate-800/80">
                <div>
                  <div className="text-xs text-slate-500">Outgoing Supervisor</div>
                  <div className="text-sm font-semibold text-slate-200 mt-0.5">
                    {selectedHandover.outgoingSupervisorName}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    {selectedHandover.submittedAt
                      ? `Submitted: ${new Date(selectedHandover.submittedAt).toLocaleTimeString()}`
                      : 'Draft Stage'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Incoming Supervisor</div>
                  <div className="text-sm font-semibold text-slate-200 mt-0.5">
                    {selectedHandover.incomingSupervisorName}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    {selectedHandover.acknowledgedAt
                      ? `Acknowledged: ${new Date(selectedHandover.acknowledgedAt).toLocaleTimeString()}`
                      : 'Pending Sign-Off'}
                  </div>
                </div>
              </div>

              {/* Production Performance Metrics */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-2">
                  <Package className="w-4 h-4 text-blue-400" /> Production Performance
                </h3>
                <div className="grid grid-cols-4 gap-3">
                  <div className="p-3 bg-slate-950 rounded-lg border border-slate-800/80">
                    <div className="text-[11px] text-slate-400">Target</div>
                    <div className="text-lg font-bold text-white font-mono mt-0.5">
                      {selectedHandover.productionTarget}
                    </div>
                  </div>
                  <div className="p-3 bg-slate-950 rounded-lg border border-slate-800/80">
                    <div className="text-[11px] text-slate-400">Actual</div>
                    <div className="text-lg font-bold text-blue-400 font-mono mt-0.5">
                      {selectedHandover.actualProduction}
                    </div>
                  </div>
                  <div className="p-3 bg-slate-950 rounded-lg border border-slate-800/80">
                    <div className="text-[11px] text-slate-400">Achievement</div>
                    <div className="text-lg font-bold text-emerald-400 font-mono mt-0.5">
                      {selectedHandover.achievementPercentage}%
                    </div>
                  </div>
                  <div className="p-3 bg-slate-950 rounded-lg border border-slate-800/80">
                    <div className="text-[11px] text-slate-400">Losses</div>
                    <div className="text-lg font-bold text-rose-400 font-mono mt-0.5">
                      {selectedHandover.productionLosses}
                    </div>
                  </div>
                </div>
              </div>

              {/* AI Shift Analysis & Recommendations */}
              <div className="p-4 rounded-xl bg-purple-950/20 border border-purple-900/40 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-purple-300 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-purple-400" /> Intelligent Shift Synthesis
                  </h3>
                  <span className="text-xs text-purple-400/80 font-mono">
                    Risk Engine: {selectedHandover.riskLevel}
                  </span>
                </div>

                {selectedHandover.riskReason && (
                  <div className="text-xs p-2.5 rounded bg-purple-950/40 text-purple-200 border border-purple-800/40">
                    <strong>Evaluation Driver:</strong> {selectedHandover.riskReason}
                  </div>
                )}

                {selectedHandover.aiSummary ? (
                  <div className="prose prose-invert prose-xs max-w-none text-slate-300 leading-relaxed whitespace-pre-line text-xs font-sans">
                    {selectedHandover.aiSummary}
                  </div>
                ) : (
                  <div className="p-3 text-center text-xs text-slate-500">
                    No AI summary generated yet. Click &quot;Run AI Shift Synthesis&quot; above to cross-reference live machinery, inventory, and quality data.
                  </div>
                )}
              </div>

              {/* Pending Responsibilities (Transferred Tasks) */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
                    <ClipboardList className="w-4 h-4 text-amber-400" /> Pending Responsibilities & Handoff Tasks ({selectedHandover.tasks?.length || 0})
                  </h3>
                </div>

                <div className="space-y-2">
                  {selectedHandover.tasks && selectedHandover.tasks.length > 0 ? (
                    selectedHandover.tasks.map((task) => (
                      <div
                        key={task.id}
                        className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="font-semibold text-slate-200">{task.title}</div>
                          {task.description && (
                            <div className="text-slate-400 text-[11px] mt-0.5">{task.description}</div>
                          )}
                          <div className="text-[11px] text-slate-500 mt-1">
                            Module: <span className="text-slate-300">{task.relatedModule}</span> &bull; Assigned: <span className="text-slate-300">{task.assignedTo || 'Incoming Shift'}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                              task.priority === 'Critical'
                                ? 'bg-red-950 text-red-400 border border-red-800'
                                : task.priority === 'High'
                                ? 'bg-orange-950 text-orange-400 border border-orange-800'
                                : 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            {task.priority}
                          </span>
                          <span className="px-2 py-0.5 rounded text-[10px] bg-slate-900 text-slate-400 border border-slate-800">
                            {task.status}
                          </span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="p-4 text-center text-xs text-slate-500 bg-slate-950 rounded-lg border border-slate-800">
                      No pending responsibilities recorded for this shift handover.
                    </div>
                  )}

                  {/* Add task form for outgoing supervisor if not acknowledged */}
                  {selectedHandover.status !== 'Acknowledged' && (
                    <form onSubmit={handleAddTask} className="pt-2 flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        placeholder="Add pending action or instruction..."
                        value={newTaskTitle}
                        onChange={(e) => setNewTaskTitle(e.target.value)}
                        className="flex-1 bg-slate-950 border border-slate-800 rounded px-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500"
                      />
                      <select
                        value={newTaskModule}
                        onChange={(e) => setNewTaskModule(e.target.value)}
                        className="bg-slate-950 border border-slate-800 rounded px-2 py-1.5 text-xs text-slate-300"
                      >
                        <option value="Production">Production</option>
                        <option value="Maintenance">Maintenance</option>
                        <option value="Quality">Quality</option>
                        <option value="Inventory">Inventory</option>
                        <option value="Safety">Safety</option>
                      </select>
                      <select
                        value={newTaskPriority}
                        onChange={(e) => setNewTaskPriority(e.target.value)}
                        className="bg-slate-950 border border-slate-800 rounded px-2 py-1.5 text-xs text-slate-300"
                      >
                        <option value="Low">Low</option>
                        <option value="Medium">Medium</option>
                        <option value="High">High</option>
                        <option value="Critical">Critical</option>
                      </select>
                      <button
                        type="submit"
                        disabled={addingTask || !newTaskTitle}
                        className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded text-xs font-semibold transition"
                      >
                        {addingTask ? 'Adding...' : 'Add Task'}
                      </button>
                    </form>
                  )}
                </div>
              </div>

              {/* Handover Audit History */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Handover Audit Log
                </h3>
                <div className="space-y-1.5 text-xs">
                  {selectedHandover.history && selectedHandover.history.length > 0 ? (
                    selectedHandover.history.map((hist) => (
                      <div
                        key={hist.id}
                        className="p-2.5 rounded bg-slate-950/60 border border-slate-800/60 flex items-center justify-between"
                      >
                        <div>
                          <span className="font-semibold text-slate-300">{hist.actorName}</span>
                          <span className="text-slate-500 ml-1.5">[{hist.action}]</span>
                          <p className="text-slate-400 text-[11px] mt-0.5">{hist.remarks}</p>
                        </div>
                        <span className="text-[11px] text-slate-500">
                          {new Date(hist.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="text-slate-500 text-xs">No audit entries.</div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="p-12 text-center text-slate-500 bg-slate-900/40 rounded-xl border border-slate-800">
              Select a shift handover from the list to view operational metrics, AI summaries, and transition tasks.
            </div>
          )}
        </div>
      </div>

      {/* CREATE MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Repeat className="w-5 h-5 text-blue-400" /> Initiate Shift Handover
              </h3>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-slate-500 hover:text-white text-sm"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleCreateHandover} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Shift</label>
                  <select
                    value={createShift}
                    onChange={(e) => setCreateShift(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-slate-200"
                  >
                    <option value="Morning">Morning Shift (06:00 - 14:00)</option>
                    <option value="Afternoon">Afternoon Shift (14:00 - 22:00)</option>
                    <option value="Night">Night Shift (22:00 - 06:00)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Date</label>
                  <input
                    type="date"
                    value={createDate}
                    onChange={(e) => setCreateDate(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-slate-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Shift Start</label>
                  <input
                    type="time"
                    value={createStartTime}
                    onChange={(e) => setCreateStartTime(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Shift End</label>
                  <input
                    type="time"
                    value={createEndTime}
                    onChange={(e) => setCreateEndTime(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-slate-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Incoming Supervisor Name</label>
                  <input
                    type="text"
                    value={incomingName}
                    onChange={(e) => setIncomingName(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-slate-200"
                    required
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Incoming Supervisor ID</label>
                  <input
                    type="text"
                    value={incomingId}
                    onChange={(e) => setIncomingId(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-slate-200"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Target Units</label>
                  <input
                    type="number"
                    value={prodTarget}
                    onChange={(e) => setProdTarget(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-slate-200"
                    required
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Actual Units</label>
                  <input
                    type="number"
                    value={actualProd}
                    onChange={(e) => setActualProd(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-slate-200"
                    required
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Losses (Scrap)</label>
                  <input
                    type="number"
                    value={prodLosses}
                    onChange={(e) => setProdLosses(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-slate-200"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Supervisor Remarks</label>
                <textarea
                  rows={2}
                  value={initialRemarks}
                  onChange={(e) => setInitialRemarks(e.target.value)}
                  placeholder="Notes on tool wear, shift pace, or material handoff..."
                  className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-slate-200"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded"
                >
                  {creating ? 'Saving Draft...' : 'Create Handover Draft'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ACKNOWLEDGEMENT MODAL */}
      {showAckModal && selectedHandover && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-400" /> Acknowledge Handover
              </h3>
              <button onClick={() => setShowAckModal(false)} className="text-slate-500 hover:text-white">
                &times;
              </button>
            </div>

            <p className="text-xs text-slate-400">
              You are acknowledging receipt of <strong>{selectedHandover.handoverNumber}</strong> from{' '}
              {selectedHandover.outgoingSupervisorName}. All pending responsibilities will be recorded in the active plant task queue.
            </p>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Optional Confirmation Notes</label>
              <textarea
                rows={3}
                value={ackNotes}
                onChange={(e) => setAckNotes(e.target.value)}
                placeholder="Confirming tool conditions and line team headcount..."
                className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-xs text-slate-200"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800 text-xs">
              <button
                type="button"
                onClick={() => handleAcknowledgeHandover('RequiresAttention')}
                disabled={actionLoading}
                className="px-3 py-2 bg-amber-950 text-amber-300 border border-amber-800 rounded hover:bg-amber-900"
              >
                Flag &quot;Requires Attention&quot;
              </button>
              <button
                type="button"
                onClick={() => handleAcknowledgeHandover()}
                disabled={actionLoading}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded"
              >
                {actionLoading ? 'Confirming...' : 'Confirm & Acknowledge'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
