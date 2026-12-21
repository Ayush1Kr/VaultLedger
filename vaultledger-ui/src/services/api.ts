import axios, { AxiosError } from 'axios';
import type { AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import type { ApiError } from '@/types';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

class ApiClient {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE,
      headers: {
        'Content-Type': 'application/json',
      },
      timeout: 30000,
    });

    this.client.interceptors.request.use(
      (config: InternalAxiosRequestConfig) => {
        const token = localStorage.getItem('accessToken');
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    this.client.interceptors.response.use(
      (response) => response,
      async (error: AxiosError<ApiError>) => {
        if (error.response?.status === 401) {
          // Try to refresh token
          const refreshToken = localStorage.getItem('refreshToken');
          if (refreshToken) {
            try {
              const response = await axios.post(`${API_BASE}/auth/refresh`, { refreshToken });
              if (response.data?.accessToken) {
                localStorage.setItem('accessToken', response.data.accessToken);
                localStorage.setItem('refreshToken', response.data.refreshToken);
                localStorage.setItem('user', JSON.stringify(response.data.user));

                // Retry original request
                const originalConfig = error.config;
                if (originalConfig) {
                  originalConfig.headers.Authorization = `Bearer ${response.data.accessToken}`;
                  return this.client(originalConfig);
                }
              }
            } catch (err) {
              // Refresh failed, clear auth
              localStorage.removeItem('accessToken');
              localStorage.removeItem('refreshToken');
              localStorage.removeItem('user');
              window.location.href = '/login';
            }
          } else {
            // No refresh token, clear auth
            localStorage.removeItem('accessToken');
            localStorage.removeItem('refreshToken');
            localStorage.removeItem('user');
            window.location.href = '/login';
          }
        }
        return Promise.reject(error);
      }
    );
  }

  setAuthHeader(token: string | null) {
    if (token) {
      this.client.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    } else {
      delete this.client.defaults.headers.common['Authorization'];
    }
  }

  async get<T>(url: string, params?: Record<string, unknown>) {
    const response = await this.client.get<T>(url, { params });
    return response.data;
  }

  async post<T>(url: string, data?: unknown, headers?: Record<string, string>) {
    const response = await this.client.post<T>(url, data, { headers });
    return response.data;
  }

  async put<T>(url: string, data?: unknown) {
    const response = await this.client.put<T>(url, data);
    return response.data;
  }

  async delete<T>(url: string) {
    const response = await this.client.delete<T>(url);
    return response.data;
  }

  async postWithIdempotency<T>(url: string, data: unknown, idempotencyKey: string) {
    return this.post<T>(url, data, { 'Idempotency-Key': idempotencyKey });
  }
}

export const api = new ApiClient();

// Auth API
export const authApi = {
  loginCustomer: (email: string, password: string) =>
    api.post<{ accessToken: string; refreshToken: string; user: any }>('/auth/customer/login', { email, password }),
  loginStaff: (username: string, password: string) =>
    api.post<{ accessToken: string; refreshToken: string; user: any }>('/auth/staff/login', { username, password }),
  registerCustomer: (data: { firstName: string; lastName: string; email: string; password: string; panNumber: string; aadhaarNumber?: string; phoneNumber?: string }) =>
    api.post('/auth/customer/register', data),
  refreshToken: (refreshToken: string) =>
    api.post<{ accessToken: string; refreshToken: string; user: any }>('/auth/refresh', { refreshToken }),
  logout: (refreshToken: string) =>
    api.post('/auth/logout', { refreshToken }),
  verifyEmail: (token: string) =>
    api.get(`/auth/verify-email?token=${token}`),
  requestPasswordReset: (email: string) =>
    api.post('/auth/password/reset-request', { email }),
  resetPassword: (token: string, newPassword: string) =>
    api.post('/auth/password/reset', { token, newPassword }),
  changePassword: (currentPassword: string, newPassword: string) =>
    api.post('/auth/password/change', { currentPassword, newPassword }),
  getCurrentUser: () =>
    api.get<any>('/auth/me'),
};

// Customer API
export const customerApi = {
  getAll: () => api.get<import('@/types').Customer[]>('/customers'),
  getById: (id: number) => api.get<import('@/types').Customer>(`/customers/${id}`),
  getMe: () => api.get<import('@/types').Customer>('/customers/me'),
  onboard: (data: { firstName: string; lastName: string; email: string; panNumber: string; aadhaarNumber?: string; phoneNumber?: string }) =>
    api.post<import('@/types').Customer>('/customers/onboard', data),
  updateKyc: (id: number, status: string, remarks?: string) =>
    api.post(`/customers/${id}/kyc/${status}`, { remarks }),
  delete: (id: number) => api.delete(`/customers/${id}`),
};

// Account API
export const accountApi = {
  getAll: () => api.get<import('@/types').Account[]>('/accounts'),
  getById: (id: number) => api.get<import('@/types').Account>(`/accounts/${id}`),
  getMyAccounts: () => api.get<import('@/types').Account[]>('/accounts/me'),
  getByCustomer: (customerId: number) => api.get<import('@/types').Account[]>(`/accounts/customer/${customerId}`),
  create: (data: { customerId: number; currencyCode: string; accountType: string; minimumBalance?: number; dailyDebitLimit?: number; overdraftLimit?: number }) =>
    api.post<import('@/types').Account>('/accounts', data),
  freeze: (id: number) => api.post(`/accounts/${id}/freeze`),
  unfreeze: (id: number) => api.post(`/accounts/${id}/unfreeze`),
};

// Transfer API
export const transferApi = {
  transfer: (data: import('@/types').TransferRequest, idempotencyKey: string) =>
    api.postWithIdempotency<import('@/types').TransferResponse>('/transfers', data, idempotencyKey),
};

// Hold API
export const holdApi = {
  place: (data: { accountId: number; amount: number; currencyCode: string; purpose: string; authReference?: string }) =>
    api.post<import('@/types').HoldResponse>('/holds/place', data),
  capture: (holdId: number, journalRef?: string, decidedBy = 'web') =>
    api.post(`/holds/${holdId}/capture`, { journalRef, decidedBy }),
  release: (holdId: number, decidedBy = 'web') =>
    api.post(`/holds/${holdId}/release`, { decidedBy }),
};

// Fraud API
export const fraudApi = {
  getAlerts: () => api.get<import('@/types').FraudAlert[]>('/fraud/alerts'),
};

// EOD API
export const eodApi = {
  trialBalance: (forDate?: string) =>
    api.post<import('@/types').TrialBalanceResult>('/admin/eod/trial-balance', { forDate: forDate || new Date().toISOString().split('T')[0] }),
  postFees: () => api.post('/admin/fees/post-monthly'),
  accrueDaily: (forDate: string) => api.post('/admin/interest/accrue-daily', { forDate }),
  postInterest: () => api.post('/admin/interest/post'),
  postFeesMonthly: () => api.post('/admin/fees/post-monthly'),
};

// Maker-Checker API
export const makerCheckerApi = {
  getRequests: () => api.get<import('@/types').MakerCheckerRequest[]>('/makerchecker/requests'),
  approve: (id: number, checkerId: number, remarks?: string) =>
    api.post(`/makerchecker/${id}/approve`, { checkerId, remarks }),
  reject: (id: number, checkerId: number, remarks?: string) =>
    api.post(`/makerchecker/${id}/reject`, { checkerId, remarks }),
};

// Audit API
export const auditApi = {
  getLogs: () => api.get<import('@/types').AuditLog[]>('/audit/logs'),
  verifyChain: () => api.post('/audit/verify-chain', {}),
};