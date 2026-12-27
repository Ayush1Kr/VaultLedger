import { useEffect, useMemo, useState } from 'react';
import { useHolds, useAccounts } from '@/hooks/useApi';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Alert } from '@/components/ui/Alert';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Wallet, Lock, Unlock, RefreshCw, Loader2, CheckCircle2, XCircle } from 'lucide-react';
import { formatCurrency, formatDate } from '@/lib/utils';

const holdSchema = z.object({
  accountId: z.number().min(1, 'Account is required'),
  amount: z.number().min(0.01, 'Amount must be greater than 0'),
  currencyCode: z.string().min(1, 'Currency is required'),
  purpose: z.string().min(1, 'Purpose is required'),
  authReference: z.string().optional(),
});

type HoldForm = z.infer<typeof holdSchema>;

function holdBadgeVariant(status: string): 'success' | 'warning' | 'danger' | 'default' {
  switch (status) {
    case 'Active':
      return 'warning';
    case 'Captured':
      return 'success';
    case 'Released':
      return 'default';
    case 'Expired':
      return 'danger';
    default:
      return 'default';
  }
}

export function Holds() {
  const { user, hasPermission } = useAuth();
  const { accounts, loading: accountsLoading, fetchAccounts } = useAccounts();
  const { holds, placeHold, capture, release, fetchHolds, clearError, loading, error } = useHolds();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'danger'; message: string } | null>(null);
  const [processingId, setProcessingId] = useState<number | null>(null);

  const isCustomer = user?.type === 'Customer';
  const canPlace = isCustomer || hasPermission('holds.place');
  const canCapture = isCustomer || hasPermission('holds.capture');
  const canRelease = isCustomer || hasPermission('holds.release');

  const { register, handleSubmit, reset, watch, setValue, formState: { errors } } = useForm<HoldForm>({
    resolver: zodResolver(holdSchema),
    defaultValues: {
      accountId: 0,
      currencyCode: 'INR',
      purpose: 'Card authorization',
      authReference: '',
    },
  });

  const watchedAccountId = watch('accountId');
  const selectedAccount = useMemo(
    () => accounts.find((a) => a.id === Number(watchedAccountId)),
    [accounts, watchedAccountId]
  );

  useEffect(() => {
    fetchAccounts();
    fetchHolds();
  }, [fetchAccounts, fetchHolds]);

  useEffect(() => {
    if (selectedAccount?.currency) {
      setValue('currencyCode', selectedAccount.currency);
    }
  }, [selectedAccount, setValue]);

  const visibleAccounts = accounts.filter(
    (a) => a.status === 'Active' && a.accountType !== 'InternalGL'
  );

  const activeHolds = holds.filter((h) => h.status === 'Active');
  const totalHeld = activeHolds.reduce((sum, h) => sum + Number(h.amount || 0), 0);

  const onSubmit = async (data: HoldForm) => {
    setFeedback(null);
    const result = await placeHold({
      ...data,
      currencyCode: selectedAccount?.currency || data.currencyCode,
    });
    if (result?.success) {
      setFeedback({
        type: 'success',
        message: `Hold #${result.holdId ?? ''} placed successfully on ${selectedAccount?.accountNumber || 'account'}.`,
      });
      reset({
        accountId: data.accountId,
        amount: undefined as unknown as number,
        currencyCode: selectedAccount?.currency || data.currencyCode,
        purpose: data.purpose,
        authReference: '',
      });
      await Promise.all([fetchHolds(), fetchAccounts()]);
    }
  };

  const handleCapture = async (holdId: number) => {
    setProcessingId(holdId);
    setFeedback(null);
    const ok = await capture(holdId, undefined, isCustomer ? 'customer' : 'staff');
    setProcessingId(null);
    if (ok) {
      setFeedback({ type: 'success', message: `Hold #${holdId} captured and settled to a ledger debit.` });
      await Promise.all([fetchHolds(), fetchAccounts()]);
    }
  };

  const handleRelease = async (holdId: number) => {
    setProcessingId(holdId);
    setFeedback(null);
    const ok = await release(holdId, isCustomer ? 'customer' : 'staff');
    setProcessingId(null);
    if (ok) {
      setFeedback({ type: 'success', message: `Hold #${holdId} released and reserved funds restored.` });
      await Promise.all([fetchHolds(), fetchAccounts()]);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Holds &amp; Escrow</h1>
          <p className="text-gray-500 mt-1">Two-phase authorization: Place, then Capture (settle) or Release (void)</p>
        </div>
        <Button variant="outline" onClick={() => { fetchHolds(); fetchAccounts(); }} disabled={loading || accountsLoading}>
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {feedback && (
        <Alert variant={feedback.type} dismissible onDismiss={() => setFeedback(null)}>
          <span className="inline-flex items-center gap-2">
            {feedback.type === 'success'
              ? <CheckCircle2 className="w-4 h-4" />
              : <XCircle className="w-4 h-4" />}
            {feedback.message}
          </span>
        </Alert>
      )}
      {error && (
        <Alert variant="danger" dismissible onDismiss={clearError}>
          {error}
        </Alert>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Wallet className="w-5 h-5 text-primary-600" />
              Place Authorization Hold
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Alert variant="info">
              <p className="text-sm">
                <strong>Two-Phase Transfer:</strong> <strong>Place</strong> reserves funds (increases Hold, reduces Available) without moving Ledger.
                <strong> Capture</strong> settles the hold as a ledger debit. <strong>Release</strong> voids the hold.
              </p>
            </Alert>

            {!canPlace && (
              <Alert variant="warning">You do not have permission to place holds.</Alert>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Account</label>
                  <Select
                    {...register('accountId', { valueAsNumber: true })}
                    options={visibleAccounts.map((a) => ({
                      value: String(a.id),
                      label: `${a.accountNumber} - ${a.customerCode} (Avail: ${formatCurrency(a.availableBalance, a.currency)})`,
                    }))}
                    placeholder={visibleAccounts.length ? 'Select account' : 'No active accounts'}
                    disabled={!canPlace || visibleAccounts.length === 0}
                  />
                  {errors.accountId && <p className="text-sm text-danger-600 mt-1">{errors.accountId.message}</p>}
                  {selectedAccount && (
                    <p className="text-xs text-gray-500 mt-1">
                      Ledger: {formatCurrency(selectedAccount.ledgerBalance, selectedAccount.currency)} | Hold:{' '}
                      {formatCurrency(selectedAccount.holdBalance, selectedAccount.currency)} | Available:{' '}
                      {formatCurrency(selectedAccount.availableBalance, selectedAccount.currency)}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Amount</label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0.01"
                    disabled={!canPlace}
                    {...register('amount', { valueAsNumber: true })}
                    placeholder="0.00"
                  />
                  {errors.amount && <p className="text-sm text-danger-600 mt-1">{errors.amount.message}</p>}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Currency</label>
                  <Select
                    {...register('currencyCode')}
                    options={[
                      { value: 'INR', label: 'INR - Indian Rupee' },
                      { value: 'USD', label: 'USD - US Dollar' },
                      { value: 'EUR', label: 'EUR - Euro' },
                    ]}
                    disabled
                  />
                  <p className="text-xs text-gray-500 mt-1">Matches the selected account&apos;s currency.</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Purpose</label>
                  <Select
                    {...register('purpose')}
                    disabled={!canPlace}
                    options={[
                      { value: 'Card authorization', label: 'Card authorization' },
                      { value: 'Cheque clearance', label: 'Cheque clearance' },
                      { value: 'Legal hold', label: 'Legal hold' },
                      { value: 'Escrow deposit', label: 'Escrow deposit' },
                      { value: 'Other', label: 'Other' },
                    ]}
                  />
                  {errors.purpose && <p className="text-sm text-danger-600 mt-1">{errors.purpose.message}</p>}
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Authorization Reference (Optional)</label>
                <Input
                  {...register('authReference')}
                  disabled={!canPlace}
                  placeholder="Card auth code / Escrow reference"
                />
              </div>

              <Button type="submit" disabled={loading || !canPlace} variant="primary">
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
                Place Hold
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Unlock className="w-5 h-5 text-success-600" />
              Hold Summary
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 rounded-lg bg-warning-50 border border-warning-200">
                <p className="text-sm text-warning-700">Active Holds</p>
                <p className="text-2xl font-bold text-warning-800">{activeHolds.length}</p>
              </div>
              <div className="p-4 rounded-lg bg-gray-50 border border-gray-200">
                <p className="text-sm text-gray-600">Total Held</p>
                <p className="text-2xl font-bold text-gray-900">
                  {formatCurrency(totalHeld, activeHolds[0]?.currencyCode || 'INR')}
                </p>
              </div>
            </div>
            <div className="p-4 rounded-lg bg-gray-50 border border-gray-200 text-sm text-gray-600 space-y-1">
              <p className="font-medium text-gray-800">How holds work</p>
              <p>1. Placing a hold reserves funds: Available balance drops, Ledger balance is unchanged.</p>
              <p>2. Capturing a hold settles it: the amount is debited from the Ledger balance and a balanced journal entry is posted.</p>
              <p>3. Releasing a hold voids it: the reserved amount returns to Available balance.</p>
              <p>Holds expire automatically after 7 days.</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Hold History ({holds.length})</CardTitle>
          <Button variant="outline" size="sm" onClick={() => fetchHolds()} disabled={loading}>
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>Account</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Purpose</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead>Expires</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && holds.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center text-gray-500 py-8">
                      <Loader2 className="w-5 h-5 animate-spin inline mr-2" />
                      Loading holds...
                    </TableCell>
                  </TableRow>
                ) : holds.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center text-gray-500 py-8">
                      No holds found yet. Place a hold above to see it here.
                    </TableCell>
                  </TableRow>
                ) : (
                  holds.map((hold) => {
                    const isProcessing = processingId === hold.id;
                    const isActive = hold.status === 'Active';
                    return (
                      <TableRow key={hold.id}>
                        <TableCell className="font-mono">#{hold.id}</TableCell>
                        <TableCell className="font-mono">{hold.accountNumber || `Account #${hold.accountId}`}</TableCell>
                        <TableCell className="font-semibold">
                          {formatCurrency(hold.amount, hold.currencyCode)}
                        </TableCell>
                        <TableCell>
                          <div>{hold.purpose || '—'}</div>
                          {hold.authorizationReference && (
                            <div className="text-xs text-gray-400">Ref: {hold.authorizationReference}</div>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant={holdBadgeVariant(hold.status)} size="sm">{hold.status}</Badge>
                        </TableCell>
                        <TableCell className="text-sm text-gray-600">
                          {hold.createdAt ? formatDate(hold.createdAt) : '—'}
                        </TableCell>
                        <TableCell className="text-sm text-gray-600">
                          {hold.expiresAt ? formatDate(hold.expiresAt) : '—'}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center justify-end gap-2">
                            {isActive && canCapture && (
                              <Button
                                variant="primary"
                                size="sm"
                                disabled={isProcessing || loading}
                                onClick={() => handleCapture(hold.id)}
                              >
                                {isProcessing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wallet className="w-3.5 h-3.5" />}
                                Capture
                              </Button>
                            )}
                            {isActive && canRelease && (
                              <Button
                                variant="secondary"
                                size="sm"
                                disabled={isProcessing || loading}
                                onClick={() => handleRelease(hold.id)}
                              >
                                {isProcessing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Unlock className="w-3.5 h-3.5" />}
                                Release
                              </Button>
                            )}
                            {!isActive && (
                              <span className="text-xs text-gray-400">
                                {hold.status === 'Captured' && hold.capturedAt
                                  ? `Captured ${formatDate(hold.capturedAt)}`
                                  : hold.status === 'Released' && hold.releasedAt
                                    ? `Released ${formatDate(hold.releasedAt)}`
                                    : 'No actions available'}
                              </span>
                            )}
                            {isActive && !canCapture && !canRelease && (
                              <span className="text-xs text-gray-400">View only</span>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
