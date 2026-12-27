import { useState, useEffect } from 'react';
import { useAccounts, useCustomers } from '@/hooks/useApi';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Alert } from '@/components/ui/Alert';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Search, Filter, MoreHorizontal, Plus } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { formatCurrency, cn } from '@/lib/utils';

const createAccountSchema = z.object({
  customerId: z.number().min(1, 'Customer is required'),
  currencyCode: z.string().min(1, 'Currency is required'),
  accountType: z.string().min(1, 'Account type is required'),
  minimumBalance: z.number().optional(),
  dailyDebitLimit: z.number().optional(),
  overdraftLimit: z.number().optional(),
});

type CreateAccountForm = z.infer<typeof createAccountSchema>;

export function Accounts() {
  const { accounts, loading, error: accountsError, fetchAccounts, fetchMyAccounts, createAccount, freeze, unfreeze, credit } = useAccounts();
  const { customers, loading: customersLoading, fetchCustomers } = useCustomers();
  const { user, hasPermission } = useAuth();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showCreditModal, setShowCreditModal] = useState(false);
  const [creditAccountId, setCreditAccountId] = useState<number | null>(null);
  const [creditAmount, setCreditAmount] = useState('');
  const [creditCurrency, setCreditCurrency] = useState('INR');
  const [creditDescription, setCreditDescription] = useState('Internal credit / deposit');
  const [creditLoading, setCreditLoading] = useState(false);
  const [creditError, setCreditError] = useState('');
  const [createError, setCreateError] = useState('');
  const [pageFeedback, setPageFeedback] = useState<{ type: 'success' | 'danger'; message: string } | null>(null);

  const isCustomer = user?.type === 'Customer';
  const customerId = user?.id;

  // Fetch data on mount
  useEffect(() => {
    if (isCustomer) {
      fetchMyAccounts();
    } else {
      fetchAccounts();
      fetchCustomers();
    }
  }, [fetchAccounts, fetchMyAccounts, fetchCustomers, isCustomer]);

  const { register, handleSubmit, reset, formState: { errors } } = useForm<CreateAccountForm>({
    resolver: zodResolver(createAccountSchema),
    defaultValues: {
      currencyCode: 'INR',
      accountType: 'Savings',
      customerId: customerId || 0,
    },
  });

  const handleFreeze = async (id: number) => {
    if (!hasPermission('accounts.freeze')) return;
    const account = accounts.find(a => a.id === id);
    setPageFeedback(null);
    try {
      const ok = await freeze(id);
      if (ok) {
        setPageFeedback({ type: 'success', message: `Account ${account?.accountNumber || `#${id}`} frozen successfully.` });
      } else {
        setPageFeedback({ type: 'danger', message: 'Failed to freeze account.' });
      }
    } catch (err: any) {
      setPageFeedback({ type: 'danger', message: err?.response?.data?.error || err?.message || 'Failed to freeze account.' });
    }
  };

  const handleUnfreeze = async (id: number) => {
    if (!hasPermission('accounts.edit')) return;
    const account = accounts.find(a => a.id === id);
    setPageFeedback(null);
    try {
      const ok = await unfreeze(id);
      if (ok) {
        setPageFeedback({ type: 'success', message: `Account ${account?.accountNumber || `#${id}`} reactivated successfully.` });
      } else {
        setPageFeedback({ type: 'danger', message: 'Failed to unfreeze account.' });
      }
    } catch (err: any) {
      setPageFeedback({ type: 'danger', message: err?.response?.data?.error || err?.message || 'Failed to unfreeze account.' });
    }
  };

  const handleOpenCreditModal = (id: number) => {
    if (!hasPermission('accounts.create')) return;
    const account = accounts.find(a => a.id === id);
    setCreditAccountId(id);
    setCreditAmount('');
    setCreditCurrency(account?.currency || 'INR');
    setCreditDescription('Internal credit / deposit');
    setCreditError('');
    setPageFeedback(null);
    setShowCreditModal(true);
  };

  const handleSubmitCredit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!creditAccountId) {
      setCreditError('Select an account to credit.');
      return;
    }
    const parsedAmount = parseFloat(creditAmount);
    if (!creditAmount || Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      setCreditError('Please enter a valid amount greater than zero.');
      return;
    }
    setCreditError('');
    setCreditLoading(true);
    try {
      await credit(creditAccountId, {
        amount: parsedAmount,
        currencyCode: creditCurrency,
        description: creditDescription || 'Staff credit deposit',
      });
      const account = accounts.find(a => a.id === creditAccountId);
      setShowCreditModal(false);
      setCreditAccountId(null);
      setCreditAmount('');
      setCreditCurrency('INR');
      setCreditDescription('Internal credit / deposit');
      await fetchAccounts();
      setPageFeedback({
        type: 'success',
        message: `Credited ${formatCurrency(parsedAmount, creditCurrency)} to ${account?.accountNumber || `account #${creditAccountId}`}.`,
      });
    } catch (err: any) {
      setCreditError(err.response?.data?.error || err.message || 'Failed to credit account');
    } finally {
      setCreditLoading(false);
    }
  };

  const onSubmit = async (data: CreateAccountForm) => {
    if (!hasPermission('accounts.create')) return;
    setCreateError('');
    setPageFeedback(null);
    const result = await createAccount(data) as { success: boolean; account?: any; error?: string };
    if (result.success) {
      setShowCreateModal(false);
      reset();
      setPageFeedback({
        type: 'success',
        message: `Account ${result.account?.accountNumber || ''} created successfully.`,
      });
    } else {
      setCreateError(result.error || 'Account creation failed');
    }
  };

  const handleOpenCreateModal = () => {
    if (!hasPermission('accounts.create')) return;
    setCreateError('');
    setShowCreateModal(true);
  };

  const filteredAccounts = accounts.filter(a =>
    a.accountNumber.toLowerCase().includes(search.toLowerCase()) &&
    (statusFilter === 'all' || a.status === statusFilter) &&
    (typeFilter === 'all' || a.accountType === typeFilter)
  );

  const statusOptions = [
    { value: 'all', label: 'All Status' },
    { value: 'Active', label: 'Active' },
    { value: 'Frozen', label: 'Frozen' },
    { value: 'Dormant', label: 'Dormant' },
    { value: 'Closed', label: 'Closed' },
  ];

  const typeOptions = [
    { value: 'all', label: 'All Types' },
    { value: 'Savings', label: 'Savings' },
    { value: 'Current', label: 'Current' },
    { value: 'Escrow', label: 'Escrow' },
    { value: 'Loan', label: 'Loan' },
    { value: 'InternalGL', label: 'Internal GL' },
  ];

  const accountTypeOptions = [
    { value: 'Savings', label: 'Savings' },
    { value: 'Current', label: 'Current' },
    { value: 'Escrow', label: 'Escrow' },
    { value: 'Loan', label: 'Loan' },
    { value: 'InternalGL', label: 'Internal GL' },
  ];

  const currencyOptions = [
    { value: 'INR', label: 'INR - Indian Rupee' },
    { value: 'USD', label: 'USD - US Dollar' },
    { value: 'EUR', label: 'EUR - Euro' },
  ];

  const creditAccount = accounts.find(a => a.id === creditAccountId);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{isCustomer ? 'My Accounts' : 'Accounts'}</h1>
          <p className="text-gray-500 mt-1">{isCustomer ? 'Your personal banking overview' : 'Manage customer accounts, balances and status'}</p>
        </div>
        <div className="flex gap-2">
          {!isCustomer && hasPermission('accounts.create') && (
            <Button onClick={() => setShowCreateModal(true)} variant="primary">
              <Plus className="w-4 h-4 mr-2" />
              Create Account
            </Button>
          )}
        </div>
      </div>

      {pageFeedback && (
        <Alert variant={pageFeedback.type} dismissible onDismiss={() => setPageFeedback(null)}>
          {pageFeedback.message}
        </Alert>
      )}

      {accountsError && (
        <Alert variant="danger" dismissible>
          {accountsError}
        </Alert>
      )}

      {!isCustomer && (
        <Card className="mb-4">
          <CardHeader className="p-6 border-b border-gray-200">
            <div className="flex flex-wrap gap-4">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <Input
                  type="text"
                  placeholder="Search accounts..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-10"
                />
              </div>
              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                options={statusOptions}
                placeholder="All Status"
              />
              <Select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                options={typeOptions}
                placeholder="All Types"
              />
            </div>
          </CardHeader>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{isCustomer ? 'Your Accounts' : 'Account Management'}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Account Number</TableHead>
                  {!isCustomer && <TableHead>Customer</TableHead>}
                  <TableHead>Type</TableHead>
                  <TableHead>Currency</TableHead>
                  <TableHead className="text-right">Ledger Balance</TableHead>
                  <TableHead className="text-right">Hold Balance</TableHead>
                  <TableHead className="text-right">Available</TableHead>
                  <TableHead>Status</TableHead>
                  {!isCustomer && <TableHead className="text-right">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredAccounts.map((account) => (
                  <TableRow key={account.id ?? account.accountNumber} className="border-b border-gray-100 hover:bg-gray-50">
                    <TableCell><strong>{account.accountNumber}</strong></TableCell>
                    {!isCustomer && <TableCell>{account.customerCode}</TableCell>}
                    <TableCell>
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700">
                        {account.accountType}
                      </span>
                    </TableCell>
                    <TableCell>{account.currency}</TableCell>
                    <TableCell className="text-right font-mono">{formatCurrency(account.ledgerBalance, account.currency)}</TableCell>
                    <TableCell className="text-right font-mono text-warning-600">{formatCurrency(account.holdBalance, account.currency)}</TableCell>
                    <TableCell className="text-right font-mono font-bold text-success-600">{formatCurrency(account.availableBalance, account.currency)}</TableCell>
                    <TableCell>
                      <StatusBadge status={account.status} />
                    </TableCell>
                    {!isCustomer && (
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          {hasPermission('accounts.freeze') && account.status === 'Active' ? (
                            <Button variant="danger" size="sm" onClick={() => handleFreeze(account.id)} disabled={loading}>
                              Freeze
                            </Button>
                          ) : null}
                          {hasPermission('accounts.edit') && account.status !== 'Active' ? (
                            <Button variant="outline" size="sm" onClick={() => handleUnfreeze(account.id)} disabled={loading}>
                              Unfreeze
                            </Button>
                          ) : null}
                          {hasPermission('accounts.create') && account.status === 'Active' ? (
                            <Button variant="primary" size="sm" onClick={() => handleOpenCreditModal(account.id)} disabled={loading}>
                              Credit Balance
                            </Button>
                          ) : null}
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
                {filteredAccounts.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={isCustomer ? 8 : 9} className="text-center text-gray-500 py-8">No accounts found.</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {!isCustomer && (
        <>
        {/* Create Account Modal */}
        <Modal
          open={showCreateModal}
          onClose={() => setShowCreateModal(false)}
          title="Create New Account"
          size="md"
        >
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {createError && (
              <Alert variant="danger" dismissible onDismiss={() => setCreateError('')}>
                {createError}
              </Alert>
            )}
            {/* Customer field - auto-filled for customers, dropdown for staff */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Customer</label>
                <Select
                  {...register('customerId', { valueAsNumber: true })}
                  disabled={isCustomer}
                  options={customers.map(c => ({ value: String(c.id), label: `${c.customerCode} - ${c.firstName} ${c.lastName}` }))}
                />
                {errors.customerId && <p className="text-sm text-danger-600 mt-1">{errors.customerId.message}</p>}
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Currency</label>
                <Select
                  {...register('currencyCode')}
                  options={currencyOptions}
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Account Type</label>
                <Select
                  {...register('accountType')}
                  options={accountTypeOptions}
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Minimum Balance</label>
                <Input type="number" {...register('minimumBalance', { setValueAs: (v) => (v === '' || v === null || v === undefined || Number.isNaN(Number(v)) ? undefined : Number(v)) })} placeholder="0" />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Daily Debit Limit</label>
                <Input type="number" {...register('dailyDebitLimit', { setValueAs: (v) => (v === '' || v === null || v === undefined || Number.isNaN(Number(v)) ? undefined : Number(v)) })} placeholder="0" />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Overdraft Limit</label>
                <Input type="number" {...register('overdraftLimit', { setValueAs: (v) => (v === '' || v === null || v === undefined || Number.isNaN(Number(v)) ? undefined : Number(v)) })} placeholder="0" />
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-4 border-t">
              <Button type="button" variant="outline" onClick={() => setShowCreateModal(false)}>Cancel</Button>
              <Button
                type="submit"
                disabled={loading}
                variant="primary"
                className="cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
              >
                Create Account
              </Button>
            </div>
          </form>
        </Modal>

        {/* Credit Balance Modal */}
        <Modal
          open={showCreditModal}
          onClose={() => { setShowCreditModal(false); setCreditAccountId(null); }}
          title="Credit Account Balance"
          size="md"
        >
          <form onSubmit={handleSubmitCredit} className="space-y-4">
            {creditError && <Alert variant="danger">{creditError}</Alert>}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Account Number</label>
              <Input
                type="text"
                readOnly
                value={creditAccount ? `${creditAccount.accountNumber} (${creditAccount.customerCode || creditAccount.accountType})` : creditAccountId ? `Account #${creditAccountId}` : ''}
                className="w-full font-mono bg-gray-50"
              />
              {creditAccount && (
                <p className="text-xs text-gray-500">
                  Current balance: {formatCurrency(creditAccount.ledgerBalance, creditAccount.currency)} · Status: {creditAccount.status}
                </p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Amount</label>
                <Input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={creditAmount}
                  onChange={(e) => setCreditAmount(e.target.value)}
                  className="w-full"
                  placeholder="0.00"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Currency</label>
                <Select
                  value={creditCurrency}
                  onChange={(e) => setCreditCurrency(e.target.value)}
                  options={currencyOptions}
                />
              </div>
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
              <Input
                type="text"
                value={creditDescription}
                onChange={(e) => setCreditDescription(e.target.value)}
                className="w-full"
                placeholder="Internal credit / deposit"
              />
            </div>
            <div className="flex justify-end gap-3 pt-4 border-t">
              <Button type="button" variant="outline" onClick={() => { setShowCreditModal(false); setCreditAccountId(null); setCreditAmount(''); setCreditCurrency('INR'); setCreditDescription('Internal credit / deposit'); setCreditError(''); }}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={creditLoading}
                variant="primary"
                className="cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {creditLoading ? 'Crediting...' : 'Credit Balance'}
              </Button>
            </div>
          </form>
        </Modal>
        </>
      )}
    </div>
  );
}
