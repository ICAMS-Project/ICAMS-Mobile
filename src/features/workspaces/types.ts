export interface UserVoiceProfileItem {
  id: string;
  userId?: string;
  durationSeconds?: number;
  sampleStatus?: 'Completed' | 'Deleted' | 'Processing' | 'Failed' | string;
  isDefault?: boolean;
  createdAt?: string;
}

export interface WorkspaceUser {
  id?: string;
  userId: string;
  workspaceId?: string;
  workspaceRole: 'Mana' | 'admin' | 'member' | string;
  joinedAt?: string;
  user?: {
    id: string;
    email: string;
    fullName?: string;
    phoneNumber?: string | null;
    profilePicture?: string;
    isActive?: string;
    profiles?: UserVoiceProfileItem[];
    role?: {
      id: string;
      name: string;
      isActive?: string;
    };
  };
  fullName?: string;
  email?: string;
  createdAt?: string;
}

export interface Workspace {
  id: string;
  name: string;
  description?: string;
  isActive?: 'active' | 'inactive' | string;
  status?: 'active' | 'inactive' | string;
  workspaceRole?: string;
  myRole?: string;
  memberCount?: number;
  workspaceUsers?: WorkspaceUser[];
  users?: WorkspaceUser[];
  members?: WorkspaceUser[];
  createdAt?: string;
  updatedAt?: string;
}

export interface UpdateWorkspacePayload {
  name?: string;
  description?: string;
}

export interface AssignWorkspaceUserPayload {
  userId?: string;
  email?: string;
  workspaceRole?: 'Mana' | 'member' | string;
}

export interface SystemUserOption {
  id: string;
  fullName?: string;
  email: string;
  phoneNumber?: string | null;
  isActive?: string;
}
