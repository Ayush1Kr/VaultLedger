import { useCallback, useEffect, useState } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { api, customerApi, accountApi, transferApi, holdApi, fraudApi, eodApi, makerCheckerApi, auditApi } from '@/services/api';
import type { Customer, Account, TransferRequest, TransferResponse, Hold, HoldResponse, FraudAlert, TrialBalanceResult, MakerCheckerRequest } from '@/types';

export function useCustomers() {
  const { customers, setCustomers, addCustomer, updateCustomer } = useAppStore();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await customerApi.getAll();
      setCustomers(data || []);
    } catch (err) {
      setError('Failed to fetch customers');
    } finally {
      setLoading(false);
    }
  }, [setCustomers]);

  const fetchCustomerById = useCallback(async (id: number) => {
    setLoading(true);
    setError(null);
    try {
      const data = await customerApi.getById(id);
      return data;
    } catch (err) {
      setError('Failed to fetch customer');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchMe = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await customerApi.getMe();
      setCustomers(data ? [data] : []);
      return data;
    } catch (err) {
      setError('Failed to fetch your profile');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const onboard = useCallback(async (data: Omit<Customer, 'id' | 'customerCode' | 'kycStatus' | 'isActive' | 'createdAt' | 'updatedAt'>) => {
    setLoading(true);
    setError(null);
    try {
      const result = await customerApi.onboard(data);
      if (result) {
        addCustomer(result);
        return { success: true, customer: result };
      }
      return { success: false, error: 'Onboarding failed' };
    } catch (err: any) {
      console.error('Onboard error:', err);
      console.error('Error response:', err.response);
      console.error('Error response data:', err.response?.data);
      console.error('Error status:', err.response?.status);
      const errorMsg = err.response?.data?.error || err.response?.data?.message || err.message || 'Onboarding failed';
      setError(errorMsg);
      return { success: false, error: errorMsg };
    } finally {
      setLoading(false);
    }
  }, [addCustomer]);

  const updateKyc = useCallback(async (id: number, status: string, remarks?: string) => {
    try {
      const ok = await customerApi.updateKyc(id, status, remarks);
      if (ok) {
        updateCustomer(id, { kycStatus: status as Customer['kycStatus'] });
        return { success: true };
      }
      return { success: false, error: 'KYC update failed' };
    } catch (err: any) {
      const errorMsg = err.response?.data?.error || err.response?.data?.message || err.message || 'KYC update failed';
      return { success: false, error: errorMsg };
    }
  }, [updateCustomer]);

  const update = useCallback(async (id: number, data: { firstName: string; lastName: string; email: string; panNumber: string; aadhaarNumber?: string; phoneNumber?: string }) => {
    setLoading(true);
    setError(null);
    try {
      const result = await customerApi.update(id, data);
      updateCustomer(id, result as Partial<Customer>);
      return { success: true, customer: result };
    } catch (err: any) {
      const errorMsg = err.response?.data?.error || err.response?.data?.message || err.message || 'Update failed';
      setError(errorMsg);
      return { success: false, error: errorMsg };
    } finally {
      setLoading(false);
    }
  }, [updateCustomer]);

  return { customers, loading, error, fetchCustomers, fetchCustomerById, fetchMe, onboard, update, updateKyc };
}

export function useAccounts() {
  const { accounts, setAccounts, updateAccount, addAccount } = useAppStore();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchAccounts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await accountApi.getAll();
      setAccounts(data || []);
    } catch (err) {
      setError('Failed to fetch accounts');
    } finally {
      setLoading(false);
    }
  }, [setAccounts]);

  const fetchMyAccounts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await accountApi.getMyAccounts();
      setAccounts(data || []);
      return data || [];
    } catch (err) {
      setError('Failed to fetch your accounts');
      return [];
    } finally {
      setLoading(false);
    }
  }, [setAccounts]);

  const fetchByCustomer = useCallback(async (customerId: number) => {
    try {
      const data = await accountApi.getByCustomer(customerId);
      return data || [];
    } catch {
      return [];
    }
  }, []);

  const createAccount = useCallback(async (data: { customerId: number; currencyCode: string; accountType: string; minimumBalance?: number; dailyDebitLimit?: number; overdraftLimit?: number }) => {
    setLoading(true);
    setError(null);
    try {
      const result = await accountApi.create(data);
      if (result) {
        addAccount(result);
        return { success: true, account: result };
      }
      return { success: false, error: 'Account creation failed' };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Account creation failed';
      setError(errorMsg);
      return { success: false, error: errorMsg };
    } finally {
      setLoading(false);
    }
  }, [addAccount]);

  const freeze = useCallback(async (id: number) => {
    const ok = await accountApi.freeze(id);
    if (ok) updateAccount(id, { status: 'Frozen' });
    return ok;
  }, [updateAccount]);

  const unfreeze = useCallback(async (id: number) => {
    const ok = await accountApi.unfreeze(id);
    if (ok) updateAccount(id, { status: 'Active' });
    return ok;
  }, [updateAccount]);

  const credit = useCallback(async (id: number, data: { amount: number; currencyCode: string; description?: string; narration?: string }) => {
    setLoading(true);
    setError(null);
    try {
      const result = await accountApi.credit(id, data);
      if (result) {
        // Update the account balance in the store
        updateAccount(id, { 
          ledgerBalance: result.newBalance,
          availableBalance: result.newBalance 
        });
        return { success: true, result };
      }
      return { success: false, error: 'Credit failed' };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Credit failed';
      setError(errorMsg);
      return { success: false, error: errorMsg };
    } finally {
      setLoading(false);
    }
  }, [updateAccount]);

  return { accounts, loading, error, fetchAccounts, fetchMyAccounts, fetchByCustomer, createAccount, freeze, unfreeze, credit };
}

export function useTransfers() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<import('@/types').TransferHistoryEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const executeTransfer = useCallback(async (data: TransferRequest): Promise<TransferResponse | null> => {
    setLoading(true);
    setError(null);
    try {
      const result = await transferApi.transfer(data, data.idempotencyKey);
      return result || null;
    } catch (err: any) {
      const apiMessage = err?.response?.data?.error || err?.response?.data?.message;
      const errorMsg = apiMessage
        || (err?.code === 'ERR_NETWORK'
          ? 'Could not reach the API server. Please check that the backend is running.'
          : err instanceof Error ? err.message : 'Transfer failed');
      setError(errorMsg);
      return { success: false, errorMessage: errorMsg };
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const data = await transferApi.history();
      setHistory(data || []);
      return data || [];
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load transfer history');
      return [];
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  const reverseTransfer = useCallback(async (journalId: number, reason: string) => {
    try {
      const result = await transferApi.reverse(journalId, reason);
      return { success: true, reference: result.reference };
    } catch (err: any) {
      const message = err?.response?.data?.error || err?.response?.data?.message || err.message || 'Reversal failed';
      return { success: false, error: message };
    }
  }, []);

  return { executeTransfer, fetchHistory, reverseTransfer, history, historyLoading, loading, error };
}

export function useHolds() {
  const [holds, setHolds] = useState<Hold[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const extractError = (err: any, fallback: string) =>
    err?.response?.data?.error || err?.response?.data?.message || err?.message || fallback;

  const fetchHolds = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await holdApi.getAll();
      setHolds(data || []);
    } catch (err) {
      setError(extractError(err, 'Failed to fetch holds'));
    } finally {
      setLoading(false);
    }
  }, []);

  const placeHold = useCallback(async (data: { accountId: number; amount: number; currencyCode: string; purpose: string; authReference?: string }): Promise<HoldResponse | null> => {
    setLoading(true);
    setError(null);
    try {
      const result = await holdApi.place(data);
      if (!result?.success) {
        setError(result?.errorMessage || 'Hold placement failed');
      }
      return result || null;
    } catch (err) {
      setError(extractError(err, 'Hold placement failed'));
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const capture = useCallback(async (holdId: number, journalRef?: string, decidedBy = 'web') => {
    setLoading(true);
    setError(null);
    try {
      await holdApi.capture(holdId, journalRef, decidedBy);
      return true;
    } catch (err) {
      setError(extractError(err, 'Failed to capture hold'));
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  const release = useCallback(async (holdId: number, decidedBy = 'web') => {
    setLoading(true);
    setError(null);
    try {
      await holdApi.release(holdId, decidedBy);
      return true;
    } catch (err) {
      setError(extractError(err, 'Failed to release hold'));
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  const clearError = useCallback(() => setError(null), []);

  return { holds, placeHold, capture, release, fetchHolds, clearError, loading, error };
}

export function useFraudAlerts() {
  const { fraudAlerts, setFraudAlerts } = useAppStore();
  const [loading, setLoading] = useState(false);

  const fetchAlerts = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fraudApi.getAlerts();
      setFraudAlerts(data || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [setFraudAlerts]);

  const updateAlert = useCallback(async (id: number, action: 'resolve' | 'dismiss') => {
    try {
      const result = action === 'resolve' ? await fraudApi.resolve(id) : await fraudApi.dismiss(id);
      setFraudAlerts(useAppStore.getState().fraudAlerts.map(a =>
        a.id === id ? { ...a, status: result.status, resolvedAt: new Date().toISOString() } : a
      ));
      return { success: true, status: result.status };
    } catch (err: any) {
      return { success: false, error: err?.response?.data?.error || err.message || 'Failed to update alert' };
    }
  }, [setFraudAlerts]);

  return { alerts: fraudAlerts, loading, fetchAlerts, updateAlert };
}

export function useEod() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const extractEodError = (err: any, fallback: string) =>
    err?.response?.data?.error || err?.response?.data?.message || err?.message || fallback;

  const runTrialBalance = useCallback(async (forDate?: string): Promise<{ success: boolean; data?: import('@/types').TrialBalanceResult; error?: string }> => {
    setLoading(true);
    setError(null);
    try {
      const result = await eodApi.trialBalance(forDate);
      if (!result) return { success: false, error: 'Trial balance returned no result' };
      return { success: true, data: result };
    } catch (err) {
      const errorMsg = extractEodError(err, 'Trial balance failed');
      setError(errorMsg);
      return { success: false, error: errorMsg };
    } finally {
      setLoading(false);
    }
  }, []);

  const postFees = useCallback(async (): Promise<{ success: boolean; error?: string }> => {
    setLoading(true);
    setError(null);
    try {
      await eodApi.postFeesMonthly();
      return { success: true };
    } catch (err) {
      const errorMsg = extractEodError(err, 'Fee posting failed');
      setError(errorMsg);
      return { success: false, error: errorMsg };
    } finally {
      setLoading(false);
    }
  }, []);

  const accrueDaily = useCallback(async (forDate: string): Promise<{ success: boolean; error?: string }> => {
    setLoading(true);
    setError(null);
    try {
      await eodApi.accrueDaily(forDate);
      return { success: true };
    } catch (err) {
      const errorMsg = extractEodError(err, 'Interest accrual failed');
      setError(errorMsg);
      return { success: false, error: errorMsg };
    } finally {
      setLoading(false);
    }
  }, []);

  const postInterest = useCallback(async (): Promise<{ success: boolean; error?: string }> => {
    setLoading(true);
    setError(null);
    try {
      await eodApi.postInterest();
      return { success: true };
    } catch (err) {
      const errorMsg = extractEodError(err, 'Interest posting failed');
      setError(errorMsg);
      return { success: false, error: errorMsg };
    } finally {
      setLoading(false);
    }
  }, []);

  return { runTrialBalance, postFees, accrueDaily, postInterest, loading, error };
}

export function useMakerChecker() {
  const { makerCheckerRequests, setMakerCheckerRequests, updateMakerCheckerRequest } = useAppStore();
  const [loading, setLoading] = useState(false);

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    try {
      const data = await makerCheckerApi.getRequests();
      setMakerCheckerRequests(data || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [setMakerCheckerRequests]);

  const approve = useCallback(async (id: number, checkerId: number, remarks?: string) => {
    const ok = await makerCheckerApi.approve(id, checkerId, remarks);
    if (ok) {
      updateMakerCheckerRequest(id, { status: 'Approved', checkerId, checkerRemarks: remarks, decidedAt: new Date().toISOString() });
    }
    return ok;
  }, [updateMakerCheckerRequest]);

  const reject = useCallback(async (id: number, checkerId: number, remarks?: string) => {
    const ok = await makerCheckerApi.reject(id, checkerId, remarks);
    if (ok) {
      updateMakerCheckerRequest(id, { status: 'Rejected', checkerId, checkerRemarks: remarks, decidedAt: new Date().toISOString() });
    }
    return ok;
  }, [updateMakerCheckerRequest]);

  return { requests: useAppStore.getState().makerCheckerRequests, loading, fetchRequests, approve, reject };
}

export function useAuditLogs() {
  const { auditLogs, setAuditLogs } = useAppStore();
  const [loading, setLoading] = useState(false);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const data = await auditApi.getLogs();
      setAuditLogs(data || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [setAuditLogs]);

  const verifyChain = useCallback(async () => {
    try {
      return await auditApi.verifyChain();
    } catch {
      return false;
    }
  }, []);

  return { logs: useAppStore.getState().auditLogs, loading, fetchLogs, verifyChain };
}

export function useNotifications() {
  const { notifications, addNotification, removeNotification } = useAppStore();

  const notify = useCallback((type: 'success' | 'error' | 'warning' | 'info', message: string) => {
    addNotification({ type, message });
    // Auto-remove after 5 seconds
    setTimeout(() => {
      const notifications = useAppStore.getState().notifications;
      const latest = notifications[notifications.length - 1];
      if (latest?.message === message) {
        removeNotification(latest.id);
      }
    }, 5000);
  }, [addNotification, removeNotification]);

  return { notifications, notify, dismiss: removeNotification };
}