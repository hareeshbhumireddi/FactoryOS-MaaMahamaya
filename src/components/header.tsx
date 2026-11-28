'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from './theme-context';
import { Sun, Moon, Bell, Search, Settings, Calendar, ChevronDown, RefreshCw, ArrowUpRight, AlertCircle } from 'lucide-react';

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: 'warning' | 'info';
  href: string;
  actionLabel: string;
}

export default function Header() {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  
  const [showNotifications, setShowNotifications] = useState(false);
  const [showPeriodDropdown, setShowPeriodDropdown] = useState(false);
  const [period, setPeriod] = useState('This Month');
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState(true);
  const [notificationError, setNotificationError] = useState('');
  const activeAlertCount = notifications.length;

  const fetchNotifications = useCallback(async () => {
    setNotificationsLoading(true);
    setNotificationError('');
    try {
      const response = await fetch('/api/v1/dashboard');
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not load notifications.');
      }

      const list: NotificationItem[] = [];
      if (Array.isArray(data.lowStock)) {
        data.lowStock.forEach((item: { id: string; name: string; currentStock: number; minStock: number; unit: string }) => {
          const shortage = Math.max(0, item.minStock - item.currentStock);
          list.push({
            id: `stock-${item.id}`,
            title: 'Stock below reorder level',
            message: `${item.name}: ${item.currentStock} ${item.unit} available; reorder level is ${item.minStock} ${item.unit} (${shortage} ${item.unit} below threshold). Review the stock and raise a purchase request if replenishment is needed.`,
            type: 'warning',
            href: '/app/inventory',
            actionLabel: 'View inventory',
          });
        });
      }

      const maintenanceCount = Number(data.machines?.maintenance) || 0;
      if (maintenanceCount > 0) {
        list.push({
          id: 'machines-maintenance',
          title: 'Maintenance attention',
          message: `${maintenanceCount} ${maintenanceCount === 1 ? 'machine is' : 'machines are'} marked for maintenance. Review the maintenance status and follow-up actions.`,
          type: 'info',
          href: '/app/machines',
          actionLabel: 'View machinery',
        });
      }

      setNotifications(list);
    } catch (error) {
      console.error('Failed to load header notifications:', error);
      setNotificationError(error instanceof Error ? error.message : 'Could not load notifications.');
    } finally {
      setNotificationsLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchNotifications();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchNotifications]);

  const dismissAll = () => setNotifications([]);

  return (
    <header
      className="top-header fixed top-0 right-0 z-10 flex h-16 w-[calc(100%-16rem)] items-center justify-between px-6"
      style={{ animation: 'fadeIn 0.35s ease both' }}
    >
      {/* Search Bar */}
      <div className="relative w-96 flex items-center">
        <Search
          className="absolute left-3 h-3.5 w-3.5"
          style={{ color: 'var(--muted-foreground)' }}
        />
        <input
          type="text"
          placeholder="Search anything... (Products, Orders, Invoices...)"
          className="h-9 w-full rounded-lg border pl-9 pr-12 text-xs outline-none transition-all duration-200 focus:border-slate-400 focus:ring-2 focus:ring-slate-100"
          style={{
            borderColor: 'var(--border)',
            backgroundColor: 'var(--card-subtle)',
            color: 'var(--foreground)',
          }}
        />
        <span
          className="absolute right-3 px-1.5 py-0.5 rounded border text-[9px] font-medium pointer-events-none"
          style={{
            borderColor: 'var(--border)',
            backgroundColor: 'var(--card)',
            color: 'var(--muted-foreground)',
          }}
        >
          ⌘K
        </span>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-3">
        {/* Date Selector Dropdown */}
        <div className="relative">
          <button
            onClick={() => setShowPeriodDropdown(!showPeriodDropdown)}
            className="flex h-9 items-center gap-2 rounded-lg border px-3 text-xs font-semibold transition-all duration-200 hover:bg-(--hover-bg) active:scale-95 cursor-pointer"
            style={{
              borderColor: 'var(--border)',
              backgroundColor: 'var(--card)',
              color: 'var(--foreground)',
            }}
          >
            <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="font-medium">{period}</span>
            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
          </button>

          {showPeriodDropdown && (
            <div
              className="absolute right-0 mt-2 w-40 rounded-xl border shadow-xl animate-scale-in z-20"
              style={{
                backgroundColor: 'var(--card)',
                borderColor: 'var(--border)',
              }}
            >
              <div className="p-1.5 space-y-0.5">
                {['This Month', 'Last 30 Days', 'This Year'].map((p) => (
                  <button
                    key={p}
                    onClick={() => {
                      setPeriod(p);
                      setShowPeriodDropdown(false);
                    }}
                    className={`w-full text-left px-3 py-2 text-xs rounded-lg transition-colors cursor-pointer ${
                      period === p ? 'bg-secondary text-primary font-bold' : 'text-muted-foreground hover:bg-secondary/40 hover:text-foreground'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Refresh button */}
        <button
          onClick={() => {
            window.location.reload();
          }}
          className="flex h-9 w-9 items-center justify-center rounded-lg border transition-all duration-200 hover:bg-(--hover-bg) active:scale-95 cursor-pointer"
          style={{
            borderColor: 'var(--border)',
            backgroundColor: 'var(--card)',
            color: 'var(--foreground)',
          }}
          title="Refresh Data"
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </button>

        {/* Notifications */}
        <div className="relative">
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="relative flex h-9 w-9 items-center justify-center rounded-lg border transition-all duration-200 hover:bg-(--hover-bg) active:scale-95 cursor-pointer"
            style={{
              borderColor: 'var(--border)',
              backgroundColor: 'var(--card)',
            }}
            title="Notifications"
            aria-label={`Notifications${activeAlertCount > 0 ? `, ${activeAlertCount} active alerts` : ''}`}
            aria-expanded={showNotifications}
            aria-haspopup="dialog"
          >
            <Bell className="h-4 w-4" style={{ color: 'var(--foreground)' }} />
            {activeAlertCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#10b981] text-[9px] font-bold text-white shadow">
                {activeAlertCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <div
              role="dialog"
              aria-label="Notifications"
              className="absolute right-0 mt-2 w-80 rounded-xl border shadow-xl animate-scale-in z-20"
              style={{
                backgroundColor: 'var(--card)',
                borderColor: 'var(--border)',
              }}
            >
              <div
                className="flex items-center justify-between px-4 py-3 border-b"
                style={{ borderColor: 'var(--border)' }}
              >
                <span className="text-xs font-semibold" style={{ color: 'var(--foreground)' }}>
                  Notifications
                </span>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => void fetchNotifications()}
                    disabled={notificationsLoading}
                    className="text-[10px] font-medium hover:underline disabled:opacity-50"
                    style={{ color: '#3b82f6' }}
                  >
                    {notificationsLoading ? 'Refreshing…' : 'Refresh'}
                  </button>
                {notifications.length > 0 && (
                  <button
                    onClick={dismissAll}
                    className="text-[10px] font-medium hover:underline cursor-pointer"
                    style={{ color: '#3b82f6' }}
                  >
                    Dismiss all
                  </button>
                )}
                </div>
              </div>
              <div className="space-y-2 p-3 max-h-60 overflow-y-auto">
                {notificationError ? (
                  <div className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-[10px] text-rose-300" role="alert">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{notificationError}</span>
                  </div>
                ) : notificationsLoading ? (
                  <div className="py-4 text-center text-[10px]" style={{ color: 'var(--muted-foreground)' }} role="status">
                    Checking for updates…
                  </div>
                ) : notifications.length === 0 ? (
                  <div className="py-4 text-center text-[10px]" style={{ color: 'var(--muted-foreground)' }}>
                    You’re all caught up. No active alerts.
                  </div>
                ) : (
                  notifications.map((notif: NotificationItem) => (
                    <div
                      key={notif.id}
                      className="rounded-lg border p-2.5 text-xs"
                      style={{
                        borderColor: notif.type === 'warning'
                          ? 'var(--status-warning-bg)'
                          : 'var(--status-info-bg)',
                        backgroundColor: notif.type === 'warning'
                          ? 'var(--status-warning-bg)'
                          : 'var(--status-info-bg)',
                      }}
                    >
                      <div
                        className="font-semibold text-[11px]"
                        style={{
                          color: notif.type === 'warning' ? 'var(--status-warning-text)' : 'var(--status-info-text)',
                        }}
                      >
                        {notif.title}
                      </div>
                      <div
                        className="text-[10px] mt-0.5 leading-relaxed"
                        style={{ color: 'var(--muted-foreground)' }}
                      >
                        {notif.message}
                      </div>
                      <button
                        onClick={() => {
                          setShowNotifications(false);
                          router.push(notif.href);
                        }}
                        className="mt-2 inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold transition-colors hover:bg-black/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
                        style={{ color: 'var(--foreground)' }}
                      >
                        {notif.actionLabel}
                        <ArrowUpRight className="h-3 w-3" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Settings button */}
        <button
          onClick={() => router.push('/app/settings')}
          className="flex h-9 w-9 items-center justify-center rounded-lg border transition-all duration-200 hover:bg-(--hover-bg) active:scale-95 cursor-pointer"
          style={{
            borderColor: 'var(--border)',
            backgroundColor: 'var(--card)',
            color: 'var(--foreground)',
          }}
          title="Settings"
        >
          <Settings className="h-4 w-4" />
        </button>

        {/* Theme Toggler */}
        <button
          onClick={toggleTheme}
          className="flex h-9 w-9 items-center justify-center rounded-lg border transition-all duration-200 hover:bg-(--hover-bg) active:scale-95 cursor-pointer"
          style={{
            borderColor: 'var(--border)',
            backgroundColor: 'var(--card)',
          }}
          title="Toggle Theme"
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4 text-amber-400" />
          ) : (
            <Moon className="h-4 w-4 text-slate-500" />
          )}
        </button>
      </div>
    </header>
  );
}
