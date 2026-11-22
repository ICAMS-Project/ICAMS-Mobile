import apiClient from '@/shared/services/apiClient';
import { API_ENDPOINTS } from '@/shared/constants';
import { extractItem, extractList } from '@/shared/utils/format';
import {
  AssignWorkspaceUserPayload,
  SystemUserOption,
  UpdateWorkspacePayload,
  Workspace,
} from '../types';

export const workspaceService = {
  getMyWorkspaces: async (): Promise<Workspace[]> => {
    const response = await apiClient.get(API_ENDPOINTS.WORKSPACES.MY_WORKSPACES);
    return extractList<Workspace>(response.data);
  },

  getWorkspaceById: async (id: string): Promise<Workspace> => {
    const response = await apiClient.get(API_ENDPOINTS.WORKSPACES.BY_ID(id));
    return extractItem<Workspace>(response.data);
  },

  updateWorkspace: async (
    id: string,
    payload: UpdateWorkspacePayload
  ): Promise<Workspace> => {
    const response = await apiClient.patch(API_ENDPOINTS.WORKSPACES.BY_ID(id), payload);
    return extractItem<Workspace>(response.data);
  },

  assignUser: async (
    workspaceId: string,
    payload: AssignWorkspaceUserPayload
  ) => {
    const response = await apiClient.post(
      API_ENDPOINTS.WORKSPACES.ASSIGN_USER(workspaceId),
      payload
    );
    return response.data;
  },

  removeUser: async (workspaceId: string, userId: string) => {
    const response = await apiClient.delete(
      API_ENDPOINTS.WORKSPACES.REMOVE_USER(workspaceId, userId)
    );
    return response.data;
  },

  searchUsers: async (search?: string): Promise<SystemUserOption[]> => {
    try {
      const response = await apiClient.get(API_ENDPOINTS.USERS.BASE, {
        params: search ? { search, limit: 20 } : { limit: 20 },
      });
      return extractList<SystemUserOption>(response.data);
    } catch {
      return [];
    }
  },
};
