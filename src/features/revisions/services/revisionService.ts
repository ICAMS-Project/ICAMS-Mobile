import apiClient from '@/shared/services/apiClient';
import { API_ENDPOINTS } from '@/shared/constants';
import { extractItem, extractList } from '@/shared/utils/format';
import { CreateRevisionPayload, RequestRevision, UpdateRevisionPayload } from '../types';

export const revisionService = {
  getRevisions: async (params?: {
    meetingRecordId?: string;
    status?: string;
  }): Promise<RequestRevision[]> => {
    const response = await apiClient.get(API_ENDPOINTS.REQUEST_REVISIONS.BASE, { params });
    return extractList<RequestRevision>(response.data);
  },

  getRevisionById: async (id: string): Promise<RequestRevision> => {
    const response = await apiClient.get(API_ENDPOINTS.REQUEST_REVISIONS.BY_ID(id));
    return extractItem<RequestRevision>(response.data);
  },

  createRevision: async (payload: CreateRevisionPayload): Promise<RequestRevision> => {
    const response = await apiClient.post(API_ENDPOINTS.REQUEST_REVISIONS.BASE, payload);
    return extractItem<RequestRevision>(response.data);
  },

  updateRevision: async (
    id: string,
    payload: UpdateRevisionPayload
  ): Promise<RequestRevision> => {
    const response = await apiClient.patch(API_ENDPOINTS.REQUEST_REVISIONS.BY_ID(id), payload);
    return extractItem<RequestRevision>(response.data);
  },
};
