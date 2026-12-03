import { apiClient } from './client';
import type { AdminUser, ApiResponse, LoginPayload, LoginResponseData } from '../types/auth';

export const authApi = {
  async login(payload: LoginPayload): Promise<ApiResponse<LoginResponseData>> {
    const { data } = await apiClient.post<ApiResponse<LoginResponseData>>('/auth/login', payload);
    return data;
  },

  async me(): Promise<ApiResponse<AdminUser>> {
    const { data } = await apiClient.get<ApiResponse<AdminUser>>('/auth/me');
    return data;
  },

  async logout(): Promise<ApiResponse<null>> {
    const { data } = await apiClient.post<ApiResponse<null>>('/auth/logout');
    return data;
  },

  async health(): Promise<ApiResponse<{ status: string; timestamp: string }>> {
    const { data } = await apiClient.get<ApiResponse<{ status: string; timestamp: string }>>('/health');
    return data;
  },
};
