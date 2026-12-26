import type { PermissionKey, RolePermissionMatrix, UserRole } from './types';

export interface RoleMeta {
  id: UserRole;
  label: string;
  shortLabel: string;
  actorName: string;
  description: string;
  badgeColor: string;
}

export const ROLES: RoleMeta[] = [
  {
    id: 'operations_manager',
    label: 'Operations Manager',
    shortLabel: 'Ops Manager',
    actorName: 'Aravind Sundaram',
    description: 'Full access across returns, approvals, exceptions, stock, refunds, and settings.',
    badgeColor: 'bg-coral-500/15 text-coral-700 dark:text-coral-300 border-coral-500/30',
  },
  {
    id: 'support_agent',
    label: 'Support Agent',
    shortLabel: 'Support',
    actorName: 'Priya Dharshini',
    description: 'Manage order references, log RMA requests, review policy outcomes, and view refunds.',
    badgeColor: 'bg-lilac-500/15 text-lilac-700 dark:text-lilac-300 border-lilac-500/30',
  },
  {
    id: 'returns_clerk',
    label: 'Returns Clerk',
    shortLabel: 'Clerk',
    actorName: 'Karthik Raj',
    description: 'Record inbound receipts, partial shipments, discrepancies, and execute approved restocks.',
    badgeColor: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
  },
  {
    id: 'quality_inspector',
    label: 'Quality Inspector',
    shortLabel: 'Inspector',
    actorName: 'Meenakshi Iyer',
    description: 'Complete condition checklists, assign grades A–F, and propose disposition decisions.',
    badgeColor: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  },
  {
    id: 'finance_reviewer',
    label: 'Finance Reviewer',
    shortLabel: 'Finance',
    actorName: 'Senthil Nathan',
    description: 'Review refund calculations, approve/post/reverse simulated refund records, and export reports.',
    badgeColor: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  },
];

export const ROLE_PERMISSIONS: RolePermissionMatrix = {
  operations_manager: [
    'orders:read',
    'orders:write',
    'orders:import',
    'rmas:read',
    'rmas:write',
    'rmas:approve',
    'inbound:read',
    'inbound:write',
    'inbound:exception',
    'inspections:read',
    'inspections:write',
    'inspections:approve',
    'restock:read',
    'restock:write',
    'refunds:read',
    'refunds:write',
    'refunds:approve',
    'refunds:reverse',
    'reports:read',
    'reports:export',
    'settings:manage',
    'data:backup',
    'data:reset',
    'records:archive',
  ],
  support_agent: [
    'orders:read',
    'orders:write',
    'orders:import',
    'rmas:read',
    'rmas:write',
    'rmas:approve',
    'inbound:read',
    'inspections:read',
    'restock:read',
    'refunds:read',
    'reports:read',
  ],
  returns_clerk: [
    'orders:read',
    'rmas:read',
    'inbound:read',
    'inbound:write',
    'inspections:read',
    'restock:read',
    'restock:write',
    'reports:read',
  ],
  quality_inspector: [
    'orders:read',
    'rmas:read',
    'inbound:read',
    'inspections:read',
    'inspections:write',
    'inspections:approve',
    'restock:read',
    'reports:read',
  ],
  finance_reviewer: [
    'orders:read',
    'rmas:read',
    'inbound:read',
    'inspections:read',
    'restock:read',
    'refunds:read',
    'refunds:write',
    'refunds:approve',
    'refunds:reverse',
    'reports:read',
    'reports:export',
    'data:backup',
  ],
};

export function hasPermission(role: UserRole, permission: PermissionKey): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function getRoleMeta(role: UserRole): RoleMeta {
  return ROLES.find((r) => r.id === role) ?? ROLES[0];
}
