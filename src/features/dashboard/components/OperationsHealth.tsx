'use client';

import React from 'react';
import { Zap } from 'lucide-react';
import { DashboardData } from '../hooks/useDashboard';

interface OperationsHealthProps {
  data: DashboardData;
}

export function OperationsHealth({ data }: OperationsHealthProps) {
  const score = data.metrics.healthScore;
  const statusText = score >= 80 ? 'System optimal' : score >= 50 ? 'Moderate health' : 'Attention required';
  const statusColor = score >= 80 ? 'var(--status-success-text)' : score >= 50 ? 'var(--status-warning-text)' : 'var(--status-danger-text)';

  return (
    <div className="card p-5 animate-fade-in-up" style={{ animationDelay: '0.5s' }}>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold mb-1" style={{ color: 'var(--muted-foreground)' }}>
            Operations Health
          </p>
          <p className="text-2xl font-black" style={{ color: 'var(--foreground)' }}>
            {score}%
          </p>
          <p className="text-[11px] mt-1 font-semibold" style={{ color: statusColor }}>
            {statusText}
          </p>
        </div>
        <div className="rounded-xl p-3" style={{ backgroundColor: 'var(--metric-bg)' }}>
          <Zap className="h-5 w-5 text-slate-600 fill-slate-300" />
        </div>
      </div>
    </div>
  );
}
