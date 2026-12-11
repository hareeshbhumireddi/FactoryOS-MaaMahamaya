export const STAFF_COMPLAINT_CATEGORIES = [
  'Salary and Payroll',
  'Workplace Facilities',
  'Workplace Safety and Security',
  'Working Conditions',
  'Shift and Scheduling',
  'Supervisor or Management Issues',
  'Harassment or Misconduct',
  'Leave and Benefits',
  'Machinery and Equipment',
  'Accommodation and Transportation',
  'Other',
] as const;

export const VILLAGE_COMPLAINT_CATEGORIES = [
  'Water Supply',
  'Road and Infrastructure',
  'Environmental Concerns',
  'Dust and Air Quality',
  'Noise Pollution',
  'Transportation',
  'Employment Requests',
  'Public Safety',
  'Community Development',
  'Facilities and Sanitation',
  'Other',
] as const;

export const RECORDED_THROUGH_OPTIONS = [
  'Employee Portal',
  'Official Website',
  'Direct Visit',
  'Telephone Call',
  'Email',
  'HR Department',
  'Supervisor',
  'Admin Office',
  'Written Letter',
  'Community Representative',
  'Management',
  'Other',
] as const;

export const COMPLAINT_STATUSES = [
  'REGISTERED',
  'ACKNOWLEDGED',
  'ASSIGNED',
  'UNDER_INVESTIGATION',
  'ACTION_IN_PROGRESS',
  'RESOLUTION_PROPOSED',
  'RESOLVED',
  'CLOSED',
  'ON_HOLD',
  'ESCALATED',
  'REJECTED',
  'REOPENED',
] as const;

export const COMPLAINT_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;

export const DEFAULT_SLA_HOURS: Record<string, number> = {
  CRITICAL: 24,
  HIGH: 72,
  MEDIUM: 168,
  LOW: 360,
};
