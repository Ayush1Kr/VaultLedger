import { useState, useEffect } from 'react';
import { useTransfers, useAccounts } from '@/hooks/useApi';
import { useAuth } from '@/hooks/useAuth';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Alert } from '@/components/ui/Alert';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeftRight, RefreshCw, Copy } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import type { Account } from '@/types';

const transferSchema = z.object({
  debitAccountId: z.number().min(1, 'Debit account is required'),
  creditAccountId: z.number().min(1, 'Credit account is required'),
  amount: z.number().min(0.01, 'Amount must be greater than 0'),
  currencyCode: z.string().min(1, 'Currency is required'),
  description: z.string().min(1, 'Description is required'),
  narration: z.string().optional(),
  idempotencyKey: z.string().min(1, 'Idempotency key is required'),
});

type TransferForm = z.infer<typeof transferSchema>;

export function Transfers() {
  const { accounts, loading: accountsLoading, fetchAccounts, fetchMyAccounts } = useAccounts();
  const { user } = useAuth();
  const typedAccounts = accounts as Account[];
  const { executeTransfer, loading, error } = useTransfers();
  const [transferResult, setTransferResult] = useState<import('@/types').TransferResponse | null>(null);
  const [showResult, setShowResult] = useState(false);

  const isCustomer = user?.type === 'Customer';

  const { register, handleSubmit, reset, watch, formState: { errors } } = useForm<TransferForm>({
    resolver: zodResolver(transferSchema),
    defaultValues: {
      currencyCode: 'INR',
      idempotencyKey: `idem-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    },
  });

  // Fetch accounts on mount
  useEffect(() => {
    if (isCustomer) {
      fetchMyAccounts();
    } else {
      fetchAccounts();
    }
  }, [fetchAccounts, fetchMyAccounts, isCustomer]);

  const debitAccountId = watch('debitAccountId');
  const creditAccountId = watch('creditAccountId');

  const debitAccount = typedAccounts.find(a => a.id === debitAccountId);
  const creditAccount = typedAccounts.find(a => a.id === creditAccountId);

  const onSubmit = async (data: TransferForm) => {
    const result = await executeTransfer(data);
    if (result) {
      setTransferResult(result);
      setShowResult(true);
      if (result.success) {
        reset({ ...data, idempotencyKey: `idem-${Date.now()}-${Math.random().toString(36).substr(2, 9)}` }, { keepDirty: false });
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Payments &amp; Transfers</h1>
          <p className="text-gray-500 mt-1">Execute atomic double-entry transfers between accounts</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <div className="card">
            <div className="p-6 border-b border-gray-200">
              <h3 className="text-lg font-semibold">New Transfer</h3>
            </div>
            <div className="p-6 space-y-4">
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <Alert variant="info" className="mb-4">
                  <p className="text-sm"><strong>Double-Entry Transfer:</strong> Every transfer creates a balanced journal entry with debit and credit lines. The <strong>Idempotency-Key</strong> prevents double-charging on network retries.</p>
                </Alert>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Debit Account (Sender)</label>
                    <select {...register('debitAccountId', { valueAsNumber: true })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500">
                      <option value="">Select debit account</option>
                      {typedAccounts.filter(a => a.status === 'Active').map(a => (
                        <option key={a.id} value={a.id}>{a.accountNumber} - {a.customerCode} (Avail: {formatCurrency(a.availableBalance, a.currency)})</option>
                      ))}
                    </select>
                    {errors.debitAccountId && <p className="text-sm text-danger-600 mt-1">{errors.debitAccountId.message}</p>}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Credit Account (Receiver)</label>
                    <select {...register('creditAccountId', { valueAsNumber: true })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500">
                      <option value="">Select credit account</option>
                      {typedAccounts.filter(a => a.status === 'Active' && a.id !== debitAccountId).map(a => (
                        <option key={a.id} value={a.id}>{a.accountNumber} - {a.customerCode}</option>
                      ))}
                    </select>
                    {errors.creditAccountId && <p className="text-sm text-danger-600 mt-1">{errors.creditAccountId.message}</p>}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Amount</label>
                    <input type="number" step="0.01" min="0.01" {...register('amount', { valueAsNumber: true })} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500" placeholder="0.00" />
                    {errors.amount && <p className="text-sm text-danger-600 mt-1">{errors.amount.message}</p>}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Currency</label>
                    <select {...register('currencyCode')} className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500">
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
                    <Button type="button" variant="outline" size="icon" onClick={() => reset({ idempotencyKey: `idem-${Date.now()}-${Math.random().toString(36).substr(2, 9)}` }, { keepDirty: true })}>
                      <RefreshCw className="w-4 h-4" />
                    </Button>
                  </div>
                  {errors.idempotencyKey && <p className="text-sm text-danger-600 mt-1">{errors.idempotencyKey.message}</p>}
                </div>

                {(debitAccount || creditAccount) && (
                  <div className="p-4 bg-primary-50 border border-primary-200 rounded-lg">
                    <p className="font-medium">Balance Preview:</p>
                    <div className="grid grid-cols-2 gap-2 mt-2 text-sm">
                      <div>
                        <p>Debit Account Available: <span className="font-mono">{debitAccount ? formatCurrency(debitAccount.availableBalance, debitAccount.currency) : '—'}</span></p>
                        <p>Credit Account Available: <span className="font-mono">{creditAccount ? formatCurrency(creditAccount.availableBalance, creditAccount.currency) : '—'}</span></p>
                      </div>
                      <div>
                        <p>After Transfer (Debit): <span className="font-mono">{debitAccount ? formatCurrency(debitAccount.availableBalance - (watch('amount') || 0), debitAccount.currency) : '—'}</span></p>
                        <p>After Transfer (Credit): <span className="font-mono">{creditAccount ? formatCurrency(creditAccount.availableBalance + (watch('amount') || 0), creditAccount.currency) : '—'}</span></p>
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex justify-end gap-3 pt-4 border-t">
                  <Button type="button" variant="outline" onClick={() => reset({ currencyCode: 'INR', idempotencyKey: `idem-${Date.now()}-${Math.random().toString(36).substr(2, 9)}` })}>Reset</Button>
                  <Button type="submit" disabled={loading} className="w-full sm:w-auto bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-lg hover:shadow-xl transition-all duration-200 border-0 flex items-center justify-center gap-2">
                    <ArrowLeftRight className="w-4 h-4" />
                    Execute Transfer
                  </Button>
                </div>
              </form>
            </div>
          </div>
        </div>

        <div>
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
                  <p className="text-sm text-gray-500">Every transfer creates a balanced journal with debit &amp; credit lines.</p>
                </div>
              </div>
              <div className="flex gap-3">
                <div className="w-8 h-8 bg-success-100 rounded-lg flex items-center justify-center text-success-600">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
                </div>
                <div>
                  <p className="font-medium">Idempotency Keys</p>
                  <p className="text-sm text-gray-500">Prevents double-charging on network retries. Same key = cached receipt.</p>
                </div>
              </div>
              <div className="flex gap-3">
                <div className="w-8 h-8 bg-warning-100 rounded-lg flex items-center justify-center text-warning-600">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
                </div>
                <div>
                  <p className="font-medium">Deterministic Locking</p>
                  <p className="text-sm text-gray-500">Accounts locked in deterministic order (smaller ID first) to prevent deadlocks.</p>
                </div>
              </div>
              <div className="flex gap-3">
                <div className="w-8 h-8 bg-danger-100 rounded-lg flex items-center justify-center text-danger-600">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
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

      {showResult && transferResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="w-full max-w-md bg-white rounded-xl shadow-xl p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className={`${transferResult.success ? 'bg-success-100 text-success-600' : 'bg-danger-100 text-danger-600'} w-12 h-12 rounded-full flex items-center justify-center`}>
                {transferResult.success ? (
                  <svg className="w-6 h-6 text-success-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                ) : (
                  <svg className="w-6 h-6 text-danger-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                )}
              </div>
              <div>
                <h3 className="text-lg font-semibold">{transferResult.success ? 'Transfer Successful' : 'Transfer Failed'}</h3>
                <p className="text-sm text-gray-500">{transferResult.success ? `Reference: ${transferResult.referenceNumber}` : transferResult.errorMessage}</p>
              </div>
            </div>
            <div className="space-y-2">
              <button
                onClick={() => setShowResult(false)}
                className="w-full px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
              >
                {transferResult.success ? 'New Transfer' : 'Try Again'}
              </button>
              {transferResult.success && transferResult.referenceNumber && (
                <button
                  onClick={() => { navigator.clipboard.writeText(transferResult.referenceNumber!); }}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 flex items-center justify-center gap-2"
                >
                  <Copy className="w-4 h-4" />
                  Copy Reference
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}