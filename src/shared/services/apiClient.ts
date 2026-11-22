import axios from 'axios';
import { storage } from '../utils/storage';
import { BASE_URL } from '../config/api';
import { API_ENDPOINTS } from '../constants';

const apiClient = axios.create({
  baseURL: BASE_URL,
  timeout: 60000, // Timeout dài cho các tác vụ xử lý audio/AI
});

// Interceptor tự động đính kèm Bearer token vào Header
apiClient.interceptors.request.use(async (config) => {
  try {
    const token = await storage.getItem('access_token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  } catch (error) {
    console.error('Lỗi khi đọc token từ storage:', error);
  }
  return config;
});

// Interceptor tự động refresh token khi nhận 401
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      try {
        const refreshToken = await storage.getItem('refresh_token');
        if (refreshToken) {
          const res = await axios.post(`${BASE_URL}${API_ENDPOINTS.AUTH.REFRESH}`, { refreshToken });
          if (res.data?.access_token) {
            await storage.setItem('access_token', res.data.access_token);
            if (res.data.refresh_token) {
              await storage.setItem('refresh_token', res.data.refresh_token);
            }
            originalRequest.headers.Authorization = `Bearer ${res.data.access_token}`;
            return apiClient(originalRequest);
          }
        }
      } catch (refreshErr) {
        await storage.deleteItem('access_token');
        await storage.deleteItem('refresh_token');
      }
    }
    return Promise.reject(error);
  }
);

export default apiClient;
