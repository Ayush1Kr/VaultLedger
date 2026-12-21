import { useCallback, useEffect, useState } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { api, customerApi, accountApi, transferApi, holdApi, fraudApi, eodApi, makerCheckerApi, auditApi } from '@/services/api';
import type { Customer, Account, TransferRequest, TransferResponse, HoldResponse, FraudAlert, TrialBalanceResult, MakerCheckerRequest } from '@/types';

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
      }
      return ok;
    } catch {
      return false;
    }
  }, [updateCustomer]);

  return { customers, loading, error, fetchCustomers, fetchCustomerById, fetchMe, onboard, updateKyc };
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

  return { accounts, loading, error, fetchAccounts, fetchMyAccounts, fetchByCustomer, createAccount, freeze, unfreeze };
}

export function useTransfers() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const executeTransfer = useCallback(async (data: TransferRequest): Promise<TransferResponse | null> => {
    setLoading(true);
    setError(null);
    try {
      const result = await transferApi.transfer(data, data.idempotencyKey);
      return result || null;
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Transfer failed';
      setError(errorMsg);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  return { executeTransfer, loading, error };
}

export function useHolds() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const placeHold = useCallback(async (data: { accountId: number; amount: number; currencyCode: string; purpose: string; authReference?: string }): Promise<HoldResponse | null> => {
    setLoading(true);
    setError(null);
    try {
      const result = await holdApi.place(data);
      return result || null;
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Hold placement failed';
      setError(errorMsg);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const capture = useCallback(async (holdId: number, journalRef?: string, decidedBy = 'web') => {
    try {
      return await holdApi.capture(holdId, journalRef, decidedBy);
    } catch {
      return false;
    }
  }, []);

  const release = useCallback(async (holdId: number, decidedBy = 'web') => {
    try {
      return await holdApi.release(holdId, decidedBy);
    } catch {
      return false;
    }
  }, []);

  return { placeHold, capture, release, loading, error };
}

export function useFraudAlerts() {
  const { fraudAlerts, setFraudAlerts, addFraudAlert } = useAppStore();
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

  return { alerts: fraudAlerts, loading, fetchAlerts };
}

export function useEod() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runTrialBalance = useCallback(async (forDate?: string): Promise<import('@/types').TrialBalanceResult | null> => {
    setLoading(true);
    setError(null);
    try {
      const result = await eodApi.trialBalance(forDate);
      return result || null;
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Trial balance failed';
      setError(errorMsg);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const postFees = useCallback(async () => {
    setLoading(true);
    try {
      return await eodApi.postFeesMonthly();
    } catch {
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  const accrueDaily = useCallback(async (forDate: string) => {
    setLoading(true);
    try {
      return await eodApi.accrueDaily(forDate);
    } catch {
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  const postInterest = useCallback(async () => {
    setLoading(true);
    try {
      return await eodApi.postInterest();
    } catch {
      return false;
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