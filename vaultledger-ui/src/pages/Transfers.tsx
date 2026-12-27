import { useState, useEffect, useMemo } from 'react';
import { useTransfers, useAccounts } from '@/hooks/useApi';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Alert } from '@/components/ui/Alert';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { useForm, type FieldErrors } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeftRight, RefreshCw, Copy, CheckCircle, XCircle, Loader2, Star, Trash2, RotateCcw, History } from 'lucide-react';
import { formatCurrency, formatDate } from '@/lib/utils';
import { accountApi } from '@/services/api';
import type { Account, AccountVerificationResponse, SavedPayee, TransferHistoryEntry } from '@/types';

const transferSchema = z.object({
  debitAccountId: z.number().min(1, 'Debit account is required'),
  creditAccountId: z.number().min(1, 'Please enter and verify a receiver account number'),
  amount: z.number().min(0.01, 'Amount must be greater than 0'),
  currencyCode: z.string().min(1, 'Currency is required'),
  description: z.string().min(1, 'Description is required'),
  narration: z.string().optional(),
  idempotencyKey: z.string().min(1, 'Idempotency key is required'),
});

type TransferForm = z.infer<typeof transferSchema>;

type VerificationState =
  | { status: 'idle' }
  | { status: 'checking' }
  | { status: 'verified'; account: AccountVerificationResponse }
  | { status: 'unverified'; message: string };

type TransferFeedback = {
  type: 'success' | 'error' | 'info';
  title: string;
  detail?: string;
};

function historyStatus(entry: TransferHistoryEntry): string {
  if (entry.reversedFromJournalId) return 'Reversal';
  if (entry.isReversed) return 'Reversed';
  return entry.status || 'Posted';
}

export function Transfers() {
  const { accounts, loading: accountsLoading, fetchAccounts, fetchMyAccounts } = useAccounts();
  const { user } = useAuth();
  const typedAccounts = accounts as Account[];
  const { executeTransfer, fetchHistory, reverseTransfer, history, historyLoading, loading } = useTransfers();
  const [transferResult, setTransferResult] = useState<import('@/types').TransferResponse | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [receiverAccountNumber, setReceiverAccountNumber] = useState('');
  const [verification, setVerification] = useState<VerificationState>({ status: 'idle' });
  const [feedback, setFeedback] = useState<TransferFeedback | null>(null);

  const [payees, setPayees] = useState<SavedPayee[]>([]);
  const [showSavePayee, setShowSavePayee] = useState(false);
  const [payeeName, setPayeeName] = useState('');

  const [historySearch, setHistorySearch] = useState('');
  const [historyFilter, setHistoryFilter] = useState('All');
  const [reverseTarget, setReverseTarget] = useState<TransferHistoryEntry | null>(null);
  const [reverseReason, setReverseReason] = useState('');
  const [reversing, setReversing] = useState(false);
  const [historyFeedback, setHistoryFeedback] = useState<{ type: 'success' | 'danger'; message: string } | null>(null);

  const isCustomer = user?.type === 'Customer';
  const payeeStorageKey = `vl_saved_payees_${user?.id ?? 'guest'}`;

  const { register, handleSubmit, reset, setValue, clearErrors, watch, formState: { errors } } = useForm<TransferForm>({
    resolver: zodResolver(transferSchema),
    defaultValues: {
      currencyCode: 'INR',
      idempotencyKey: `idem-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    },
  });

  useEffect(() => {
    if (isCustomer) {
      fetchMyAccounts();
    } else {
      fetchAccounts();
    }
    fetchHistory();
  }, [fetchAccounts, fetchMyAccounts, fetchHistory, isCustomer]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(payeeStorageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      setPayees(Array.isArray(parsed) ? parsed : []);
    } catch {
      setPayees([]);
    }
  }, [payeeStorageKey]);

  const persistPayees = (next: SavedPayee[]) => {
    setPayees(next);
    try {
      localStorage.setItem(payeeStorageKey, JSON.stringify(next));
    } catch {
      // localStorage can be unavailable in private mode; keep in-memory list.
    }
  };

  const handleSavePayee = () => {
    if (!verifiedAccount?.accountId) return;
    const accountNumber = verifiedAccount.accountNumber || receiverAccountNumber.trim();
    const name = payeeName.trim() || verifiedAccount.customerName || verifiedAccount.customerCode || accountNumber;
    if (!accountNumber) return;
    const next = [
      { accountNumber, name, currency: verifiedAccount.currency },
      ...payees.filter(p => p.accountNumber !== accountNumber),
    ];
    persistPayees(next);
    setPayeeName('');
    setShowSavePayee(false);
  };

  const handleRemovePayee = (accountNumber: string) => {
    persistPayees(payees.filter(p => p.accountNumber !== accountNumber));
  };

  const applyPayee = (payee: SavedPayee) => {
    setReceiverAccountNumber(payee.accountNumber);
    clearErrors('creditAccountId');
  };

  const debitAccountId = watch('debitAccountId');
  const verifiedAccount = verification.status === 'verified' ? verification.account : null;
  const isSameAsDebit = !!verifiedAccount?.accountId && verifiedAccount.accountId === debitAccountId;
  const canUseReceiver = !!verifiedAccount?.accountId && !isSameAsDebit;

  const debitAccount = typedAccounts.find(a => a.id === debitAccountId);
  const creditAccount = canUseReceiver && verifiedAccount?.accountId
    ? typedAccounts.find(a => a.id === verifiedAccount.accountId)
    : undefined;

  // Debounced background verification of the typed receiver account number.
  useEffect(() => {
    const accountNumber = receiverAccountNumber.trim();
    if (!accountNumber) {
      setVerification({ status: 'idle' });
      return;
    }

    setVerification({ status: 'checking' });
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const result = await accountApi.verifyByNumber(accountNumber);
        if (cancelled) return;

        if (result.verified && result.accountId) {
          setVerification({ status: 'verified', account: result });
        } else {
          setVerification({
            status: 'unverified',
            message: result.message || `Account is ${result.status || 'not active'} and cannot receive transfers`,
          });
        }
      } catch (err: any) {
        if (cancelled) return;
        const message = err?.response?.data?.message || err?.response?.data?.error || 'Could not verify account number';
        setVerification({ status: 'unverified', message });
      }
    }, 500);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [receiverAccountNumber]);

  // Keep the hidden creditAccountId in sync with the verified receiver.
  useEffect(() => {
    if (canUseReceiver && verifiedAccount?.accountId) {
      setValue('creditAccountId', verifiedAccount.accountId, { shouldValidate: false });
      if (verifiedAccount.currency) {
        setValue('currencyCode', verifiedAccount.currency, { shouldValidate: false });
      }
      clearErrors('creditAccountId');
    } else {
      setValue('creditAccountId', 0, { shouldValidate: false });
    }
  }, [canUseReceiver, verifiedAccount?.accountId, verifiedAccount?.currency, setValue, clearErrors]);

  const onInvalid = (formErrors: FieldErrors<TransferForm>) => {
    const details: string[] = [];

    if (formErrors.debitAccountId?.message) {
      details.push(`Sender account: ${formErrors.debitAccountId.message}`);
    }

    if (!receiverAccountNumber.trim()) {
      details.push('Receiver account: enter a receiver account number.');
    } else if (verification.status === 'checking') {
      details.push('Receiver account: verification is still in progress. Please wait a moment.');
    } else if (verification.status === 'unverified') {
      details.push(`Receiver account: ${verification.message}`);
    } else if (isSameAsDebit) {
      details.push('Receiver account: must be different from the sender account.');
    } else if (formErrors.creditAccountId?.message) {
      details.push(`Receiver account: ${formErrors.creditAccountId.message}`);
    }

    if (formErrors.amount?.message) details.push(`Amount: ${formErrors.amount.message}`);
    if (formErrors.currencyCode?.message) details.push(`Currency: ${formErrors.currencyCode.message}`);
    if (formErrors.description?.message) details.push(`Description: ${formErrors.description.message}`);
    if (formErrors.idempotencyKey?.message) details.push(`Idempotency key: ${formErrors.idempotencyKey.message}`);

    setFeedback({
      type: 'error',
      title: 'Transfer not submitted',
      detail: details.length > 0 ? details.join(' ') : 'Please fix the highlighted fields and try again.',
    });
  };

  const onSubmit = async (data: TransferForm) => {
    if (!canUseReceiver || !verifiedAccount?.accountId) {
      setValue('creditAccountId', 0, { shouldValidate: true });
      setFeedback({
        type: 'error',
        title: 'Transfer not submitted',
        detail: 'Please enter a valid receiver account number and wait for it to be verified.',
      });
      return;
    }

    const payload = { ...data, creditAccountId: verifiedAccount.accountId };
    setFeedback({
      type: 'info',
      title: 'Processing transfer...',
      detail: `Sending ${formatCurrency(payload.amount, payload.currencyCode)} to ${verifiedAccount.accountNumber}.`,
    });

    const result = await executeTransfer(payload);

    if (!result) {
      setFeedback({
        type: 'error',
        title: 'Transfer failed',
        detail: 'No response was received from the server. Please check that the API is running and try again.',
      });
      return;
    }

    setTransferResult(result);
    setShowResult(true);

    if (result.success) {
      const reference = result.referenceNumber ? ` Reference: ${result.referenceNumber}` : '';
      setFeedback({
        type: 'success',
        title: 'Transfer successful',
        detail: `${formatCurrency(payload.amount, payload.currencyCode)} was sent to ${verifiedAccount.accountNumber}.${reference}`,
      });
      reset({
        debitAccountId: payload.debitAccountId,
        amount: undefined,
        currencyCode: payload.currencyCode,
        description: '',
        narration: '',
        creditAccountId: 0,
        idempotencyKey: `idem-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      });
      setReceiverAccountNumber('');
      setVerification({ status: 'idle' });
      if (isCustomer) {
        fetchMyAccounts();
      } else {
        fetchAccounts();
      }
      fetchHistory();
    } else {
      setFeedback({
        type: 'error',
        title: 'Transfer failed',
        detail: result.errorMessage || 'The transfer could not be completed. Please check the details and try again.',
      });
    }
  };

  const handleReset = () => {
    reset({ currencyCode: 'INR', idempotencyKey: `idem-${Date.now()}-${Math.random().toString(36).substr(2, 9)}` });
    setReceiverAccountNumber('');
    setVerification({ status: 'idle' });
    setFeedback(null);
    setShowSavePayee(false);
    setPayeeName('');
    clearErrors('creditAccountId');
  };

  const openReverse = (entry: TransferHistoryEntry) => {
    setReverseTarget(entry);
    setReverseReason('');
    setHistoryFeedback(null);
  };

  const handleReverse = async () => {
    if (!reverseTarget) return;
    if (!reverseReason.trim()) {
      setHistoryFeedback({ type: 'danger', message: 'Enter a reason for the reversal.' });
      return;
    }
    setReversing(true);
    setHistoryFeedback(null);
    const result = await reverseTransfer(reverseTarget.id, reverseReason.trim());
    if (result.success) {
      setHistoryFeedback({ type: 'success', message: `Transfer ${reverseTarget.referenceNumber} reversed. Reversal reference: ${result.reference}` });
      setReverseTarget(null);
      setReverseReason('');
      await fetchHistory();
      if (isCustomer) {
        await fetchMyAccounts();
      } else {
        await fetchAccounts();
      }
    } else {
      setHistoryFeedback({ type: 'danger', message: result.error || 'Reversal failed.' });
    }
    setReversing(false);
  };

  const filteredHistory = useMemo(() => {
    const term = historySearch.trim().toLowerCase();
    return history.filter(entry => {
      const status = historyStatus(entry);
      if (historyFilter !== 'All' && status !== historyFilter) return false;
      if (!term) return true;
      return [
        entry.referenceNumber,
        entry.description,
        entry.debitAccountNumber,
        entry.creditAccountNumber,
        entry.createdBy,
      ].some(value => (value || '').toLowerCase().includes(term));
    });
  }, [history, historySearch, historyFilter]);

  const activeAccounts = typedAccounts.filter(a => a.status === 'Active');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Payments &amp; Transfers</h1>
          <p className="text-gray-500 mt-1">Execute atomic double-entry transfers between accounts</p>
        </div>
        <Button variant="outline" onClick={() => { fetchHistory(); if (isCustomer) fetchMyAccounts(); else fetchAccounts(); }} disabled={historyLoading || accountsLoading}>
          <RefreshCw className={`w-4 h-4 ${historyLoading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <div className="card">
            <div className="p-6 border-b border-gray-200">
              <h3 className="text-lg font-semibold">New Transfer</h3>
            </div>
            <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="p-6 space-y-4">
              <Alert variant="info">
                <p className="text-sm"><strong>Double-Entry Transfer:</strong> Every transfer creates a balanced journal entry with debit and credit lines. The <strong>Idempotency-Key</strong> prevents double-charging on network retries.</p>
              </Alert>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Debit Account (Sender)</label>
                  <select {...register('debitAccountId', { valueAsNumber: true })} className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-500">
                    <option value="">{accountsLoading ? 'Loading accounts...' : 'Select debit account'}</option>
                    {activeAccounts.map(a => (
                      <option key={a.id} value={a.id}>{a.accountNumber} - {a.customerCode} (Avail: {formatCurrency(a.availableBalance, a.currency)})</option>
                    ))}
                  </select>
                  {errors.debitAccountId && <p className="text-sm text-danger-600 mt-1">{errors.debitAccountId.message}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Credit Account (Receiver)</label>
                  <input
                    type="text"
                    value={receiverAccountNumber}
                    onChange={(e) => {
                      setReceiverAccountNumber(e.target.value);
                      clearErrors('creditAccountId');
                    }}
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="Enter receiver account number"
                    className="w-full font-mono px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                  {verification.status === 'checking' && (
                    <p className="mt-2 flex items-center gap-1.5 text-sm text-primary-600">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Checking account number...
                    </p>
                  )}
                  {verification.status === 'verified' && isSameAsDebit && (
                    <p className="mt-2 flex items-center gap-1.5 text-sm text-danger-600">
                      <XCircle className="w-4 h-4 shrink-0" />
                      Receiver account must be different from the sender account.
                    </p>
                  )}
                  {verification.status === 'verified' && !isSameAsDebit && verifiedAccount && (
                    <div className="mt-2 flex items-start gap-2 text-sm text-success-700 bg-success-50 border border-success-200 rounded-lg px-3 py-2">
                      <CheckCircle className="w-4 h-4 mt-0.5 shrink-0" />
                      <div>
                        <p className="font-medium">Account Verified</p>
                        <p className="text-success-800">
                          {verifiedAccount.accountNumber}
                          {' · '}{verifiedAccount.customerName || verifiedAccount.customerCode}
                          {' · '}{verifiedAccount.currency}
                          {' · '}{verifiedAccount.status}
                        </p>
                      </div>
                    </div>
                  )}
                  {verification.status === 'unverified' && (
                    <p className="mt-2 flex items-center gap-1.5 text-sm text-danger-600">
                      <XCircle className="w-4 h-4 shrink-0" />
                      Not verified: {verification.message}
                    </p>
                  )}
                  {errors.creditAccountId && verification.status !== 'unverified' && verification.status !== 'checking' && !isSameAsDebit && (
                    <p className="text-sm text-danger-600 mt-1">{errors.creditAccountId.message}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Amount</label>
                  <input type="number" step="0.01" min="0.01" {...register('amount', { valueAsNumber: true })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500" placeholder="0.00" />
                  {errors.amount && <p className="text-sm text-danger-600 mt-1">{errors.amount.message}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Currency</label>
                  <select {...register('currencyCode')} className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-500">
                    <option value="INR">INR - Indian Rupee</option>
                    <option value="USD">USD - US Dollar</option>
                    <option value="EUR">EUR - Euro</option>
                  </select>
                  {errors.currencyCode && <p className="text-sm text-danger-600 mt-1">{errors.currencyCode.message}</p>}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                <input {...register('description')} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500" placeholder="e.g., P2P payment" />
                {errors.description && <p className="text-sm text-danger-600 mt-1">{errors.description.message}</p>}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Narration (Optional)</label>
                <input {...register('narration')} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500" placeholder="Additional details..." />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Idempotency Key</label>
                <div className="flex gap-2">
                  <input {...register('idempotencyKey')} className="flex-1 font-mono text-sm px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500" />
                  <Button type="button" variant="outline" size="icon" onClick={() => reset({ idempotencyKey: `idem-${Date.now()}-${Math.random().toString(36).substr(2, 9)}` }, { keepDirty: true })} title="Generate new key">
                    <RefreshCw className="w-4 h-4" />
                  </Button>
                </div>
                {errors.idempotencyKey && <p className="text-sm text-danger-600 mt-1">{errors.idempotencyKey.message}</p>}
              </div>

              {(debitAccount || canUseReceiver) && (
                <div className="p-4 bg-primary-50 border border-primary-200 rounded-lg">
                  <p className="font-medium">Balance Preview:</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2 text-sm">
                    <div>
                      <p>Debit Account Available: <span className="font-mono">{debitAccount ? formatCurrency(debitAccount.availableBalance, debitAccount.currency) : '—'}</span></p>
                      <p>Credit Account Status: <span className="font-mono">{creditAccount ? formatCurrency(creditAccount.availableBalance, creditAccount.currency) : verifiedAccount ? 'Verified' : '—'}</span></p>
                    </div>
                    <div>
                      <p>After Transfer (Debit): <span className="font-mono">{debitAccount ? formatCurrency(debitAccount.availableBalance - (watch('amount') || 0), debitAccount.currency) : '—'}</span></p>
                      <p>After Transfer (Credit): <span className="font-mono">{creditAccount ? formatCurrency(creditAccount.availableBalance + (watch('amount') || 0), creditAccount.currency) : verifiedAccount ? 'Verified receiver' : '—'}</span></p>
                    </div>
                  </div>
                </div>
              )}

              {feedback && (
                <Alert
                  variant={feedback.type === 'success' ? 'success' : feedback.type === 'error' ? 'danger' : 'info'}
                >
                  <p className="font-medium">{feedback.title}</p>
                  {feedback.detail && <p className="text-sm mt-1">{feedback.detail}</p>}
                </Alert>
              )}

              <div className="flex flex-wrap justify-end gap-3 pt-4 border-t">
                <Button type="button" variant="outline" onClick={handleReset}>Reset</Button>
                <Button type="submit" disabled={loading} variant="primary" className="flex items-center justify-center gap-2">
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowLeftRight className="w-4 h-4" />}
                  {loading ? 'Processing...' : 'Execute Transfer'}
                </Button>
              </div>
            </form>
          </div>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Star className="w-5 h-5 text-primary-600" />
                Saved Beneficiaries
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {verification.status === 'verified' && !isSameAsDebit && verifiedAccount && (
                <div className="p-3 bg-primary-50 border border-primary-200 rounded-lg space-y-2">
                  {!showSavePayee ? (
                    <Button variant="primary" size="sm" className="w-full" onClick={() => { setShowSavePayee(true); setPayeeName(verifiedAccount.customerName || ''); }}>
                      <Star className="w-4 h-4" />
                      Save Verified Receiver
                    </Button>
                  ) : (
                    <>
                      <Input value={payeeName} onChange={(e) => setPayeeName(e.target.value)} placeholder="Beneficiary nickname" />
                      <div className="flex gap-2">
                        <Button variant="primary" size="sm" className="flex-1" onClick={handleSavePayee}>Save</Button>
                        <Button variant="outline" size="sm" className="flex-1" onClick={() => { setShowSavePayee(false); setPayeeName(''); }}>Cancel</Button>
                      </div>
                    </>
                  )}
                </div>
              )}
              {payees.length === 0 ? (
                <p className="text-sm text-gray-500">Verify a receiver account and save it for faster future transfers.</p>
              ) : (
                <div className="space-y-2">
                  {payees.map(payee => (
                    <div key={payee.accountNumber} className="flex items-center justify-between gap-2 p-3 bg-gray-50 rounded-lg">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">{payee.name}</p>
                        <p className="text-xs font-mono text-gray-500 truncate">{payee.accountNumber}{payee.currency ? ` · ${payee.currency}` : ''}</p>
                      </div>
                      <div className="flex gap-1 shrink-0">
                        <Button size="sm" variant="primary" onClick={() => applyPayee(payee)}>Use</Button>
                        <Button size="icon" variant="outline" onClick={() => handleRemovePayee(payee.accountNumber)} title="Remove beneficiary">
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <div className="card">
            <div className="p-6 border-b border-gray-200">
              <h3 className="text-lg font-semibold flex items-center gap-2">
                <ArrowLeftRight className="w-5 h-5 text-primary-600" />
                How It Works
              </h3>
            </div>
            <div className="p-6 space-y-4">
              <div className="flex gap-3">
                <div className="w-8 h-8 bg-primary-100 rounded-lg flex items-center justify-center text-primary-600">
                  <ArrowLeftRight className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-medium">Double-Entry</p>
                  <p className="text-sm text-gray-500">Every transfer creates a balanced journal entry with debit and credit lines.</p>
                </div>
              </div>
              <div className="flex gap-3">
                <div className="w-8 h-8 bg-success-100 rounded-lg flex items-center justify-center text-success-600">
                  <CheckCircle className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-medium">Idempotency Keys</p>
                  <p className="text-sm text-gray-500">Prevents double-charging on network retries. Same key = cached receipt.</p>
                </div>
              </div>
              <div className="flex gap-3">
                <div className="w-8 h-8 bg-warning-100 rounded-lg flex items-center justify-center text-warning-600">
                  <XCircle className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-medium">Available Balance</p>
                  <p className="text-sm text-gray-500">Ledger - Hold = Available. Enforced via SQL CHECK constraints.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle className="flex items-center gap-2">
            <History className="w-5 h-5 text-primary-600" />
            Transfer &amp; Ledger History
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
              placeholder="Search reference, account, description..."
              className="w-64 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
            <select
              value={historyFilter}
              onChange={(e) => setHistoryFilter(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="All">All statuses</option>
              <option value="Posted">Posted</option>
              <option value="Reversed">Reversed</option>
              <option value="Reversal">Reversal</option>
            </select>
            <Button variant="outline" size="sm" onClick={fetchHistory} disabled={historyLoading}>
              <RefreshCw className={`w-4 h-4 ${historyLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {historyFeedback && (
            <Alert variant={historyFeedback.type} dismissible onDismiss={() => setHistoryFeedback(null)}>
              {historyFeedback.message}
            </Alert>
          )}
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Reference</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Debit Account</TableHead>
                  <TableHead>Credit Account</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Status</TableHead>
                  {!isCustomer && <TableHead className="text-right">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredHistory.map(entry => {
                  const status = historyStatus(entry);
                  return (
                    <TableRow key={entry.id} className="border-b border-gray-100 hover:bg-gray-50">
                      <TableCell className="text-sm text-gray-500 whitespace-nowrap">{formatDate(entry.transactionDate)}</TableCell>
                      <TableCell className="font-mono text-xs">{entry.referenceNumber}</TableCell>
                      <TableCell className="text-sm">
                        {entry.description}
                        {entry.reversalReason && <p className="text-xs text-danger-600">Reason: {entry.reversalReason}</p>}
                      </TableCell>
                      <TableCell className="font-mono text-xs">{entry.debitAccountNumber || '—'}</TableCell>
                      <TableCell className="font-mono text-xs">{entry.creditAccountNumber || '—'}</TableCell>
                      <TableCell className="text-right font-mono whitespace-nowrap">{formatCurrency(entry.amount, entry.currencyCode || 'INR')}</TableCell>
                      <TableCell>
                        <Badge variant={status === 'Reversed' ? 'danger' : status === 'Reversal' ? 'warning' : 'success'}>{status}</Badge>
                      </TableCell>
                      {!isCustomer && (
                        <TableCell className="text-right">
                          {entry.isReversible ? (
                            <Button size="sm" variant="danger" onClick={() => openReverse(entry)}>
                              <RotateCcw className="w-4 h-4" />
                              Reverse
                            </Button>
                          ) : (
                            <span className="text-sm text-gray-400">—</span>
                          )}
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
                {filteredHistory.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={isCustomer ? 7 : 8} className="text-center text-gray-500 py-8">
                      {historyLoading ? 'Loading transfer history...' : 'No transfer history found.'}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Modal
        open={!!reverseTarget}
        onClose={() => { if (!reversing) { setReverseTarget(null); setReverseReason(''); } }}
        title="Reverse Transfer"
        description={reverseTarget ? `Create a contra journal entry for ${reverseTarget.referenceNumber}.` : undefined}
      >
        {reverseTarget && (
          <div className="space-y-4">
            <div className="p-3 bg-gray-50 rounded-lg text-sm space-y-1">
              <p><strong>Reference:</strong> <span className="font-mono">{reverseTarget.referenceNumber}</span></p>
              <p><strong>Amount:</strong> {formatCurrency(reverseTarget.amount, reverseTarget.currencyCode || 'INR')}</p>
              <p><strong>From:</strong> <span className="font-mono">{reverseTarget.debitAccountNumber || '—'}</span> → <strong>To:</strong> <span className="font-mono">{reverseTarget.creditAccountNumber || '—'}</span></p>
            </div>
            {historyFeedback?.type === 'danger' && <Alert variant="danger">{historyFeedback.message}</Alert>}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Reversal Reason</label>
              <Input
                value={reverseReason}
                onChange={(e) => setReverseReason(e.target.value)}
                placeholder="e.g. Duplicate transfer, customer dispute"
              />
            </div>
            <p className="text-sm text-gray-500">
              The original receiver must have sufficient available funds. A new reversal journal is posted; the original entry is never edited.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => { setReverseTarget(null); setReverseReason(''); }} disabled={reversing}>Cancel</Button>
              <Button variant="danger" onClick={handleReverse} disabled={reversing || !reverseReason.trim()}>
                {reversing ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />}
                {reversing ? 'Reversing...' : 'Confirm Reversal'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {showResult && transferResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="w-full max-w-md bg-white rounded-xl shadow-xl p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className={`${transferResult.success ? 'bg-success-100 text-success-600' : 'bg-danger-100 text-danger-600'} w-12 h-12 rounded-full flex items-center justify-center`}>
                {transferResult.success ? (
                  <CheckCircle className="w-6 h-6 text-success-600" />
                ) : (
                  <XCircle className="w-6 h-6 text-danger-600" />
                )}
              </div>
              <div>
                <h3 className="text-lg font-bold">{transferResult.success ? 'Transfer Successful' : 'Transfer Failed'}</h3>
                <p className="text-sm text-gray-500">{transferResult.success ? `Reference: ${transferResult.referenceNumber}` : transferResult.errorMessage}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setShowResult(false)}>
                {transferResult.success ? 'New Transfer' : 'Try Again'}
              </Button>
              {transferResult.success && transferResult.referenceNumber && (
                <Button variant="outline" onClick={() => { navigator.clipboard.writeText(transferResult.referenceNumber!); }}>
                  <Copy className="w-4 h-4" />
                  Copy Reference
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
