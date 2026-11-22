import apiClient from '@/shared/services/apiClient';
import { API_ENDPOINTS } from '@/shared/constants';
import { LoginPayload, RegisterPayload, VerifyOtpPayload } from '../types';

export const authService = {
  login: async (payload: LoginPayload) => {
    const response = await apiClient.post(API_ENDPOINTS.AUTH.LOGIN, payload);
    return response.data;
  },

  register: async (payload: RegisterPayload) => {
    const response = await apiClient.post(API_ENDPOINTS.AUTH.REGISTER, payload);
    return response.data;
  },

  verifyOtp: async (payload: VerifyOtpPayload) => {
    const response = await apiClient.post(API_ENDPOINTS.AUTH.VERIFY_EMAIL, payload);
    return response.data;
  },

  resendOtp: async (email: string) => {
    const response = await apiClient.post(API_ENDPOINTS.AUTH.RESEND_OTP, { email });
    return response.data;
  },

  getProfile: async () => {
    const response = await apiClient.get(API_ENDPOINTS.AUTH.ME);
    return response.data;
  },

  logout: async () => {
    const response = await apiClient.post(API_ENDPOINTS.AUTH.LOGOUT);
    return response.data;
  },
};
