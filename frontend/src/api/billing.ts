import { apiClient } from './client';
import type { ApiResponse } from '../types/auth';
import type {
  OrganizationSummary,
  PackageItem,
  PackagePayload,
  PaginatedApiResponse,
  PaginationMeta,
  PaymentItem,
  StripeGatewaySettings,
  WalletItem,
  WalletTransactionItem,
} from '../types/billing';

export const billingApi = {
  async listOrganizations(): Promise<PaginatedApiResponse<OrganizationSummary>> {
    const { data } = await apiClient.get<PaginatedApiResponse<OrganizationSummary>>('/organizations', {
      params: { per_page: 100 },
    });
    return data;
  },

  async listPackages(params?: { search?: string; is_active?: string; page?: number }): Promise<PaginatedApiResponse<PackageItem>> {
    const { data } = await apiClient.get<PaginatedApiResponse<PackageItem>>('/packages', { params });
    return data;
  },

  async createPackage(payload: PackagePayload): Promise<ApiResponse<PackageItem>> {
    const { data } = await apiClient.post<ApiResponse<PackageItem>>('/packages', payload);
    return data;
  },

  async updatePackage(id: number, payload: Partial<PackagePayload>): Promise<ApiResponse<PackageItem>> {
    const { data } = await apiClient.put<ApiResponse<PackageItem>>(`/packages/${id}`, payload);
    return data;
  },

  async deletePackage(id: number): Promise<ApiResponse<null>> {
    const { data } = await apiClient.delete<ApiResponse<null>>(`/packages/${id}`);
    return data;
  },

  async listWallets(params?: { search?: string; page?: number }): Promise<PaginatedApiResponse<WalletItem>> {
    const { data } = await apiClient.get<PaginatedApiResponse<WalletItem>>('/wallets', { params });
    return data;
  },

  async getWalletDetail(
    organizationId: number,
    page = 1
  ): Promise<ApiResponse<{ wallet: WalletItem; transactions: WalletTransactionItem[]; meta: PaginationMeta }>> {
    const { data } = await apiClient.get<
      ApiResponse<{ wallet: WalletItem; transactions: WalletTransactionItem[]; meta: PaginationMeta }>
    >(`/wallets/${organizationId}`, { params: { page } });
    return data;
  },

  async adjustWallet(
    organizationId: number,
    payload: { direction: 'credit' | 'debit'; amount: string; description: string }
  ): Promise<ApiResponse<{ wallet: WalletItem; transaction: WalletTransactionItem }>> {
    const { data } = await apiClient.post<ApiResponse<{ wallet: WalletItem; transaction: WalletTransactionItem }>>(
      `/wallets/${organizationId}/adjust`,
      payload
    );
    return data;
  },

  async listPayments(params?: { search?: string; status?: string; page?: number }): Promise<PaginatedApiResponse<PaymentItem>> {
    const { data } = await apiClient.get<PaginatedApiResponse<PaymentItem>>('/payments', { params });
    return data;
  },

  async createCheckout(payload: {
    organization_id: number;
    package_id: number;
  }): Promise<ApiResponse<{ checkout_url: string; session_id: string; payment: PaymentItem }>> {
    const { data } = await apiClient.post<
      ApiResponse<{ checkout_url: string; session_id: string; payment: PaymentItem }>
    >('/payments/checkout', payload);
    return data;
  },

  async getStripeGateway(): Promise<ApiResponse<StripeGatewaySettings>> {
    const { data } = await apiClient.get<ApiResponse<StripeGatewaySettings>>('/payment-gateways/stripe');
    return data;
  },

  async updateStripeGateway(payload: {
    is_active?: boolean;
    mode?: 'test' | 'live';
    publishable_key?: string;
    secret_key?: string;
    webhook_secret?: string;
  }): Promise<ApiResponse<StripeGatewaySettings>> {
    const { data } = await apiClient.put<ApiResponse<StripeGatewaySettings>>('/payment-gateways/stripe', payload);
    return data;
  },
};
