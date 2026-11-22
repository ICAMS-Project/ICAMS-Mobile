import apiClient from '@/shared/services/apiClient';
import { API_ENDPOINTS } from '@/shared/constants';
import { extractList } from '@/shared/utils/format';
import { AppNotification } from '../types';

export const notificationService = {
  getNotifications: async (params?: { isRead?: boolean }): Promise<AppNotification[]> => {
    const response = await apiClient.get(API_ENDPOINTS.NOTIFICATIONS.BASE, { params });
    return extractList<AppNotification>(response.data);
  },

  getUnreadCount: async (): Promise<number> => {
    try {
      const response = await apiClient.get(API_ENDPOINTS.NOTIFICATIONS.UNREAD_COUNT);
      const data = response.data;
      if (typeof data === 'number') return data;
      if (typeof data?.count === 'number') return data.count;
      if (typeof data?.unreadCount === 'number') return data.unreadCount;
      if (typeof data?.data?.count === 'number') return data.data.count;
      if (typeof data?.data === 'number') return data.data;
      return 0;
    } catch {
      return 0;
    }
  },

  markAsRead: async (id: string) => {
    const response = await apiClient.patch(API_ENDPOINTS.NOTIFICATIONS.MARK_READ(id));
    return response.data;
  },

  markAllAsRead: async () => {
    const response = await apiClient.post(API_ENDPOINTS.NOTIFICATIONS.MARK_ALL_READ);
    return response.data;
  },

  deleteNotification: async (id: string) => {
    const response = await apiClient.delete(API_ENDPOINTS.NOTIFICATIONS.DELETE(id));
    return response.data;
  },
};
