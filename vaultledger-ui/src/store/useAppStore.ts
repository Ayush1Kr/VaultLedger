import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Customer, Account, FraudAlert, MakerCheckerRequest, AuditLog } from '@/types';

interface Notification {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  message: string;
}

interface AppState {
  // Auth
  isAuthenticated: boolean;
  user: { id: number; name: string; role: string } | null;
  setAuth: (auth: { isAuthenticated: boolean; user: { id: number; name: string; role: string } | null }) => void;
  logout: () => void;

  // Customers
  customers: Customer[];
  setCustomers: (customers: Customer[]) => void;
  addCustomer: (customer: Customer) => void;
  updateCustomer: (id: number, data: Partial<Customer>) => void;

  // Accounts
  accounts: Account[];
  setAccounts: (accounts: Account[]) => void;
  addAccount: (account: Account) => void;
  updateAccount: (id: number, data: Partial<Account>) => void;

  // Fraud Alerts
  fraudAlerts: FraudAlert[];
  setFraudAlerts: (alerts: FraudAlert[]) => void;
  addFraudAlert: (alert: FraudAlert) => void;

  // Maker-Checker
  makerCheckerRequests: MakerCheckerRequest[];
  setMakerCheckerRequests: (requests: MakerCheckerRequest[]) => void;
  updateMakerCheckerRequest: (id: number, data: Partial<MakerCheckerRequest>) => void;

  // Audit Logs
  auditLogs: AuditLog[];
  setAuditLogs: (logs: AuditLog[]) => void;

  // UI State
  sidebarOpen: boolean;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;

  // Notifications
  notifications: Notification[];
  addNotification: (notification: Omit<Notification, 'id'>) => void;
  removeNotification: (id: string) => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      // Auth
      isAuthenticated: false,
      user: null,
      setAuth: (auth) => set({ isAuthenticated: auth.isAuthenticated, user: auth.user }),
      logout: () => set({ isAuthenticated: false, user: null }),

      // Customers
      customers: [],
      setCustomers: (customers) => set({ customers }),
      addCustomer: (customer) => set((state) => ({ customers: [customer, ...state.customers] })),
      updateCustomer: (id, data) => set((state) => ({
        customers: state.customers.map((c) => (c.id === id ? { ...c, ...data } : c)),
      })),

      // Accounts
      accounts: [],
      setAccounts: (accounts) => set({ accounts }),
      addAccount: (account) => set((state) => ({ accounts: [account, ...state.accounts] })),
      updateAccount: (id, data) => set((state) => ({
        accounts: state.accounts.map((a) => (a.id === id ? { ...a, ...data } : a)),
      })),

      // Fraud Alerts
      fraudAlerts: [],
      setFraudAlerts: (alerts) => set({ fraudAlerts: alerts }),
      addFraudAlert: (alert) => set((state) => ({ fraudAlerts: [alert, ...state.fraudAlerts] })),

      // Maker-Checker
      makerCheckerRequests: [],
      setMakerCheckerRequests: (requests) => set({ makerCheckerRequests: requests }),
      updateMakerCheckerRequest: (id, data) => set((state) => ({
        makerCheckerRequests: state.makerCheckerRequests.map((r) => (r.id === id ? { ...r, ...data } : r)),
      })),

      // Audit Logs
      auditLogs: [],
      setAuditLogs: (logs) => set({ auditLogs: logs }),

      // UI State
      sidebarOpen: true,
      toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
      setSidebarOpen: (open) => set({ sidebarOpen: open }),

      // Notifications
      notifications: [],
      addNotification: (notification) => set((state) => ({
        notifications: [...state.notifications, { ...notification, id: crypto.randomUUID() }],
      })),
      removeNotification: (id) => set((state) => ({
        notifications: state.notifications.filter((n) => n.id !== id),
      })),
    }),
    {
      name: 'vaultledger-storage',
      partialize: (state) => ({
        isAuthenticated: state.isAuthenticated,
        user: state.user,
        sidebarOpen: state.sidebarOpen,
      }),
    }
  )
);