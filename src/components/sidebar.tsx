'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Package,
  Archive,
  ClipboardList,
  Receipt,
  Users,
  Cpu,
  BarChart3,
  Settings,
  ShoppingCart,
  Scan,
  UserCheck,
  CheckCircle2,
  Clock,
  DollarSign,
  ShieldAlert,
  LogOut,
  Briefcase,
  Layers,
  Home,
  CheckSquare,
  FileText,
  GitBranch,
  Repeat,
  ShieldCheck,
} from 'lucide-react';
import { FactoryOSLogo } from '@/components/factoryos-logo';
import { normalizeRole } from '@/lib/permissions';

interface SidebarUser {
  name?: string;
  email?: string;
  role?: string;
}

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<SidebarUser | null>(null);
  const [currentHash, setCurrentHash] = useState('');

  useEffect(() => {
    const syncHash = () => setCurrentHash(window.location.hash.slice(1));
    const syncRequestedTab = (event: Event) => {
      if (event instanceof CustomEvent && typeof event.detail === 'string') {
        setCurrentHash(event.detail);
      }
    };
    syncHash();
    window.addEventListener('hashchange', syncHash);
    window.addEventListener('factoryos:tab-change', syncRequestedTab);
    return () => {
      window.removeEventListener('hashchange', syncHash);
      window.removeEventListener('factoryos:tab-change', syncRequestedTab);
    };
  }, [pathname]);

  useEffect(() => {
    async function fetchSession() {
      try {
        const res = await fetch('/api/v1/auth');
        if (res.ok) {
          const data = await res.json();
          setUser(data.user);
        }
      } catch (e) {
        console.error('Session load error in sidebar:', e);
      }
    }
    fetchSession();
  }, []);

  const handleLogout = async () => {
    try {
      await fetch('/api/v1/auth', { method: 'DELETE' });
      router.push('/login');
      router.refresh();
    } catch {
      router.push('/login');
    }
  };

  const role = normalizeRole(user?.role || 'Company Admin');

  // Role-specific navigation items
  let navItems: { name: string; href: string; icon: React.ComponentType<{ className?: string }> }[] = [];

  if (role === 'Employee') {
    navItems = [
      { name: 'My Portal', href: '/app/portal', icon: Home },
      { name: 'Attendance & Shifts', href: '/app/portal#attendance', icon: Clock },
      { name: 'Leave Portal', href: '/app/portal#leaves', icon: ClipboardList },
      { name: 'Salary & Payslips', href: '/app/portal#salary', icon: DollarSign },
      { name: 'Assigned Tasks', href: '/app/portal#tasks', icon: CheckSquare },
      { name: 'Digital ID Card', href: '/app/portal#id-card', icon: UserCheck },
      { name: 'My Documents', href: '/app/portal#documents', icon: FileText },
      { name: 'My Profile', href: '/app/portal#profile', icon: Users },
    ];
  } else if (role === 'Supervisor') {
    navItems = [
      { name: 'Supervisor Desk', href: '/app/supervisor', icon: Layers },
      { name: 'Shift Handover', href: '/app/shift-handover', icon: Repeat },
      { name: 'Production', href: '/app/production', icon: ClipboardList },
      { name: 'Batch Traceability', href: '/app/traceability', icon: GitBranch },
      { name: 'Quality (QMS)', href: '/app/quality', icon: CheckCircle2 },
      { name: 'Machines & Breakdowns', href: '/app/machines', icon: Cpu },
      { name: 'Inventory & Stock', href: '/app/inventory', icon: Archive },
      { name: 'Team Shift Log', href: '/app/supervisor#attendance', icon: Clock },
      { name: 'Safety Incident Logger', href: '/app/supervisor#safety', icon: ShieldAlert },
      { name: 'My Attendance & Leave', href: '/app/portal', icon: Clock },
    ];
  } else if (role === 'Department Manager') {
    navItems = [
      { name: 'Manager Desk', href: '/app/manager', icon: Briefcase },
      { name: 'Shift Handover', href: '/app/shift-handover', icon: Repeat },
      { name: 'Approvals Queue', href: '/app/manager#approvals', icon: CheckCircle2 },
      { name: 'Procurement (SRM)', href: '/app/procurement', icon: ShoppingCart },
      { name: 'Batch Traceability', href: '/app/traceability', icon: GitBranch },
      { name: 'Quality (QMS)', href: '/app/quality', icon: ShieldCheck },
      { name: 'Production Plan', href: '/app/production', icon: ClipboardList },
      { name: 'Department Team', href: '/app/manager#team', icon: Users },
      { name: 'Attendance History', href: '/app/manager#attendance', icon: Clock },
      { name: 'Machinery Assets', href: '/app/machines', icon: Cpu },
      { name: 'Inventory Requests', href: '/app/inventory', icon: Archive },
      { name: 'Reports', href: '/app/reports', icon: BarChart3 },
      { name: 'My Attendance & Leave', href: '/app/portal', icon: Clock },
    ];
  } else if (role === 'HR Admin') {
    navItems = [
      { name: 'HRMS Center', href: '/app/hrms', icon: UserCheck },
      { name: 'My Attendance & Leave', href: '/app/portal', icon: Clock },
      { name: 'Employee Directory', href: '/app/employees', icon: Users },
      { name: 'Recruitment Pipeline', href: '/app/hrms#recruitment', icon: Briefcase },
      { name: 'Candidates & Resumes', href: '/app/hrms#candidates', icon: FileText },
      { name: 'Leave Approvals', href: '/app/hrms#leaves', icon: ClipboardList },
      { name: 'Payroll Processing', href: '/app/hrms#payroll', icon: DollarSign },
      { name: 'Attendance Oversight', href: '/app/hrms#attendance', icon: Clock },
      { name: 'HR Reports', href: '/app/reports', icon: BarChart3 },
    ];
  } else {
    // Super Admin / Company Admin / Owner
    navItems = [
      { name: 'Executive Dashboard', href: '/app/dashboard', icon: LayoutDashboard },
      { name: 'Shift Handover AI', href: '/app/shift-handover', icon: Repeat },
      { name: 'Operational Intelligence', href: '/app/intelligence', icon: BarChart3 },
      { name: 'Procurement (SRM)', href: '/app/procurement', icon: ShoppingCart },
      { name: 'Batch Traceability', href: '/app/traceability', icon: GitBranch },
      { name: 'Quality (QMS)', href: '/app/quality', icon: ShieldCheck },
      { name: 'Products & Catalogue', href: '/app/products', icon: Package },
      { name: 'Inventory & Materials', href: '/app/inventory', icon: Archive },
      { name: 'Production & BOM', href: '/app/production', icon: ClipboardList },
      { name: 'Machinery & Health', href: '/app/machines', icon: Cpu },
      { name: 'HRMS & Recruitment', href: '/app/hrms', icon: UserCheck },
      { name: 'My Attendance & Leave', href: '/app/portal', icon: Clock },
      { name: 'Employee Directory', href: '/app/employees', icon: Users },
      { name: 'Employee Lifecycle', href: '/app/hrms/lifecycle', icon: UserCheck },
      { name: 'Finance & Invoices', href: '/app/finance', icon: Receipt },
      { name: 'Sales & Purchases', href: '/app/orders', icon: ShoppingCart },
      { name: 'Manager Desk', href: '/app/manager', icon: Briefcase },
      { name: 'Supervisor Desk', href: '/app/supervisor', icon: Layers },
      { name: 'Document OCR AI', href: '/app/documents', icon: Scan },
      { name: 'Complaints & Grievance', href: '/app/complaints', icon: ShieldAlert },
      { name: 'Reports & Analytics', href: '/app/reports', icon: BarChart3 },
      { name: 'Settings', href: '/app/settings', icon: Settings },
    ];
  }

  return (
    <aside
      className="sidebar fixed inset-y-0 left-0 z-20 flex w-64 flex-col bg-slate-950 border-r border-slate-800"
      style={{ animation: 'slideInLeft 0.3s ease both' }}
    >
      {/* Brand Header */}
      <div className="flex h-16 items-center px-5 border-b border-slate-800">
        <Link href={role === 'Employee' ? '/app/portal' : '/app/dashboard'} className="flex items-center gap-2.5 group">
          <FactoryOSLogo size={26} variant="light" />
          <div className="border-l border-slate-700 pl-2.5">
            <span className="block text-xs font-bold tracking-tight text-white group-hover:text-indigo-400 transition">
              MAA MAHAMAYA
            </span>
            <span className="block text-[9px] tracking-wider text-slate-400 uppercase font-mono">
              FactoryOS AI
            </span>
          </div>
        </Link>
      </div>

      {/* Nav Items */}
      <nav className="flex-1 px-3 py-4 overflow-y-auto space-y-1">
        {navItems.map((item, idx) => {
          const [itemPath, itemHash] = item.href.split('#');
          const matchingPath = pathname === itemPath || (itemPath !== '/app/dashboard' && pathname.startsWith(`${itemPath}/`));
          const hasHashDestinations = navItems.some((navItem) => navItem.href.startsWith(`${itemPath}#`));
          const isActive = matchingPath && (
            itemHash ? currentHash === itemHash : !hasHashDestinations || !currentHash
          );
          const Icon = item.icon;
          return (
            <Link
              key={`${item.name}-${idx}`}
              href={item.href}
              onClick={() => {
                if (itemHash) {
                  window.dispatchEvent(new CustomEvent('factoryos:tab-change', { detail: itemHash }));
                }
              }}
              className={`flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/30 font-semibold'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.name}</span>
            </Link>
          );
        })}
      </nav>

      {/* User Footer Profile & Logout */}
      <div className="p-3 border-t border-slate-800/80 bg-slate-950/60">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-8 h-8 rounded-lg bg-indigo-600/30 border border-indigo-500/40 flex items-center justify-center text-xs font-bold text-indigo-300 shrink-0">
              {user?.name?.slice(0, 2).toUpperCase() || 'MM'}
            </div>
            <div className="overflow-hidden">
              <span className="block text-xs font-semibold text-white truncate">{user?.name || 'Authorized User'}</span>
              <span className="block text-[10px] text-indigo-400 font-mono truncate">{user?.role || 'Company Admin'}</span>
            </div>
          </div>
          <button
            onClick={handleLogout}
            title="Secure Sign Out"
            className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-900 rounded-lg transition"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
