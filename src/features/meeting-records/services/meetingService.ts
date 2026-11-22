import apiClient from '@/shared/services/apiClient';
import { API_ENDPOINTS } from '@/shared/constants';
import { extractItem, extractList } from '@/shared/utils/format';
import {
  AudioSegment,
  AudioUpload,
  CreateMeetingPayload,
  MeetingMinute,
  MeetingRecord,
  MeetingRecordUser,
  TranscriptItem,
} from '../types';

export const meetingService = {
  getMeetingsByWorkspace: async (workspaceId: string): Promise<MeetingRecord[]> => {
    const response = await apiClient.get(API_ENDPOINTS.MEETING_RECORDS.BASE, {
      params: { workspaceId },
    });
    return extractList<MeetingRecord>(response.data);
  },

  createMeeting: async (payload: CreateMeetingPayload): Promise<MeetingRecord> => {
    const response = await apiClient.post(API_ENDPOINTS.MEETING_RECORDS.BASE, payload);
    return extractItem<MeetingRecord>(response.data);
  },

  getMeetingById: async (id: string): Promise<MeetingRecord> => {
    const response = await apiClient.get(API_ENDPOINTS.MEETING_RECORDS.BY_ID(id));
    return extractItem<MeetingRecord>(response.data);
  },

  getMeetingUsers: async (id: string): Promise<MeetingRecordUser[]> => {
    const response = await apiClient.get(API_ENDPOINTS.MEETING_RECORDS.USERS(id));
    return extractList<MeetingRecordUser>(response.data);
  },

  addMeetingUser: async (
    meetingId: string,
    payload: { userId?: string; email?: string; meetingRole: string }
  ) => {
    const response = await apiClient.post(
      API_ENDPOINTS.MEETING_RECORDS.ASSIGN_USER(meetingId),
      payload
    );
    return response.data;
  },

  uploadAudio: async (
    meetingId: string,
    fileUri: string,
    fileName: string,
    mimeType?: string
  ): Promise<AudioUpload> => {
    const formData = new FormData();
    const fileToUpload: any = {
      uri: fileUri,
      name: fileName || `meeting_audio_${Date.now()}.m4a`,
      type: mimeType || 'audio/m4a',
    };
    formData.append('file', fileToUpload);
    formData.append('meetingId', meetingId);

    const response = await apiClient.post(API_ENDPOINTS.UPLOAD.AUDIO, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return extractItem<AudioUpload>(response.data);
  },

  getAudioUpload: async (audioUploadId: string): Promise<AudioUpload> => {
    const response = await apiClient.get(API_ENDPOINTS.AUDIO_UPLOADS.BASE, {
      params: { id: audioUploadId },
    });
    const list = extractList<AudioUpload>(response.data);
    if (list.length > 0) return list[0];
    return extractItem<AudioUpload>(response.data);
  },

  getAudioSegments: async (audioUploadId: string): Promise<AudioSegment[]> => {
    const response = await apiClient.get(
      API_ENDPOINTS.AUDIO_SEGMENTS.BY_UPLOAD(audioUploadId)
    );
    return extractList<AudioSegment>(response.data);
  },

  identifyAllSpeakers: async (audioUploadId: string) => {
    const response = await apiClient.post(
      API_ENDPOINTS.AUDIO_SEGMENTS.IDENTIFY_ALL(audioUploadId)
    );
    return response.data;
  },

  sendSttAll: async (audioUploadId: string) => {
    const response = await apiClient.post(
      API_ENDPOINTS.TRANSCRIPTS.SEND_STT_ALL(audioUploadId)
    );
    return response.data;
  },

  getTranscripts: async (audioUploadId?: string): Promise<TranscriptItem[]> => {
    const response = await apiClient.get(API_ENDPOINTS.TRANSCRIPTS.BASE, {
      params: audioUploadId ? { audioUploadId } : undefined,
    });
    return extractList<TranscriptItem>(response.data);
  },

  generateMinutes: async (audioUploadId: string) => {
    const response = await apiClient.post(
      API_ENDPOINTS.MEETING_MINUTES.GENERATE(audioUploadId)
    );
    return response.data;
  },

  getMeetingMinutes: async (params?: {
    meetingRecordId?: string;
    audioUploadId?: string;
  }): Promise<MeetingMinute[]> => {
    try {
      const response = await apiClient.get(API_ENDPOINTS.MEETING_MINUTES.BASE, { params });
      const list = extractList<MeetingMinute>(response.data);
      if (list.length > 0) return list;
      const single = extractItem<MeetingMinute>(response.data);
      if (single && single.id) return [single];
    } catch {
      // Fallback to /meeting-minutes/my-minutes
    }
    try {
      const fallback = await apiClient.get(API_ENDPOINTS.MEETING_MINUTES.MY_MINUTES, {
        params,
      });
      return extractList<MeetingMinute>(fallback.data);
    } catch {
      return [];
    }
  },

  getMeetingSummary: async (audioUploadId: string): Promise<any> => {
    const response = await apiClient.get(API_ENDPOINTS.MEETING_MINUTES.SUMMARY, {
      params: { audioUploadId },
    });
    return extractItem(response.data);
  },
};
