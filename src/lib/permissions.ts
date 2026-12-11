import type { UserSession } from './auth';

export function normalizeRole(role: string): string {
  switch (role) {
    case 'Owner':
    case 'Admin':
      return 'Company Admin';
    case 'Manager':
      return 'Department Manager';
    case 'HR':
      return 'HR Admin';
    case 'Production':
      return 'Supervisor';
    case 'Worker':
    case 'Viewer':
      return 'Employee';
    default:
      return role;
  }
}

export type RoleType =
  | 'Super Admin'
  | 'Company Admin'
  | 'HR Admin'
  | 'Department Manager'
  | 'Supervisor'
  | 'Employee'
  | 'Owner'
  | 'Admin'
  | 'Manager';

export type Permission =
  | 'platform:manage'
  | 'company:manage'
  | 'users:manage'
  | 'employees:manage'
  | 'employees:view_all'
  | 'employees:view_own'
  | 'recruitment:manage'
  | 'careers:view_applications'
  | 'careers:manage_applications'
  | 'careers:manage_jobs'
  | 'careers:download_resumes'
  | 'careers:manage_recruitment_notifications'
  | 'payroll:manage'
  | 'payroll:view_all'
  | 'payroll:view_own'
  | 'attendance:manage'
  | 'attendance:view_department'
  | 'attendance:view_own'
  | 'leaves:manage'
  | 'leaves:approve'
  | 'leaves:apply'
  | 'production:manage'
  | 'production:update'
  | 'production:view'
  | 'inventory:manage'
  | 'inventory:request'
  | 'inventory:view'
  | 'machines:manage'
  | 'machines:report_breakdown'
  | 'maintenance:manage'
  | 'finance:manage'
  | 'finance:view'
  | 'tasks:manage'
  | 'tasks:view_assigned'
  | 'safety:manage'
  | 'safety:report'
  | 'contacts:view'
  | 'contacts:manage'
  | 'reports:view'
  | 'reports:export'
  | 'documents:upload'
  | 'documents:verify'
  | 'documents:approve';

const ROLE_PERMISSIONS: Record<string, Permission[]> = {
  'Super Admin': [
    'platform:manage',
    'company:manage',
    'users:manage',
    'employees:manage',
    'employees:view_all',
    'recruitment:manage',
    'careers:view_applications',
    'careers:manage_applications',
    'careers:manage_jobs',
    'careers:download_resumes',
    'careers:manage_recruitment_notifications',
    'payroll:manage',
    'payroll:view_all',
    'attendance:manage',
    'leaves:manage',
    'leaves:approve',
    'production:manage',
    'production:view',
    'inventory:manage',
    'inventory:view',
    'machines:manage',
    'maintenance:manage',
    'finance:manage',
    'finance:view',
    'tasks:manage',
    'safety:manage',
    'contacts:view',
    'contacts:manage',
    'reports:view',
    'reports:export',
    'documents:upload',
    'documents:verify',
    'documents:approve',
  ],
  'Company Admin': [
    'company:manage',
    'users:manage',
    'employees:manage',
    'employees:view_all',
    'employees:view_own',
    'payroll:view_own',
    'attendance:view_own',
    'leaves:apply',
    'recruitment:manage',
    'careers:view_applications',
    'careers:manage_applications',
    'careers:manage_jobs',
    'careers:download_resumes',
    'careers:manage_recruitment_notifications',
    'payroll:manage',
    'payroll:view_all',
    'attendance:manage',
    'leaves:manage',
    'leaves:approve',
    'production:manage',
    'production:view',
    'inventory:manage',
    'inventory:view',
    'machines:manage',
    'maintenance:manage',
    'finance:manage',
    'finance:view',
    'tasks:manage',
    'safety:manage',
    'contacts:view',
    'contacts:manage',
    'reports:view',
    'reports:export',
    'documents:upload',
    'documents:verify',
    'documents:approve',
  ],
  'Owner': [
    'company:manage',
    'users:manage',
    'employees:manage',
    'employees:view_all',
    'employees:view_own',
    'payroll:view_own',
    'attendance:view_own',
    'leaves:apply',
    'recruitment:manage',
    'careers:view_applications',
    'careers:manage_applications',
    'careers:manage_jobs',
    'careers:download_resumes',
    'careers:manage_recruitment_notifications',
    'payroll:manage',
    'payroll:view_all',
    'attendance:manage',
    'leaves:manage',
    'leaves:approve',
    'production:manage',
    'production:view',
    'inventory:manage',
    'inventory:view',
    'machines:manage',
    'maintenance:manage',
    'finance:manage',
    'finance:view',
    'tasks:manage',
    'safety:manage',
    'reports:view',
    'reports:export',
  ],
  'HR Admin': [
    'users:manage',
    'employees:manage',
    'employees:view_all',
    'employees:view_own',
    'payroll:view_own',
    'attendance:view_own',
    'leaves:apply',
    'recruitment:manage',
    'careers:view_applications',
    'careers:manage_applications',
    'careers:manage_jobs',
    'careers:download_resumes',
    'careers:manage_recruitment_notifications',
    'payroll:manage',
    'payroll:view_all',
    'attendance:manage',
    'leaves:manage',
    'leaves:approve',
    'tasks:manage',
    'safety:report',
    'reports:view',
    'reports:export',
  ],
  'Department Manager': [
    'documents:upload',
    'documents:verify',
    'employees:view_all',
    'employees:view_own',
    'payroll:view_own',
    'attendance:view_department',
    'attendance:view_own',
    'attendance:manage',
    'leaves:apply',
    'leaves:approve',
    'production:manage',
    'production:view',
    'inventory:manage',
    'inventory:request',
    'inventory:view',
    'machines:manage',
    'machines:report_breakdown',
    'maintenance:manage',
    'contacts:view',
    'contacts:manage',
    'tasks:manage',
    'safety:report',
    'reports:view',
  ],
  'Supervisor': [
    'documents:upload',
    'employees:view_own',
    'payroll:view_own',
    'attendance:view_department',
    'attendance:view_own',
    'leaves:apply',
    'production:update',
    'production:view',
    'inventory:request',
    'inventory:view',
    'machines:report_breakdown',
    'tasks:manage',
    'safety:report',
  ],
  'Employee': [
    'employees:view_own',
    'payroll:view_own',
    'attendance:view_own',
    'leaves:apply',
    'tasks:view_assigned',
    'safety:report',
    'machines:report_breakdown',
  ],
};

export function hasPermission(role: string, permission: Permission): boolean {
  const normalized = normalizeRole(role);
  if (role === 'Super Admin' || role === 'Owner' || normalized === 'Super Admin') return true;
  const permissions = ROLE_PERMISSIONS[normalized] || ROLE_PERMISSIONS[role] || [];
  return permissions.includes(permission);
}

export function canAccessSalary(session: UserSession, targetEmployeeId?: string): boolean {
  // Super Admin, Company Admin, Owner, and HR Admin can view all salaries
  if (['Super Admin', 'Company Admin', 'Owner', 'Admin', 'HR Admin'].includes(session.role)) {
    return true;
  }
  // Employee can ONLY view their own salary
  if (targetEmployeeId && session.employeeId && session.employeeId === targetEmployeeId) {
    return true;
  }
  return false;
}

export function canAccessEmployeeDetails(session: UserSession, targetEmployeeId?: string): boolean {
  if (['Super Admin', 'Company Admin', 'Owner', 'Admin', 'HR Admin', 'Department Manager'].includes(session.role)) {
    return true;
  }
  if (targetEmployeeId && session.employeeId && session.employeeId === targetEmployeeId) {
    return true;
  }
  return false;
}

export function getHomeRouteForRole(role: string): string {
  switch (role) {
    case 'Employee':
      return '/app/portal';
    case 'Supervisor':
      return '/app/supervisor';
    case 'Department Manager':
      return '/app/manager';
    case 'HR Admin':
      return '/app/hrms';
    case 'Super Admin':
    case 'Company Admin':
    case 'Owner':
    case 'Admin':
    default:
      return '/app/dashboard';
  }
}
