import { useCallback, useEffect, useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { GitBranch, Plus, Trash2, RefreshCw, Loader2, CheckCircle, XCircle, ArrowLeftRight } from 'lucide-react';
import { formatCurrency, formatDate } from '@/lib/utils';
import { accountApi, splitPaymentApi, type SplitPaymentRecord } from '@/services/api';
import { useAuth } from '@/hooks/useAuth';
import type { Account, AccountVerificationResponse } from '@/types';

interface SplitLeg {
  key: string;
  accountNumber: string;
  amount: string;
  verifying: boolean;
  verified: AccountVerificationResponse | null;
  error: string;
}

const newLeg = (): SplitLeg => ({
  key: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  accountNumber: '',
  amount: '',
  verifying: false,
  verified: null,
  error: '',
});

export function SplitPayments() {
  const { user } = useAuth();
  const isCustomer = user?.type === 'Customer';

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [commissionAccounts, setCommissionAccounts] = useState<Array<{ id: number; accountNumber: string; currency: string }>>([]);
  const [payments, setPayments] = useState<SplitPaymentRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'danger' | 'info'; message: string } | null>(null);

  const [buyerAccountId, setBuyerAccountId] = useState('');
  const [commission, setCommission] = useState('0');
  const [commissionAccountId, setCommissionAccountId] = useState('');
  const [legs, setLegs] = useState<SplitLeg[]>([newLeg()]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [accountData, paymentData, commissionData] = await Promise.all([
        isCustomer ? accountApi.getMyAccounts() : accountApi.getAll(),
        splitPaymentApi.getPayments(),
        splitPaymentApi.getCommissionAccounts().catch(() => []),
      ]);
      setAccounts((accountData || []) as Account[]);
      setPayments((paymentData || []) as SplitPaymentRecord[]);
      setCommissionAccounts(commissionData || []);
    } catch (err: any) {
      setFeedback({ type: 'danger', message: err?.response?.data?.error || err?.message || 'Failed to load split payment data' });
    } finally {
      setLoading(false);
    }
  }, [isCustomer]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const buyerAccount = accounts.find(a => String(a.id) === buyerAccountId);
  const currency = buyerAccount?.currency || 'INR';

  const updateLeg = (key: string, patch: Partial<SplitLeg>) => {
    setLegs(prev => prev.map(leg => leg.key === key ? { ...leg, ...patch } : leg));
  };

  const verifyLeg = async (key: string) => {
    const leg = legs.find(l => l.key === key);
    if (!leg) return;
    const accountNumber = leg.accountNumber.trim();
    if (!accountNumber) {
      updateLeg(key, { verified: null, error: 'Enter a vendor account number.' });
      return;
    }
    updateLeg(key, { verifying: true, verified: null, error: '' });
    try {
      const result = await accountApi.verifyByNumber(accountNumber);
      if (result.verified && result.accountId) {
        if (result.accountId === Number(buyerAccountId)) {
          updateLeg(key, { verifying: false, verified: null, error: 'Vendor account must be different from the buyer account.' });
        } else if (buyerAccount?.currency && result.currency && result.currency !== buyerAccount.currency) {
          updateLeg(key, { verifying: false, verified: null, error: `Vendor account currency must match buyer currency (${buyerAccount.currency}).` });
        } else {
          updateLeg(key, { verifying: false, verified: result, error: '' });
        }
      } else {
        updateLeg(key, { verifying: false, verified: null, error: result.message || `Account is ${result.status || 'not active'}.` });
      }
    } catch (err: any) {
      updateLeg(key, {
        verifying: false,
        verified: null,
        error: err?.response?.data?.message || err?.response?.data?.error || 'Could not verify account number.',
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!buyerAccountId) {
      setFeedback({ type: 'danger', message: 'Select a buyer account.' });
      return;
    }
    const commissionValue = Number(commission || '0');
    if (Number.isNaN(commissionValue) || commissionValue < 0) {
      setFeedback({ type: 'danger', message: 'Platform commission must be zero or greater.' });
      return;
    }
    if (commissionValue > 0 && !commissionAccountId) {
      setFeedback({ type: 'danger', message: 'Select a platform commission GL account when commission is greater than zero.' });
      return;
    }
    if (legs.length === 0) {
      setFeedback({ type: 'danger', message: 'Add at least one vendor leg.' });
      return;
    }
    for (let i = 0; i < legs.length; i++) {
      const leg = legs[i];
      if (!leg.verified?.accountId) {
        setFeedback({ type: 'danger', message: `Vendor leg ${i + 1}: verify a valid account number before submitting.` });
        return;
      }
      if (!leg.amount || Number(leg.amount) <= 0) {
        setFeedback({ type: 'danger', message: `Vendor leg ${i + 1}: enter an amount greater than zero.` });
        return;
      }
    }
    const vendorIds = legs.map(l => l.verified!.accountId!);
    if (new Set(vendorIds).size !== vendorIds.length) {
      setFeedback({ type: 'danger', message: 'Each vendor leg must use a different account.' });
      return;
    }

    setSubmitting(true);
    try {
      const result = await splitPaymentApi.execute({
        idempotencyKey: `split-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        buyerAccountId: Number(buyerAccountId),
        currencyCode: currency,
        platformCommission: commissionValue,
        platformCommissionAccountId: commissionValue > 0 ? Number(commissionAccountId) : undefined,
        legs: legs.map(leg => ({ vendorAccountId: leg.verified!.accountId!, amount: Number(leg.amount) })),
        createdBy: String(user?.id || user?.email || 'web'),
      });
      const total = legs.reduce((sum, leg) => sum + Number(leg.amount || 0), 0) + commissionValue;
      setFeedback({
        type: 'success',
        message: `Split payment executed (${result?.referenceNumber || 'completed'}). Total debited: ${formatCurrency(total, currency)}.`,
      });
      setLegs([newLeg()]);
      setCommission('0');
      setCommissionAccountId('');
      await loadData();
    } catch (err: any) {
      setFeedback({
        type: 'danger',
        message: err?.response?.data?.error || err?.response?.data?.message || err?.message || 'Split payment failed.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const totalVendorAmount = legs.reduce((sum, leg) => sum + (Number(leg.amount) || 0), 0);
  const commissionValue = Number(commission || '0') || 0;
  const totalDebit = totalVendorAmount + commissionValue;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <GitBranch className="w-6 h-6 text-primary-600" />
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Split Payments</h1>
            <p className="text-gray-500 mt-1">Atomic multi-party payments with platform commission</p>
          </div>
        </div>
        <Button variant="outline" onClick={loadData} disabled={loading}>
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {feedback && (
        <Alert variant={feedback.type} dismissible onDismiss={() => setFeedback(null)}>
          {feedback.message}
        </Alert>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ArrowLeftRight className="w-5 h-5 text-primary-600" />
              New Split Payment
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="p-4 bg-primary-50 border border-primary-200 rounded-lg text-sm text-primary-800">
                A single buyer debit is split automatically across multiple vendor accounts plus an optional platform commission GL account in one atomic double-entry transaction.
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Buyer Account</label>
                  <Select
                    value={buyerAccountId}
                    onChange={(e) => setBuyerAccountId(e.target.value)}
                    options={accounts
                      .filter(a => a.status === 'Active')
                      .map(a => ({ value: String(a.id), label: `${a.accountNumber} - ${a.accountType} (Avail: ${formatCurrency(a.availableBalance, a.currency)})` }))}
                    placeholder="Select buyer account"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Currency</label>
                  <Input value={buyerAccount ? currency : '—'} readOnly />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Platform Commission</label>
                  <Input type="number" min="0" step="0.01" value={commission} onChange={(e) => setCommission(e.target.value)} placeholder="0.00" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Commission GL Account</label>
                  <Select
                    value={commissionAccountId}
                    onChange={(e) => setCommissionAccountId(e.target.value)}
                    options={commissionAccounts
                      .filter(a => a.currency === currency)
                      .map(a => ({ value: String(a.id), label: `${a.accountNumber} (${a.currency})` }))}
                    placeholder={commissionValue > 0 ? 'Select commission GL account' : 'Not required when commission is 0'}
                  />
                  {commissionValue > 0 && commissionAccounts.filter(a => a.currency === currency).length === 0 && (
                    <p className="text-xs text-danger-600 mt-1">
                      No active Internal GL commission accounts exist for {currency}. Set commission to 0 or create a GL account first.
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block text-sm font-medium text-gray-700">Vendor Legs</label>
                  <Button type="button" size="sm" variant="outline" onClick={() => setLegs(prev => [...prev, newLeg()])}>
                    <Plus className="w-4 h-4" />
                    Add Vendor
                  </Button>
                </div>
                {legs.map((leg, index) => (
                  <div key={leg.key} className="p-4 border border-gray-200 rounded-lg space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium text-gray-900">Vendor Leg #{index + 1}</p>
                      {legs.length > 1 && (
                        <Button type="button" size="sm" variant="danger" onClick={() => setLegs(prev => prev.filter(l => l.key !== leg.key))}>
                          <Trash2 className="w-4 h-4" />
                          Remove
                        </Button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-medium text-gray-600 mb-1">Vendor Account Number</label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={leg.accountNumber}
                            onChange={(e) => updateLeg(leg.key, { accountNumber: e.target.value, verified: null, error: '' })}
                            onBlur={() => { if (leg.accountNumber.trim() && !leg.verified) verifyLeg(leg.key); }}
                            placeholder="Enter vendor account number"
                            autoComplete="off"
                            spellCheck={false}
                            className="flex-1 font-mono px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                          />
                          <Button type="button" variant="outline" onClick={() => verifyLeg(leg.key)} disabled={leg.verifying}>
                            {leg.verifying ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                            Verify
                          </Button>
                        </div>
                        {leg.verified && (
                          <p className="mt-1.5 flex items-center gap-1.5 text-sm text-success-700">
                            <CheckCircle className="w-4 h-4" />
                            {leg.verified.accountNumber} · {leg.verified.customerName || leg.verified.customerCode} · {leg.verified.currency}
                          </p>
                        )}
                        {leg.error && (
                          <p className="mt-1.5 flex items-center gap-1.5 text-sm text-danger-600">
                            <XCircle className="w-4 h-4" />
                            {leg.error}
                          </p>
                        )}
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">Amount ({currency})</label>
                        <Input
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={leg.amount}
                          onChange={(e) => updateLeg(leg.key, { amount: e.target.value })}
                          placeholder="0.00"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-4 bg-gray-50 rounded-lg text-sm space-y-1">
                <div className="flex justify-between"><span>Vendor total:</span><span className="font-mono">{formatCurrency(totalVendorAmount, currency)}</span></div>
                <div className="flex justify-between"><span>Platform commission:</span><span className="font-mono">{formatCurrency(commissionValue, currency)}</span></div>
                <div className="flex justify-between font-semibold border-t border-gray-200 pt-2"><span>Buyer debit total:</span><span className="font-mono">{formatCurrency(totalDebit, currency)}</span></div>
                {buyerAccount && (
                  <div className="flex justify-between text-gray-500"><span>Buyer available after payment:</span><span className="font-mono">{formatCurrency(buyerAccount.availableBalance - totalDebit, currency)}</span></div>
                )}
              </div>

              <div className="flex justify-end">
                <Button type="submit" variant="primary" disabled={submitting || loading}>
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <GitBranch className="w-4 h-4" />}
                  {submitting ? 'Processing...' : 'Execute Split Payment'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>How Split Settlement Works</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-gray-600">
            <div className="p-4 bg-primary-50 border border-primary-200 rounded-lg">
              <p className="font-medium text-primary-800">Single Debit, Multiple Credits</p>
              <p className="text-primary-700 mt-1">The buyer account is debited once for the total. Each vendor account and the commission GL account are credited atomically.</p>
            </div>
            <div className="p-4 bg-gray-50 rounded-lg">
              <p className="font-medium text-gray-900">Double-Entry Guarantee</p>
              <p className="mt-1">Total debits always equal total credits. If any leg fails validation, the entire split payment is rolled back.</p>
            </div>
            <div className="p-4 bg-gray-50 rounded-lg">
              <p className="font-medium text-gray-900">Saved History</p>
              <p className="mt-1">Completed split payments are stored with their journal reference and vendor breakdown below.</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Split Payment History ({payments.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Reference</TableHead>
                  <TableHead>Buyer Account</TableHead>
                  <TableHead>Vendor Breakdown</TableHead>
                  <TableHead className="text-right">Commission</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.map(payment => (
                  <TableRow key={payment.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <TableCell className="text-sm text-gray-500 whitespace-nowrap">{formatDate(payment.createdAt)}</TableCell>
                    <TableCell className="font-mono text-xs">{payment.referenceNumber}</TableCell>
                    <TableCell className="font-mono text-xs">{payment.buyerAccountNumber}</TableCell>
                    <TableCell className="text-xs text-gray-600">
                      {payment.legs.map(leg => (
                        <div key={`${payment.id}-${leg.vendorAccountId}`} className="font-mono">
                          {leg.accountNumber}: {formatCurrency(leg.amount, payment.currencyCode)}
                        </div>
                      ))}
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm">{formatCurrency(payment.platformCommissionAmount, payment.currencyCode)}</TableCell>
                    <TableCell className="text-right font-mono whitespace-nowrap">{formatCurrency(payment.totalAmount, payment.currencyCode)}</TableCell>
                    <TableCell><Badge variant={payment.status === 'Completed' ? 'success' : 'warning'}>{payment.status}</Badge></TableCell>
                  </TableRow>
                ))}
                {payments.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-gray-500 py-8">
                      {loading ? 'Loading split payments...' : 'No split payments recorded yet.'}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
