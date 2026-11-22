import apiClient from '@/shared/services/apiClient';
import { API_ENDPOINTS } from '@/shared/constants';
import { extractItem } from '@/shared/utils/format';

export interface UpdateProfilePayload {
  fullName?: string;
  phoneNumber?: string;
  profilePicture?: string;
}

export interface ChangePasswordPayload {
  oldPassword: string;
  newPassword: string;
}

export const profileUserService = {
  updateUser: async (userId: string, payload: UpdateProfilePayload) => {
    const response = await apiClient.patch(API_ENDPOINTS.USERS.UPDATE(userId), payload);
    return extractItem(response.data);
  },

  changePassword: async (payload: ChangePasswordPayload) => {
    const response = await apiClient.post(API_ENDPOINTS.AUTH.CHANGE_PASSWORD, payload);
    return response.data;
  },
};
