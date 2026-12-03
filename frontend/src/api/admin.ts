import { apiClient } from './client';
import type { AdminUser, ApiResponse } from '../types/auth';
import type { PaginatedApiResponse, WalletTransactionItem } from '../types/billing';

export interface RoleRecord {
  id: number;
  name: string;
  label: string;
  permissions: string[];
}

export interface PermissionRecord {
  id: number;
  name: string;
  group: string;
}

export interface DashboardSummary {
  active_organizations: number;
  inactive_organizations: number;
  active_agents: number;
  total_calls: number;
  total_revenue: string;
  total_cost: string;
  total_profit: string;
  monthly_series: Array<{
    month: string;
    calls: number;
    revenue: string;
    cost: string;
    profit: string;
  }>;
}

export interface OrganizationRecord {
  id: number;
  name: string;
  slug: string;
  email: string | null;
  status: 'active' | 'inactive';
  concurrency_limit: number;
  features: string[];
  agents_count?: number;
  wallet?: { id: number; balance: string; currency: string } | null;
  agents?: AgentRecord[];
  created_at: string | null;
}

export interface AgentRecord {
  id: number;
  organization_id: number;
  organization?: { id: number; name: string };
  name: string;
  phone_number: string | null;
  voice: string;
  languages: string[];
  call_transfer_enabled: boolean;
  transfer_number: string | null;
  direction: 'inbound' | 'outbound' | 'both';
  call_type: 'sip' | 'web';
  status: 'active' | 'inactive';
  created_at: string | null;
}

export interface CallTransactionRecord {
  id: number;
  organization?: { id: number; name: string };
  agent?: { id: number; name: string };
  direction: string;
  call_type: string;
  from_number: string | null;
  to_number: string | null;
  duration_seconds: number;
  cost: string;
  revenue: string;
  profit: string;
  status: string;
  called_at: string | null;
}

export interface FinanceSummaryResponse {
  totals: {
    total_calls: number;
    total_duration_seconds: number;
    total_cost: string;
    total_revenue: string;
    total_profit: string;
    margin_percentage: string;
  };
  by_organization: Array<{
    organization_id: number;
    organization_name: string;
    calls: number;
    cost: string;
    revenue: string;
    profit: string;
    margin_percentage: string;
  }>;
}

export interface AuditLogRecord {
  id: number;
  admin?: { id: number; name: string; email: string } | null;
  action: string;
  auditable_type: string | null;
  auditable_id: number | null;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  ip_address: string | null;
  created_at: string | null;
}

export const adminApi = {
  async getDashboard(params?: { from_date?: string; to_date?: string }): Promise<ApiResponse<DashboardSummary>> {
    const { data } = await apiClient.get<ApiResponse<DashboardSummary>>('/dashboard/summary', { params });
    return data;
  },

  async listOrganizations(params?: Record<string, string | number | undefined>): Promise<PaginatedApiResponse<OrganizationRecord>> {
    const { data } = await apiClient.get<PaginatedApiResponse<OrganizationRecord>>('/organizations', { params });
    return data;
  },

  async getOrganization(id: number): Promise<ApiResponse<{ organization: OrganizationRecord; recent_transactions: WalletTransactionItem[] }>> {
    const { data } = await apiClient.get<ApiResponse<{ organization: OrganizationRecord; recent_transactions: WalletTransactionItem[] }>>(`/organizations/${id}`);
    return data;
  },

  async createOrganization(payload: Record<string, unknown>): Promise<ApiResponse<OrganizationRecord>> {
    const { data } = await apiClient.post<ApiResponse<OrganizationRecord>>('/organizations', payload);
    return data;
  },

  async updateOrganization(id: number, payload: Record<string, unknown>): Promise<ApiResponse<OrganizationRecord>> {
    const { data } = await apiClient.put<ApiResponse<OrganizationRecord>>(`/organizations/${id}`, payload);
    return data;
  },

  async deleteOrganization(id: number): Promise<ApiResponse<null>> {
    const { data } = await apiClient.delete<ApiResponse<null>>(`/organizations/${id}`);
    return data;
  },

  async bulkOrganizations(ids: number[], action: 'activate' | 'deactivate' | 'delete'): Promise<ApiResponse<{ affected: number }>> {
    const { data } = await apiClient.post<ApiResponse<{ affected: number }>>('/organizations/bulk-action', { ids, action });
    return data;
  },

  async listAgents(params?: Record<string, string | number | undefined>): Promise<PaginatedApiResponse<AgentRecord>> {
    const { data } = await apiClient.get<PaginatedApiResponse<AgentRecord>>('/agents', { params });
    return data;
  },

  async createAgent(payload: Record<string, unknown>): Promise<ApiResponse<AgentRecord>> {
    const { data } = await apiClient.post<ApiResponse<AgentRecord>>('/agents', payload);
    return data;
  },

  async updateAgent(id: number, payload: Record<string, unknown>): Promise<ApiResponse<AgentRecord>> {
    const { data } = await apiClient.put<ApiResponse<AgentRecord>>(`/agents/${id}`, payload);
    return data;
  },

  async deleteAgent(id: number): Promise<ApiResponse<null>> {
    const { data } = await apiClient.delete<ApiResponse<null>>(`/agents/${id}`);
    return data;
  },

  async listFinanceTransactions(params?: Record<string, string | number | undefined>): Promise<PaginatedApiResponse<CallTransactionRecord>> {
    const { data } = await apiClient.get<PaginatedApiResponse<CallTransactionRecord>>('/finance/transactions', { params });
    return data;
  },

  async getFinanceSummary(params?: Record<string, string | number | undefined>): Promise<ApiResponse<FinanceSummaryResponse>> {
    const { data } = await apiClient.get<ApiResponse<FinanceSummaryResponse>>('/finance/summary', { params });
    return data;
  },

  async listAuditLogs(params?: Record<string, string | number | undefined>): Promise<PaginatedApiResponse<AuditLogRecord>> {
    const { data } = await apiClient.get<PaginatedApiResponse<AuditLogRecord>>('/audit-logs', { params });
    return data;
  },

  async listRolesAndPermissions(): Promise<ApiResponse<{ roles: RoleRecord[]; permissions: PermissionRecord[] }>> {
    const { data } = await apiClient.get<ApiResponse<{ roles: RoleRecord[]; permissions: PermissionRecord[] }>>('/roles');
    return data;
  },

  async createRole(payload: { label: string; permissions: string[] }): Promise<ApiResponse<RoleRecord>> {
    const { data } = await apiClient.post<ApiResponse<RoleRecord>>('/roles', payload);
    return data;
  },

  async syncRolePermissions(roleId: number, permissions: string[]): Promise<ApiResponse<RoleRecord>> {
    const { data } = await apiClient.put<ApiResponse<RoleRecord>>(`/roles/${roleId}/permissions`, { permissions });
    return data;
  },

  async listAdmins(params?: { search?: string; role_id?: string; is_active?: string }): Promise<ApiResponse<AdminUser[]>> {
    const { data } = await apiClient.get<ApiResponse<AdminUser[]>>('/admins', { params });
    return data;
  },

  async createAdmin(payload: {
    name: string;
    email: string;
    password: string;
    role_id: number;
    is_active: boolean;
  }): Promise<ApiResponse<AdminUser>> {
    const { data } = await apiClient.post<ApiResponse<AdminUser>>('/admins', payload);
    return data;
  },

  async updateAdmin(
    id: number,
    payload: { role_id?: number; is_active?: boolean; name?: string; email?: string; password?: string }
  ): Promise<ApiResponse<AdminUser>> {
    const { data } = await apiClient.put<ApiResponse<AdminUser>>(`/admins/${id}`, payload);
    return data;
  },
};
