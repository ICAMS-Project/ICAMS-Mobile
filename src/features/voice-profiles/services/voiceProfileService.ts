import apiClient from '@/shared/services/apiClient';
import { API_ENDPOINTS } from '@/shared/constants';
import { extractItem, extractList } from '@/shared/utils/format';
import { BASE_URL } from '@/shared/config/api';
import { storage } from '@/shared/utils/storage';
import { VoiceProfile, VoiceUploadEvent } from '../types';

export const voiceProfileService = {
  getProfiles: async (userId?: string): Promise<VoiceProfile[]> => {
    try {
      // Customer dùng /profiles/my-profile để chỉ lấy mẫu giọng của chính mình
      const response = await apiClient.get(API_ENDPOINTS.PROFILES.MY_PROFILE);
      const data = response.data;
      let list: VoiceProfile[] = [];
      if (Array.isArray(data?.profiles)) list = data.profiles;
      else if (Array.isArray(data?.voiceProfiles)) list = data.voiceProfiles;
      else if (Array.isArray(data?.voiceSamples)) list = data.voiceSamples;
      else list = extractList<VoiceProfile>(data);

      if (userId) {
        return list.filter((p) => !p.userId || p.userId === userId);
      }
      return list;
    } catch {
      const response = await apiClient.get(API_ENDPOINTS.PROFILES.BASE, {
        params: userId ? { userId } : undefined,
      });
      const list = extractList<VoiceProfile>(response.data);
      if (userId) {
        return list.filter((p) => p.userId === userId);
      }
      return list;
    }
  },

  getProfileById: async (id: string): Promise<VoiceProfile> => {
    const response = await apiClient.get(API_ENDPOINTS.PROFILES.BY_ID(id));
    return extractItem<VoiceProfile>(response.data);
  },

  createProfile: async (payload: { name?: string; userId?: string }) => {
    const response = await apiClient.post(API_ENDPOINTS.PROFILES.BASE, payload);
    return extractItem<VoiceProfile>(response.data);
  },

  uploadVoiceSample: async (
    fileUri: string,
    fileName: string,
    userId?: string,
    isDefault: boolean = false,
    mimeType?: string,
    onProgress?: (event: VoiceUploadEvent) => void
  ): Promise<any> => {
    return new Promise(async (resolve, reject) => {
      try {
        const token = await storage.getItem('access_token');
        const formData = new FormData();
        const fileToUpload: any = {
          uri: fileUri,
          name: fileName || `voice_sample_${Date.now()}.m4a`,
          type: mimeType || 'audio/m4a',
        };

        formData.append('file', fileToUpload);
        if (userId) {
          formData.append('userId', userId);
        }
        if (isDefault) {
          formData.append('isDefault', 'true');
        }

        const xhr = new XMLHttpRequest();
        const cleanBaseUrl = BASE_URL.replace(/\/+$/, '');
        // Gọi endpoint có SSE stream để nhận tiến trình xử lý real-time
        xhr.open('POST', `${cleanBaseUrl}${API_ENDPOINTS.PROFILES.UPLOAD}?sse=true`);

        if (token) {
          xhr.setRequestHeader('Authorization', `Bearer ${token}`);
        }
        xhr.setRequestHeader('Accept', 'text/event-stream, application/json');

        let lastProcessedIndex = 0;
        let pendingChunk = '';
        let lastResultData: any = null;
        let lastEventKey = '';

        const parseStreamData = (rawText: string) => {
          if (!rawText || rawText.length <= lastProcessedIndex) return;

          const newChunk = rawText.slice(lastProcessedIndex);
          lastProcessedIndex = rawText.length;

          const combined = pendingChunk + newChunk;
          const lines = combined.split('\n');
          pendingChunk = lines.pop() || ''; // Dòng cuối có thể chưa đầy đủ

          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line || !line.startsWith('data:')) continue;

            const jsonStr = line.replace(/^data:\s*/, '').trim();
            if (!jsonStr) continue;

            try {
              const eventData: VoiceUploadEvent = JSON.parse(jsonStr);

              // Tránh bắn trùng lặp các sự kiện liên tiếp giống hệt nhau
              const eventKey = `${eventData.stage}_${eventData.percent}_${eventData.message}`;
              if (eventKey !== lastEventKey) {
                lastEventKey = eventKey;
                onProgress?.(eventData);
              }

              if (eventData.data) {
                lastResultData = eventData.data;
              }
            } catch {
              // Bỏ qua dòng JSON chưa trọn vẹn trong chunk hiện tại
            }
          }
        };

        xhr.onprogress = () => {
          parseStreamData(xhr.responseText);
        };

        xhr.onreadystatechange = () => {
          if (xhr.readyState === 3 || xhr.readyState === 4) {
            parseStreamData(xhr.responseText);
          }

          if (xhr.readyState === 4) {
            // Xử lý nốt dòng cuối nếu còn trong buffer
            if (pendingChunk.trim().startsWith('data:')) {
              try {
                const eventData: VoiceUploadEvent = JSON.parse(
                  pendingChunk.trim().replace(/^data:\s*/, '')
                );
                onProgress?.(eventData);
                if (eventData.data) lastResultData = eventData.data;
              } catch {}
            }

            if (xhr.status >= 200 && xhr.status < 300) {
              // Trường hợp server phản hồi plain JSON thay vì SSE
              if (!lastResultData) {
                try {
                  const directJson = JSON.parse(xhr.responseText);
                  lastResultData = directJson.data || directJson;
                } catch {}
              }
              resolve(lastResultData || { success: true });
            } else {
              let errorMsg = 'Tải lên mẫu giọng nói thất bại.';
              try {
                const errObj = JSON.parse(xhr.responseText);
                errorMsg = errObj.message || errorMsg;
              } catch {
                if (xhr.status === 413) {
                  errorMsg = 'File âm thanh quá lớn.';
                } else if (xhr.status === 401) {
                  errorMsg = 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
                }
              }
              reject(new Error(errorMsg));
            }
          }
        };

        xhr.onerror = () => {
          reject(new Error('Lỗi kết nối máy chủ khi tải lên mẫu giọng.'));
        };

        xhr.ontimeout = () => {
          reject(new Error('Hết thời gian chờ xử lý tải lên (Timeout).'));
        };

        xhr.timeout = 180000; // 3 phút cho toàn bộ pipeline AI
        xhr.send(formData);
      } catch (err) {
        reject(err);
      }
    });
  },

  setDefault: async (profileId: string) => {
    const response = await apiClient.patch(API_ENDPOINTS.PROFILES.SET_DEFAULT(profileId));
    return response.data;
  },

  remove: async (profileId: string) => {
    const response = await apiClient.delete(API_ENDPOINTS.PROFILES.DELETE(profileId));
    return response.data;
  },
};
