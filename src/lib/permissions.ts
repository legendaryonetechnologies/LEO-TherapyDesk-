import type { UserRole } from '@/types/domain';

export type PermissionAction =
  | 'view_clients'
  | 'edit_clients'
  | 'archive_clients'
  | 'view_setup'
  | 'edit_setup'
  | 'view_assessments'
  | 'edit_assessments'
  | 'approve_assessments'
  | 'view_sessions'
  | 'edit_sessions'
  | 'complete_sessions'
  | 'view_progress'
  | 'edit_progress'
  | 'review_progress'
  | 'view_billing'
  | 'edit_billing'
  | 'record_payments'
  | 'void_billing'
  | 'view_reports'
  | 'export_data'
  | 'edit_settings'
  | 'manage_backups';

export interface RoleMeta {
  id: UserRole;
  label: string;
  actorName: string;
  description: string;
  badgeClass: string;
}

export const ROLES: RoleMeta[] = [
  {
    id: 'owner',
    label: 'Practice Owner',
    actorName: 'Dr. Ananya Sundaram (Demo)',
    description: 'Full administrative demo access across scheduling, records, billing and settings.',
    badgeClass: 'bg-lilac-100 text-lilac-800 dark:bg-lilac-900/50 dark:text-lilac-200',
  },
  {
    id: 'therapist',
    label: 'Therapist Demo',
    actorName: 'Kavitha Raman (Demo)',
    description: 'View assigned clients/sessions, enter assessments and progress observations.',
    badgeClass: 'bg-slateBlue-100 text-slateBlue-800 dark:bg-slateBlue-800/60 dark:text-slateBlue-100',
  },
  {
    id: 'coordinator',
    label: 'Coordinator',
    actorName: 'Senthil Murugan (Demo)',
    description: 'Manage client registry, therapist setup, session scheduling and reviews.',
    badgeClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200',
  },
  {
    id: 'receptionist',
    label: 'Receptionist',
    actorName: 'Priya Venkatesh (Demo)',
    description: 'Register clients, schedule/check-in attendance and view package balances.',
    badgeClass: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200',
  },
  {
    id: 'accounts',
    label: 'Accounts User',
    actorName: 'Ramesh Iyer (Demo)',
    description: 'Manage prepaid packages, invoices, local payment entries and financial reports.',
    badgeClass: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200',
  },
];

const MATRIX: Record<UserRole, Set<PermissionAction>> = {
  owner: new Set<PermissionAction>([
    'view_clients', 'edit_clients', 'archive_clients',
    'view_setup', 'edit_setup',
    'view_assessments', 'edit_assessments', 'approve_assessments',
    'view_sessions', 'edit_sessions', 'complete_sessions',
    'view_progress', 'edit_progress', 'review_progress',
    'view_billing', 'edit_billing', 'record_payments', 'void_billing',
    'view_reports', 'export_data', 'edit_settings', 'manage_backups',
  ]),
  therapist: new Set<PermissionAction>([
    'view_clients',
    'view_setup',
    'view_assessments', 'edit_assessments',
    'view_sessions', 'complete_sessions',
    'view_progress', 'edit_progress', 'review_progress',
    'view_reports',
  ]),
  coordinator: new Set<PermissionAction>([
    'view_clients', 'edit_clients', 'archive_clients',
    'view_setup', 'edit_setup',
    'view_assessments', 'approve_assessments',
    'view_sessions', 'edit_sessions', 'complete_sessions',
    'view_progress', 'review_progress',
    'view_billing',
    'view_reports', 'export_data',
  ]),
  receptionist: new Set<PermissionAction>([
    'view_clients', 'edit_clients',
    'view_setup',
    'view_sessions', 'edit_sessions', 'complete_sessions',
    'view_billing',
  ]),
  accounts: new Set<PermissionAction>([
    'view_clients',
    'view_setup',
    'view_sessions',
    'view_billing', 'edit_billing', 'record_payments', 'void_billing',
    'view_reports', 'export_data',
  ]),
};

export function can(role: UserRole, action: PermissionAction): boolean {
  return MATRIX[role].has(action);
}

export function getRoleMeta(role: UserRole): RoleMeta {
  return ROLES.find((r) => r.id === role) ?? ROLES[0];
}

export function getAllPermissionActions(): { action: PermissionAction; label: string; group: string }[] {
  return [
    { action: 'view_clients', label: 'View clients', group: 'Clients' },
    { action: 'edit_clients', label: 'Create/edit clients', group: 'Clients' },
    { action: 'archive_clients', label: 'Archive/restore clients', group: 'Clients' },
    { action: 'view_setup', label: 'View therapists & services', group: 'Setup' },
    { action: 'edit_setup', label: 'Configure therapists & services', group: 'Setup' },
    { action: 'view_assessments', label: 'View assessments', group: 'Assessments' },
    { action: 'edit_assessments', label: 'Enter/edit assessments', group: 'Assessments' },
    { action: 'approve_assessments', label: 'Approve/reject assessments', group: 'Assessments' },
    { action: 'view_sessions', label: 'View sessions', group: 'Sessions' },
    { action: 'edit_sessions', label: 'Book/reschedule/cancel sessions', group: 'Sessions' },
    { action: 'complete_sessions', label: 'Mark attendance & complete', group: 'Sessions' },
    { action: 'view_progress', label: 'View progress records', group: 'Progress' },
    { action: 'edit_progress', label: 'Record progress observations', group: 'Progress' },
    { action: 'review_progress', label: 'Review progress records', group: 'Progress' },
    { action: 'view_billing', label: 'View packages & invoices', group: 'Billing' },
    { action: 'edit_billing', label: 'Create packages & invoices', group: 'Billing' },
    { action: 'record_payments', label: 'Record local demo payments', group: 'Billing' },
    { action: 'void_billing', label: 'Void/reverse invoices & payments', group: 'Billing' },
    { action: 'view_reports', label: 'View reports & analytics', group: 'Reports' },
    { action: 'export_data', label: 'Export CSV/Excel/PDF', group: 'Reports' },
    { action: 'edit_settings', label: 'Edit practice settings', group: 'System' },
    { action: 'manage_backups', label: 'Backup, restore & reset data', group: 'System' },
  ];
}
