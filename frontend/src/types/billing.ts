export interface PaginationMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface PaginatedApiResponse<T> {
  success: boolean;
  message: string;
  data: T[];
  meta: PaginationMeta;
}

export interface OrganizationSummary {
  id: number;
  name: string;
  slug: string;
  email: string | null;
  status: string;
}

export interface PackageItem {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  price: string;
  credits: string;
  is_active: boolean;
  created_at: string | null;
  updated_at: string | null;
}

export interface PackagePayload {
  name: string;
  description?: string;
  price: string;
  credits: string;
  is_active: boolean;
}

export interface WalletItem {
  id: number;
  organization_id: number;
  organization?: {
    id: number;
    name: string;
    slug: string;
    status: string;
  };
  balance: string;
  currency: string;
  updated_at: string | null;
}

export interface WalletTransactionItem {
  id: number;
  wallet_id: number;
  type: 'credit' | 'debit' | 'adjustment';
  amount: string;
  balance_before: string;
  balance_after: string;
  reference_type: string | null;
  reference_id: number | null;
  description: string | null;
  created_at: string | null;
}

export interface PaymentItem {
  id: number;
  organization_id: number;
  organization?: {
    id: number;
    name: string;
  };
  package?: {
    id: number;
    name: string;
    credits: string;
  } | null;
  stripe_session_id: string;
  stripe_payment_intent_id: string | null;
  amount: string;
  currency: string;
  status: 'pending' | 'succeeded' | 'failed' | 'expired';
  paid_at: string | null;
  created_at: string | null;
}

export interface StripeGatewaySettings {
  id: number;
  provider: string;
  is_active: boolean;
  mode: 'test' | 'live';
  publishable_key: string | null;
  has_secret_key: boolean;
  has_webhook_secret: boolean;
  updated_at: string | null;
}
