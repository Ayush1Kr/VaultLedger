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
  const { accounts, loading, fetchAccounts, fetchMyAccounts, createAccount, freeze, unfreeze } = useAccounts();
  const { customers, loading: customersLoading, fetchCustomers } = useCustomers();
  const { user, getCurrentCustomer } = useAuth();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [showCreateModal, setShowCreateModal] = useState(false);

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
    await freeze(id);
  };

  const handleUnfreeze = async (id: number) => {
    await unfreeze(id);
  };

  const onSubmit = async (data: CreateAccountForm) => {
    const result = await createAccount(data);
    if (result.success) {
      setShowCreateModal(false);
      reset();
    }
  };

  const handleOpenCreateModal = () => {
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

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{isCustomer ? 'My Accounts' : 'Account Management'}</h1>
          <p className="text-gray-500 mt-1">{isCustomer ? 'View your accounts and balances' : 'Manage accounts, balances, and statuses'}</p>
        </div>
        {!isCustomer && (
          <Button onClick={() => setShowCreateModal(true)} className="bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-lg hover:shadow-xl transition-all duration-200 border-0">
            <Plus className="w-4 h-4 mr-2" />
            Create Account
          </Button>
        )}
      </div>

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
          <CardTitle>{isCustomer ? 'Your Accounts' : 'All Accounts'}</CardTitle>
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
                  <TableRow key={account.id} className="border-b border-gray-100 hover:bg-gray-50">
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
                          {account.status === 'Active' ? (
                            <Button variant="danger" size="sm" onClick={() => handleFreeze(account.id)}>
                              Freeze
                            </Button>
                          ) : (
                            <Button variant="outline" size="sm" onClick={() => handleUnfreeze(account.id)}>
                              Unfreeze
                            </Button>
                          )}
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
            {/* Customer field - auto-filled for customers, dropdown for staff */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Customer</label>
              {isCustomer && (
                <>
                  <Input
                    value={user?.customerCode || 'Your Account'}
                    disabled
                    className="bg-gray-50 cursor-not-allowed"
                  />
                  <input type="hidden" {...register('customerId', { valueAsNumber: true })} defaultValue={customerId} />
                  <p className="mt-1 text-sm text-gray-500">Account will be created under your profile: {user?.email}</p>
                </>
              )}
              {!isCustomer && (
                <>
                  <Select
                    {...register('customerId', { valueAsNumber: true })}
                    options={customers.map(c => ({ value: String(c.id), label: `${c.customerCode} - ${c.firstName} ${c.lastName} (${c.email})` }))}
                    placeholder="Select customer"
                  />
                  {errors.customerId && <p className="text-sm text-danger-600 mt-1">{errors.customerId.message}</p>}
                </>
              )}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Currency</label>
                <Select
                  {...register('currencyCode')}
                  options={currencyOptions}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Account Type</label>
                <Select
                  {...register('accountType')}
                  options={accountTypeOptions}
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Minimum Balance (Optional)</label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  {...register('minimumBalance', { valueAsNumber: true })}
                  placeholder="0.00"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Daily Debit Limit (Optional)</label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  {...register('dailyDebitLimit', { valueAsNumber: true })}
                  placeholder="0.00"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Overdraft Limit (Optional)</label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  {...register('overdraftLimit', { valueAsNumber: true })}
                  placeholder="0.00"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-4 border-t">
              <Button type="button" variant="outline" onClick={() => setShowCreateModal(false)}>Cancel</Button>
              <Button type="submit" disabled={loading} className="bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-lg hover:shadow-xl transition-all duration-200 border-0">Create Account</Button>
            </div>
          </form>
        </Modal>
        </>
      )}
    </div>
  );
}
