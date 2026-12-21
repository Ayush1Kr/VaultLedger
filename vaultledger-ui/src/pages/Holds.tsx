import { useState, useEffect } from 'react';
import { useHolds, useAccounts } from '@/hooks/useApi';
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
import { Wallet, Lock, Unlock, RefreshCw } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

const holdSchema = z.object({
  accountId: z.number().min(1, 'Account is required'),
  amount: z.number().min(0.01, 'Amount must be greater than 0'),
  currencyCode: z.string().min(1, 'Currency is required'),
  purpose: z.string().min(1, 'Purpose is required'),
  authReference: z.string().optional(),
});

type HoldForm = z.infer<typeof holdSchema>;

export function Holds() {
  const { accounts, loading: accountsLoading, fetchAccounts } = useAccounts();
  const { placeHold, capture, release, loading, error } = useHolds();
  const [placedHold, setPlacedHold] = useState<import('@/types').HoldResponse | null>(null);
  const [captureHoldId, setCaptureHoldId] = useState('');
  const [releaseHoldId, setReleaseHoldId] = useState('');

  const { register, handleSubmit, reset, watch, formState: { errors } } = useForm<HoldForm>({
    resolver: zodResolver(holdSchema),
    defaultValues: {
      currencyCode: 'INR',
      purpose: 'Card authorization',
    },
  });

  // Fetch accounts on mount
  useEffect(() => {
    fetchAccounts();
  }, [fetchAccounts]);

  const onSubmit = async (data: HoldForm) => {
    const result = await placeHold(data);
    if (result && result.success) {
      setPlacedHold(result);
      reset({ ...data, amount: 0 });
    }
  };

  const handleCapture = async () => {
    if (!captureHoldId) return;
    const ok = await capture(parseInt(captureHoldId), undefined, 'web');
    if (ok) setCaptureHoldId('');
  };

  const handleRelease = async () => {
    if (!releaseHoldId) return;
    const ok = await release(parseInt(releaseHoldId), 'web');
    if (ok) setReleaseHoldId('');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Holds &amp; Escrow</h1>
          <p className="text-gray-500 mt-1">Two-phase authorization: Place → Capture / Release</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Wallet className="w-5 h-5 text-primary-600" />
              Place Authorization Hold
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Alert variant="info">
              <p className="text-sm"><strong>Two-Phase Transfer:</strong> <strong>Place</strong> reserves funds (increases Hold, reduces Available) without moving Ledger.
                <strong>Capture</strong> settles the hold as a ledger debit. <strong>Release</strong> voids the hold.</p>
            </Alert>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Account</label>
                  <Select
                    {...register('accountId', { valueAsNumber: true })}
                    options={accounts.filter(a => a.status === 'Active').map(a => ({
                      value: String(a.id),
                      label: `${a.accountNumber} - ${a.customerCode} (Avail: ${formatCurrency(a.availableBalance, a.currency)})`
                    }))}
                    placeholder="Select account"
                  />
                  {errors.accountId && <p className="text-sm text-danger-600 mt-1">{errors.accountId.message}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Amount</label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0.01"
                    {...register('amount', { valueAsNumber: true })}
                    placeholder="0.00"
                  />
                  {errors.amount && <p className="text-sm text-danger-600 mt-1">{errors.amount.message}</p>}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Currency</label>
                  <Select
                    {...register('currencyCode')}
                    options={[
                      { value: 'INR', label: 'INR - Indian Rupee' },
                      { value: 'USD', label: 'USD - US Dollar' },
                      { value: 'EUR', label: 'EUR - Euro' },
                    ]}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Purpose</label>
                  <Select
                    {...register('purpose')}
                    options={[
                      { value: 'Card authorization', label: 'Card authorization' },
                      { value: 'Cheque clearance', label: 'Cheque clearance' },
                      { value: 'Legal hold', label: 'Legal hold' },
                      { value: 'Escrow deposit', label: 'Escrow deposit' },
                      { value: 'Other', label: 'Other' },
                    ]}
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Authorization Reference (Optional)</label>
                <Input {...register('authReference')} placeholder="Card auth code / Escrow reference" />
              </div>

              <Button type="submit" disabled={loading} className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-lg hover:shadow-xl transition-all duration-200 border-0">
                <Lock className="w-4 h-4" />
                Place Hold
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Unlock className="w-5 h-5 text-success-600" />
              Capture / Release Hold
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="p-4 bg-gray-50 rounded-lg">
              <p className="font-medium mb-2">Capture Hold (Settle)</p>
              <div className="flex gap-2">
                <Input
                  type="text"
                  value={captureHoldId}
                  onChange={(e) => setCaptureHoldId(e.target.value)}
                  placeholder="Hold ID to capture"
                />
                <Button onClick={handleCapture}>
                  <Wallet className="w-4 h-4 mr-2" />
                  Capture
                </Button>
              </div>
            </div>

            <div className="p-4 bg-gray-50 rounded-lg">
              <p className="font-medium mb-2">Release Hold (Void)</p>
              <div className="flex gap-2">
                <Input
                  type="text"
                  value={releaseHoldId}
                  onChange={(e) => setReleaseHoldId(e.target.value)}
                  placeholder="Hold ID to release"
                />
                <Button variant="secondary" onClick={handleRelease}>
                  <Unlock className="w-4 h-4 mr-2" />
                  Release
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}