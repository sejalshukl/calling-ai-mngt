import { apiClient } from './client';
import type { ApiResponse } from '../types/auth';
import type { PaginatedApiResponse } from '../types/billing';
import type { AgentSummary, CampaignContactItem, CampaignItem, ImportReport } from '../types/campaign';

export const campaignApi = {
  async listAgents(organizationId: number): Promise<PaginatedApiResponse<AgentSummary>> {
    const { data } = await apiClient.get<PaginatedApiResponse<AgentSummary>>('/agents', {
      params: { organization_id: organizationId, per_page: 100 },
    });
    return data;
  },

  async listCampaigns(params?: { search?: string; status?: string; page?: number }): Promise<PaginatedApiResponse<CampaignItem>> {
    const { data } = await apiClient.get<PaginatedApiResponse<CampaignItem>>('/campaigns', { params });
    return data;
  },

  async createCampaign(payload: {
    organization_id: number;
    agent_id: number;
    name: string;
    outbound_number: string;
    max_contacts?: number;
  }): Promise<ApiResponse<CampaignItem>> {
    const { data } = await apiClient.post<ApiResponse<CampaignItem>>('/campaigns', payload);
    return data;
  },

  async getContacts(campaignId: number, page = 1): Promise<PaginatedApiResponse<CampaignContactItem>> {
    const { data } = await apiClient.get<PaginatedApiResponse<CampaignContactItem>>(
      `/campaigns/${campaignId}/contacts`,
      { params: { page } }
    );
    return data;
  },

  async importContacts(
    campaignId: number,
    file: File
  ): Promise<ApiResponse<{ report: ImportReport; campaign: CampaignItem }>> {
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await apiClient.post<ApiResponse<{ report: ImportReport; campaign: CampaignItem }>>(
      `/campaigns/${campaignId}/import`,
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
    return data;
  },

  async start(id: number): Promise<ApiResponse<CampaignItem>> {
    const { data } = await apiClient.post<ApiResponse<CampaignItem>>(`/campaigns/${id}/start`);
    return data;
  },

  async pause(id: number): Promise<ApiResponse<CampaignItem>> {
    const { data } = await apiClient.post<ApiResponse<CampaignItem>>(`/campaigns/${id}/pause`);
    return data;
  },

  async resume(id: number): Promise<ApiResponse<CampaignItem>> {
    const { data } = await apiClient.post<ApiResponse<CampaignItem>>(`/campaigns/${id}/resume`);
    return data;
  },

  async stop(id: number): Promise<ApiResponse<CampaignItem>> {
    const { data } = await apiClient.post<ApiResponse<CampaignItem>>(`/campaigns/${id}/stop`);
    return data;
  },
};
