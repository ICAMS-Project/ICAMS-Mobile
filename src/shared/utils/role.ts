/**
 * Chuẩn hóa phân quyền 3 cấp độ của ICAMS:
 * 1. System Role: Admin / System Admin vs Customer / User (hỗ trợ cả string hoặc object { id, name })
 * 2. Workspace Role: Mana / admin / owner vs member
 * 3. Meeting Role: Manager / Secretary / Participant
 */

const SYSTEM_ADMIN_ROLES = ['admin', 'system admin', 'system_admin', 'systemadmin'];
const CUSTOMER_ROLES = ['customer', 'khachhang', 'user'];
const WORKSPACE_MANAGER_ROLES = ['mana', 'admin', 'owner', 'manager'];

export type RoleInput = string | { id?: string; name?: string } | null | undefined;

export const extractRoleName = (role: RoleInput): string => {
  if (!role) return '';
  if (typeof role === 'string') return role.trim();
  if (typeof role === 'object' && typeof role.name === 'string') {
    return role.name.trim();
  }
  return '';
};

export const isSystemAdmin = (role?: RoleInput): boolean => {
  const roleName = extractRoleName(role).toLowerCase();
  if (!roleName) return false;
  return SYSTEM_ADMIN_ROLES.includes(roleName);
};

export const isCustomer = (role?: RoleInput): boolean => {
  const roleName = extractRoleName(role).toLowerCase();
  if (!roleName) return true;
  return CUSTOMER_ROLES.includes(roleName);
};

export const getSystemRoleLabel = (role?: RoleInput): string => {
  if (isSystemAdmin(role)) return 'Quản trị viên';
  return 'Khách hàng';
};

export const isWorkspaceManager = (workspaceRole?: string | null): boolean => {
  if (!workspaceRole || typeof workspaceRole !== 'string') return false;
  return WORKSPACE_MANAGER_ROLES.includes(workspaceRole.trim().toLowerCase());
};

export const getWorkspaceRoleLabel = (workspaceRole?: string | null): string => {
  if (isWorkspaceManager(workspaceRole)) return 'Quản lý';
  return 'Thành viên';
};

export const getWorkspaceRoleBadgeLabel = (workspaceRole?: string | null): string => {
  if (isWorkspaceManager(workspaceRole)) return 'Quản lý';
  return 'Thành viên';
};

export const isMeetingManager = (meetingRole?: string | null): boolean => {
  if (!meetingRole || typeof meetingRole !== 'string') return false;
  return meetingRole.trim().toLowerCase() === 'manager';
};

export const isMeetingSecretary = (meetingRole?: string | null): boolean => {
  if (!meetingRole || typeof meetingRole !== 'string') return false;
  return meetingRole.trim().toLowerCase() === 'secretary';
};

export const canManageMeeting = (meetingRole?: string | null): boolean => {
  return isMeetingManager(meetingRole) || isMeetingSecretary(meetingRole);
};

export const getMeetingRoleLabel = (meetingRole?: string | null): string => {
  if (!meetingRole || typeof meetingRole !== 'string') return 'Thành viên';
  switch (meetingRole.trim().toLowerCase()) {
    case 'manager':
      return 'Chủ trì';
    case 'secretary':
      return 'Thư ký';
    case 'participant':
      return 'Người tham gia';
    default:
      return meetingRole;
  }
};
