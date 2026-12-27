import axios, { AxiosError } from 'axios';
import type { AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import type { ApiError } from '@/types';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

class ApiClient {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE,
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
          // Do not intercept login failures: let the login page show its own
          // error alert instead of redirecting and wiping the error state.
          const url = error.config?.url || '';
          const isLoginEndpoint =
            url.includes('/auth/customer/login') || url.includes('/auth/staff/login');
          if (isLoginEndpoint) {
            return Promise.reject(error);
          }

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

  async getBlob(url: string) {
    const response = await this.client.get<Blob>(url, { responseType: 'blob' });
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
  loginStaff: (email: string, password: string) =>
    api.post<{ accessToken: string; refreshToken: string; user: any }>('/auth/staff/login', { email, password }),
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
  update: (id: number, data: { firstName: string; lastName: string; email: string; panNumber: string; aadhaarNumber?: string; phoneNumber?: string }) =>
    api.put<import('@/types').Customer>(`/customers/${id}`, data),
  updateKyc: (id: number, status: string, remarks?: string) =>
    api.post(`/customers/${id}/kyc/${status}`, { remarks }),
  delete: (id: number) => api.delete(`/customers/${id}`),
};

// Account API
export const accountApi = {
  getAll: () => api.get<import('@/types').Account[]>('/accounts'),
  getById: (id: number) => api.get<import('@/types').Account>(`/accounts/${id}`),
  verifyByNumber: (accountNumber: string) =>
    api.get<import('@/types').AccountVerificationResponse>(`/accounts/verify/${encodeURIComponent(accountNumber)}`),
  getMyAccounts: () => api.get<import('@/types').Account[]>('/accounts/me'),
  getByCustomer: (customerId: number) => api.get<import('@/types').Account[]>(`/accounts/customer/${customerId}`),
  create: (data: { customerId: number; currencyCode: string; accountType: string; minimumBalance?: number; dailyDebitLimit?: number; overdraftLimit?: number }) =>
    api.post<import('@/types').Account>('/accounts', data),
  freeze: (id: number) => api.post(`/accounts/${id}/freeze`),
  unfreeze: (id: number) => api.post(`/accounts/${id}/unfreeze`),
  credit: (id: number, data: { amount: number; currencyCode: string; description?: string; narration?: string }) =>
    api.post<{ accountId: number; accountNumber: string; amount: number; currencyCode: string; newBalance: number; journalReference: string; message: string }>(`/accounts/${id}/credit`, data),
};

// Transfer API
export const transferApi = {
  transfer: async (data: import('@/types').TransferRequest, idempotencyKey: string) => {
    const result = await api.postWithIdempotency<{
      success: boolean;
      reference?: string;
      journal?: import('@/types').JournalHeader;
    }>('/transfers', data, idempotencyKey);

    return {
      success: result?.success ?? true,
      referenceNumber: result?.reference,
      journal: result?.journal,
    } as import('@/types').TransferResponse;
  },
  history: () => api.get<import('@/types').TransferHistoryEntry[]>('/transfers'),
  reverse: (journalId: number, reason: string) =>
    api.post<{ success: boolean; reference: string; message: string }>(`/transfers/${journalId}/reverse`, { reason }),
};

// Hold API
export const holdApi = {
  getAll: () => api.get<import('@/types').Hold[]>('/holds'),
  place: (data: { accountId: number; amount: number; currencyCode: string; purpose: string; authReference?: string }) =>
    api.post<import('@/types').HoldResponse>('/holds/place', data),
  capture: (holdId: number, journalRef?: string, decidedBy = 'web') =>
    api.post<{ success: boolean; holdId?: number }>(`/holds/${holdId}/capture`, { journalRef, decidedBy }),
  release: (holdId: number, decidedBy = 'web') =>
    api.post<{ success: boolean; holdId?: number }>(`/holds/${holdId}/release`, { decidedBy }),
};

// Fraud API
export const fraudApi = {
  getAlerts: () => api.get<import('@/types').FraudAlert[]>('/fraud/alerts'),
  resolve: (id: number) => api.post<{ success: boolean; id: number; status: string }>(`/fraud/alerts/${id}/resolve`, {}),
  dismiss: (id: number) => api.post<{ success: boolean; id: number; status: string }>(`/fraud/alerts/${id}/dismiss`, {}),
};

// EOD API
export const eodApi = {
  trialBalance: (forDate?: string) =>
    api.post<import('@/types').TrialBalanceResult>(`/admin/eod/trial-balance?forDate=${encodeURIComponent(forDate || new Date().toISOString().split('T')[0])}`, {}),
  postFees: () => api.post('/admin/fees/post-monthly'),
  accrueDaily: (forDate: string) =>
    api.post(`/admin/interest/accrue-daily?forDate=${encodeURIComponent(forDate)}`, {}),
  postInterest: () => api.post('/admin/interest/post'),
  postFeesMonthly: () => api.post('/admin/fees/post-monthly'),
};

// Maker-Checker API
export const makerCheckerApi = {
  getRequests: () => api.get<import('@/types').MakerCheckerRequest[]>('/makerchecker/requests'),
  create: (data: { requestType: string; payloadJson: string; makerId: number }) =>
    api.post<{ id: number }>('/makerchecker/requests', data),
  approve: (id: number, checkerId: number, remarks?: string) =>
    api.post(`/makerchecker/${id}/approve`, { checkerId, remarks }),
  reject: (id: number, checkerId: number, remarks?: string) =>
    api.post(`/makerchecker/${id}/reject`, { checkerId, remarks }),
};

// Audit API
export const auditApi = {
  getLogs: () => api.get<import('@/types').AuditLog[]>('/audit/logs'),
  verifyChain: () => api.post<{ valid: boolean; message: string }>('/audit/verify', {}),
};

// Staff API
export const staffApi = {
  getAll: () => api.get<any[]>('/admin/staff'),
  getById: (id: number) => api.get<any>(`/admin/staff/${id}`),
  create: (data: { username: string; email: string; password: string; firstName: string; lastName: string; role?: string; customPermissions?: string }) =>
    api.post('/admin/staff', data),
  update: (id: number, data: { firstName?: string; lastName?: string; email?: string; role?: string; customPermissions?: string; isActive?: boolean; password?: string }) =>
    api.put(`/admin/staff/${id}`, data),
  delete: (id: number) => api.delete(`/admin/staff/${id}`),
  getRoles: () => api.get<any[]>('/admin/staff/roles'),
  getPermissions: () => api.get<any[]>('/admin/staff/permissions'),
};

// Admin API
export const adminApi = {
  getInterestRate: () => api.get<{ rate: number }>('/admin/interest-rate'),
  saveInterestRate: (rate: number, updatedBy?: string) =>
    api.put<{ rate: number }>('/admin/interest-rate', { Rate: rate, UpdatedBy: updatedBy }),
  getFeeRules: () => api.get<any[]>('/admin/fees'),
  saveFeeRule: (ruleCode: string, data: { amount: number; currencyCode: string; name?: string; description?: string; frequency?: string; isActive?: boolean }) =>
    api.put<any>(`/admin/fees/${ruleCode}`, data),
  getChartOfAccounts: () => api.get<any[]>('/admin/chart-of-accounts'),
};

// EOD API
export const eodApiExtended = {
  getJobs: () => api.get<any[]>('/admin/eod/jobs'),
  getExceptions: () => api.get<any[]>('/admin/eod/reconciliation/exceptions'),
  reconcile: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post<any>('/admin/eod/reconciliation', formData);
  },
  resolveException: (id: number, resolvedBy?: string) =>
    api.post<{ success: boolean }>(`/admin/eod/reconciliation/exceptions/${id}/resolve`, { ResolvedBy: resolvedBy }),
};

// Standing Instructions API
export const standingInstructionApi = {
  getAll: () => api.get<any[]>('/standing-instructions'),
  create: (data: { sourceAccountId: number; destinationAccountId: number; amount: number; currencyCode: string; frequency: string; startDate: string; endDate?: string; maxRetries?: number; purpose?: string }) =>
    api.post<any>('/standing-instructions', data),
  cancel: (id: number) => api.post<{ success: boolean }>(`/standing-instructions/${id}/cancel`),
  processDue: () => api.post<{ message: string }>('/admin/standing-instructions/process', {}),
};

// Statements API
export const statementApi = {
  get: (accountId: number, year: number, month: number) =>
    api.get<any>(`/statements/${accountId}?year=${year}&month=${month}`),
  downloadCsv: (accountId: number, year: number, month: number) =>
    api.getBlob(`/statements/${accountId}/csv?year=${year}&month=${month}`),
  downloadPdf: (accountId: number, year: number, month: number) =>
    api.getBlob(`/statements/${accountId}/pdf?year=${year}&month=${month}`),
};

// Split Payments API
export interface SplitPaymentRecord {
  id: number;
  referenceNumber: string;
  buyerAccountId: number;
  buyerAccountNumber: string;
  totalAmount: number;
  currencyCode: string;
  platformCommissionAmount: number;
  status: string;
  createdAt: string;
  legs: Array<{ vendorAccountId: number; accountNumber: string; amount: number }>;
}

export const splitPaymentApi = {
  getPayments: () => api.get<SplitPaymentRecord[]>('/split-payments'),
  getCommissionAccounts: () => api.get<Array<{ id: number; accountNumber: string; accountType: string; currency: string; status: string }>>('/split-payments/commission-accounts'),
  execute: (data: { idempotencyKey: string; buyerAccountId: number; currencyCode: string; platformCommission: number; platformCommissionAccountId?: number; legs: { vendorAccountId: number; amount: number }[]; createdBy?: string }) =>
    api.post<{ success: boolean; referenceNumber?: string }>('/split-payments', data),
};

export const splitPaymentApiExtended = splitPaymentApi;