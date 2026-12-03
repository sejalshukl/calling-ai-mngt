export interface AdminRole {
  id: number;
  name: 'super_admin' | 'finance' | 'support' | string;
  label: string;
}

export interface AdminUser {
  id: number;
  name: string;
  email: string;
  is_active: boolean;
  role: AdminRole | null;
  permissions: string[];
  last_login_at: string | null;
  created_at: string | null;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  errors?: Record<string, string[]>;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface LoginResponseData {
  token: string;
  admin: AdminUser;
}
