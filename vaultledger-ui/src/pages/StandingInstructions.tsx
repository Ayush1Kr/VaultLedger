import { useCallback, useEffect, useMemo, useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Alert } from '@/components/ui/Alert';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { Calendar, RotateCcw, DollarSign, CreditCard, Settings, Clock, CheckCircle, XCircle, Loader2, Plus, Ban } from 'lucide-react';
import { formatCurrency, formatDate } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import { accountApi, standingInstructionApi } from '@/services/api';
import type { Account, AccountVerificationResponse, StandingInstruction } from '@/types';

export function StandingInstructions() {
  const { user, hasPermission } = useAuth();
  const isCustomer = user?.type === 'Customer';
  const canExecute = !isCustomer && hasPermission('standing_instructions.execute');

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [instructions, setInstructions] = useState<StandingInstruction[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [sourceAccountId, setSourceAccountId] = useState('');
  const [destinationNumber, setDestinationNumber] = useState('');
  const [destinationVerification, setDestinationVerification] = useState<
    | { status: 'idle' }
    | { status: 'checking' }
    | { status: 'verified'; account: AccountVerificationResponse }
    | { status: 'unverified'; message: string }
  >({ status: 'idle' });
  const [amount, setAmount] = useState('');
  const [frequency, setFrequency] = useState('Monthly');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState('');
  const [maxRetries, setMaxRetries] = useState('3');
  const [purpose, setPurpose] = useState('');

  const loadAccounts = useCallback(async () => {
    try {
      const data = isCustomer ? await accountApi.getMyAccounts() : await accountApi.getAll();
      setAccounts((data || []) as Account[]);
    } catch (err: any) {
      setError(err?.response?.data?.error || err?.message || 'Failed to load accounts');
    }
  }, [isCustomer]);

  const loadInstructions = useCallback(async () => {
    setLoading(true);
    try {
      const data = await standingInstructionApi.getAll();
      setInstructions((data || []) as StandingInstruction[]);
    } catch (err: any) {
      setError(err?.response?.data?.error || err?.message || 'Failed to load standing instructions');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAccounts();
    loadInstructions();
  }, [loadAccounts, loadInstructions]);

  useEffect(() => {
    const accountNumber = destinationNumber.trim();
    if (!accountNumber) {
      setDestinationVerification({ status: 'idle' });
      return;
    }
    setDestinationVerification({ status: 'checking' });
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const result = await accountApi.verifyByNumber(accountNumber);
        if (cancelled) return;
        if (result.verified && result.accountId) {
          setDestinationVerification({ status: 'verified', account: result });
        } else {
          setDestinationVerification({
            status: 'unverified',
            message: result.message || `Account is ${result.status || 'not active'}`,
          });
        }
      } catch (err: any) {
        if (cancelled) return;
        setDestinationVerification({
          status: 'unverified',
          message: err?.response?.data?.error || err?.response?.data?.message || 'Could not verify account number',
        });
      }
    }, 500);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [destinationNumber]);

  const selectedSource = accounts.find((account) => String(account.id) === sourceAccountId);
  const verifiedDestination = destinationVerification.status === 'verified'
    ? destinationVerification.account
    : null;
  const isSameAccount = !!verifiedDestination?.accountId && verifiedDestination.accountId === Number(sourceAccountId);

  useEffect(() => {
    if (selectedSource?.currency) {
      // currency is derived from the selected source account
    }
  }, [selectedSource?.currency]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    if (!sourceAccountId) {
      setError('Select a source account.');
      return;
    }
    if (!verifiedDestination?.accountId || isSameAccount) {
      setError(isSameAccount
        ? 'Destination account must be different from the source account.'
        : 'Enter and verify a valid destination account number.');
      return;
    }
    if (!selectedSource?.currency) {
      setError('Source account currency is unavailable.');
      return;
    }
    if (!amount || Number(amount) <= 0) {
      setError('Enter an amount greater than zero.');
      return;
    }
    if (endDate && endDate < startDate) {
      setError('End date must be on or after the start date.');
      return;
    }
    setSaving(true);
    try {
      const result = await standingInstructionApi.create({
        sourceAccountId: Number(sourceAccountId),
        destinationAccountId: verifiedDestination.accountId,
        amount: Number(amount),
        currencyCode: selectedSource.currency,
        frequency,
        startDate,
        endDate: endDate || undefined,
        maxRetries: Number(maxRetries) || 3,
        purpose: purpose.trim() || undefined,
      });
      setMessage(`Standing instruction created (${result?.referenceNumber || 'saved'}).`);
      setDestinationNumber('');
      setDestinationVerification({ status: 'idle' });
      setAmount('');
      setPurpose('');
      setEndDate('');
      await loadInstructions();
    } catch (err: any) {
      setError(err?.response?.data?.error || err?.response?.data?.message || err?.message || 'Failed to create standing instruction');
    } finally {
      setSaving(false);
    }
  };

  const handleCancelInstruction = async (id: number) => {
    setError('');
    setMessage('');
    try {
      await standingInstructionApi.cancel(id);
      setMessage('Standing instruction cancelled.');
      await loadInstructions();
    } catch (err: any) {
      setError(err?.response?.data?.error || err?.message || 'Failed to cancel standing instruction');
    }
  };

  const handleProcessDue = async () => {
    if (!canExecute) return;
    setError('');
    setMessage('');
    setProcessing(true);
    try {
      const result = await standingInstructionApi.processDue();
      setMessage(result?.message || 'Due standing instructions processed successfully.');
      await loadInstructions();
    } catch (err: any) {
      setError(err?.response?.data?.error || err?.message || 'Failed to process standing instructions');
    } finally {
      setProcessing(false);
    }
  };

  const accountOptions = useMemo(() => accounts
    .filter((account) => account.status === 'Active')
    .map((account) => ({
      value: String(account.id),
      label: `${account.accountNumber} - ${account.accountType} (Avail: ${formatCurrency(account.availableBalance, account.currency)})`,
    })), [accounts]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Standing Instructions &amp; Automation</h1>
          <p className="text-gray-500 mt-1">Scheduled transfers, interest accrual, and fee posting</p>
        </div>
        {canExecute && (
          <Button variant="primary" onClick={handleProcessDue} disabled={processing}>
            {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Clock className="w-4 h-4" />}
            {processing ? 'Processing...' : 'Process Due Instructions Now'}
          </Button>
        )}
      </div>

      {error && <Alert variant="danger">{error}</Alert>}
      {message && <Alert variant="success">{message}</Alert>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-primary-600" />
                Recurring Transfers / SIPs
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreate} className="space-y-4">
                <p className="text-sm text-gray-600">Scheduled daily, weekly, or monthly transfers with retry logic on insufficient funds and automatic expiry dates.</p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Source Account</label>
                    <Select
                      value={sourceAccountId}
                      onChange={(e) => setSourceAccountId(e.target.value)}
                      options={accountOptions}
                      placeholder="Select source account"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Destination Account Number</label>
                    <input
                      type="text"
                      value={destinationNumber}
                      onChange={(e) => setDestinationNumber(e.target.value)}
                      placeholder="Enter destination account number"
                      autoComplete="off"
                      spellCheck={false}
                      className="w-full font-mono px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    />
                    {destinationVerification.status === 'checking' && (
                      <p className="mt-1.5 flex items-center gap-1.5 text-sm text-primary-600">
                        <Loader2 className="w-4 h-4 animate-spin" /> Verifying account...
                      </p>
                    )}
                    {destinationVerification.status === 'verified' && verifiedDestination && !isSameAccount && (
                      <p className="mt-1.5 flex items-center gap-1.5 text-sm text-success-700">
                        <CheckCircle className="w-4 h-4" />
                        {verifiedDestination.accountNumber} · {verifiedDestination.customerName || verifiedDestination.customerCode} · {verifiedDestination.currency}
                      </p>
                    )}
                    {destinationVerification.status === 'verified' && isSameAccount && (
                      <p className="mt-1.5 flex items-center gap-1.5 text-sm text-danger-600">
                        <XCircle className="w-4 h-4" /> Destination must be different from the source account.
                      </p>
                    )}
                    {destinationVerification.status === 'unverified' && (
                      <p className="mt-1.5 flex items-center gap-1.5 text-sm text-danger-600">
                        <XCircle className="w-4 h-4" /> {destinationVerification.message}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Amount</label>
                    <Input type="number" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Currency</label>
                    <Input value={selectedSource?.currency || '—'} readOnly />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Frequency</label>
                    <Select
                      value={frequency}
                      onChange={(e) => setFrequency(e.target.value)}
                      options={[
                        { value: 'Daily', label: 'Daily' },
                        { value: 'Weekly', label: 'Weekly' },
                        { value: 'Monthly', label: 'Monthly' },
                      ]}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Start Date</label>
                    <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">End Date (Optional)</label>
                    <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Max Retries</label>
                    <Input type="number" min="1" max="10" value={maxRetries} onChange={(e) => setMaxRetries(e.target.value)} />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Purpose</label>
                  <Input value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder="e.g. SIP, EMI, Rent" />
                </div>

                <Button type="submit" variant="primary" disabled={saving}>
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  {saving ? 'Creating...' : 'Create Instruction'}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-primary-600" />
                Instructions
              </CardTitle>
              <Button variant="outline" size="sm" onClick={loadInstructions} disabled={loading}>
                <RotateCcw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Reference</TableHead>
                      <TableHead>Source</TableHead>
                      <TableHead>Destination</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Frequency</TableHead>
                      <TableHead>Next Run</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {instructions.map((instruction) => (
                      <TableRow key={instruction.id} className="border-b border-gray-100 hover:bg-gray-50">
                        <TableCell className="font-mono text-xs">{instruction.referenceNumber}</TableCell>
                        <TableCell className="font-mono text-xs">{instruction.sourceAccountNumber}</TableCell>
                        <TableCell className="font-mono text-xs">{instruction.destinationAccountNumber || (instruction.destinationAccountId ? `#${instruction.destinationAccountId}` : '—')}</TableCell>
                        <TableCell className="text-right font-mono">{formatCurrency(instruction.amount, instruction.currencyCode)}</TableCell>
                        <TableCell>{instruction.frequency}</TableCell>
                        <TableCell className="text-sm text-gray-500">{instruction.nextExecutionAt ? formatDate(instruction.nextExecutionAt) : '—'}</TableCell>
                        <TableCell>
                          <Badge variant={instruction.isActive ? 'success' : 'default'}>
                            {instruction.isActive ? 'Active' : 'Cancelled'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          {instruction.isActive ? (
                            <Button size="sm" variant="danger" onClick={() => handleCancelInstruction(instruction.id)}>
                              <Ban className="w-4 h-4" />
                              Cancel
                            </Button>
                          ) : (
                            <span className="text-sm text-gray-400">—</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                    {instructions.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center text-gray-500 py-8">
                          {loading ? 'Loading standing instructions...' : 'No standing instructions yet. Create one above.'}
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="w-5 h-5 text-primary-600" />
                EOD Automation
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-gray-600">
              <p>Automation jobs are executed by staff from the EOD &amp; Reconciliation page or with the process button above.</p>
              <div className="flex items-start gap-2">
                <DollarSign className="w-4 h-4 text-primary-600 mt-0.5" />
                <span>Monthly maintenance fees and penalties</span>
              </div>
              <div className="flex items-start gap-2">
                <CreditCard className="w-4 h-4 text-success-600 mt-0.5" />
                <span>Daily interest accrual and monthly posting</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
