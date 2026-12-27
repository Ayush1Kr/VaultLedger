import { useState, useEffect } from 'react';
import { useCustomers } from '@/hooks/useApi';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Alert } from '@/components/ui/Alert';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/Modal';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, Search, Filter, MoreHorizontal, Edit, Eye, Trash2 } from 'lucide-react';
import { customerApi } from '@/services/api';
import { formatCurrency, formatDate } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';

const onboardSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  email: z.string().email('Invalid email address'),
  panNumber: z.string().min(1, 'PAN/Tax ID is required'),
  aadhaarNumber: z.string().optional(),
  phoneNumber: z.string().optional(),
});

type OnboardForm = z.infer<typeof onboardSchema>;

export function Customers() {
  const { customers, loading, fetchCustomers, onboard, update, updateKyc } = useCustomers();
  const { user, hasPermission } = useAuth();
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<import('@/types').Customer | null>(null);
  const [kycStatus, setKycStatus] = useState<'Verified' | 'Frozen'>('Verified');
  const [onboardError, setOnboardError] = useState('');
  const [onboardSuccess, setOnboardSuccess] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: number; name: string } | null>(null);
  const [viewCustomer, setViewCustomer] = useState<import('@/types').Customer | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  // Fetch customers on mount
  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  const { register, handleSubmit, reset, formState: { errors } } = useForm<OnboardForm>({
    resolver: zodResolver(onboardSchema),
  });

  const filteredCustomers = customers.filter(c =>
    c.customerCode.toLowerCase().includes(search.toLowerCase()) ||
    c.firstName.toLowerCase().includes(search.toLowerCase()) ||
    c.lastName.toLowerCase().includes(search.toLowerCase()) ||
    c.email.toLowerCase().includes(search.toLowerCase()) ||
    c.panNumber.toLowerCase().includes(search.toLowerCase())
  );

  const handleOnboard = async (data: OnboardForm) => {
    setOnboardError('');
    setOnboardSuccess('');
    setErrorMessage('');
    const result = editingCustomer
      ? await update(editingCustomer.id, data)
      : await onboard(data);
    if (result?.success) {
      setOnboardSuccess(editingCustomer ? 'Customer updated successfully!' : 'Customer onboarded successfully!');
      setShowModal(false);
      setEditingCustomer(null);
      reset();
      await fetchCustomers();
    } else {
      setOnboardError(result?.error || (editingCustomer ? 'Update failed' : 'Onboarding failed'));
    }
  };

  const handleEditCustomer = (customer: import('@/types').Customer) => {
    setOnboardError('');
    setOnboardSuccess('');
    setErrorMessage('');
    setEditingCustomer(customer);
    reset({
      firstName: customer.firstName,
      lastName: customer.lastName,
      email: customer.email,
      panNumber: customer.panNumber,
      aadhaarNumber: customer.aadhaarNumber || '',
      phoneNumber: customer.phoneNumber || '',
    });
    setShowModal(true);
  };

  const handleKycUpdate = async (customer: import('@/types').Customer) => {
    if (!hasPermission('customers.kyc_update')) return;
    const nextStatus: 'Verified' | 'Frozen' = customer.kycStatus === 'Verified' ? 'Frozen' : 'Verified';
    setErrorMessage('');
    setOnboardError('');
    setOnboardSuccess('');
    const result = await updateKyc(customer.id, nextStatus);
    if (result?.success) {
      setOnboardSuccess(`KYC status for ${customer.firstName} ${customer.lastName} updated to ${nextStatus}.`);
    } else {
      setErrorMessage(result?.error || 'Failed to update KYC status.');
    }
  };

  const handleViewCustomer = (customer: import('@/types').Customer) => {
    setViewCustomer(customer);
  };

  const handleDeleteCustomer = async (id: number) => {
    setErrorMessage('');
    setOnboardSuccess('');
    try {
      await customerApi.delete(id);
      setDeleteConfirm(null);
      setOnboardSuccess('Customer deleted successfully.');
      await fetchCustomers();
    } catch (err: any) {
      setDeleteConfirm(null);
      setErrorMessage(err.response?.data?.error || err.response?.data?.message || err.message || 'Failed to delete customer');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Customer Management</h1>
        {hasPermission('customers.create') && (
          <Button onClick={() => { setEditingCustomer(null); setOnboardError(''); setErrorMessage(''); setOnboardSuccess(''); setShowModal(true); reset(); }} variant="primary">
            <Plus className="w-4 h-4 mr-2" />
            Onboard Customer
          </Button>
        )}
      </div>

      {onboardError && !showModal && <Alert variant="danger" className="mb-4" dismissible onDismiss={() => setOnboardError('')}>{onboardError}</Alert>}
      {onboardSuccess && <Alert variant="success" className="mb-4">{onboardSuccess}</Alert>}
      {errorMessage && <Alert variant="danger" className="mb-4">{errorMessage}</Alert>}

      <Card className="mb-4">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Search &amp; Filters</CardTitle>
            <div className="relative max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <Input
                type="text"
                placeholder="Search customers..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>
        </CardHeader>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>All Customers</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Customer Code</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>PAN</TableHead>
                  <TableHead>KYC Status</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredCustomers.map((customer) => (
                  <TableRow key={customer.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <TableCell><strong>{customer.customerCode}</strong></TableCell>
                    <TableCell>{customer.firstName} {customer.lastName}</TableCell>
                    <TableCell>{customer.email}</TableCell>
                    <TableCell><code className="text-xs">{customer.panNumber}</code></TableCell>
                    <TableCell>
                      <span
                        className={hasPermission('customers.kyc_update') ? 'cursor-pointer' : ''}
                        title={hasPermission('customers.kyc_update') ? 'Click to toggle KYC status (Verified / Frozen)' : undefined}
                        onClick={() => handleKycUpdate(customer)}
                      >
                        <Badge
                          variant={customer.kycStatus === 'Verified' ? 'success' : customer.kycStatus === 'Frozen' ? 'danger' : 'warning'}
                        >
                          {customer.kycStatus}
                        </Badge>
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge variant={customer.isActive ? 'success' : 'default'}>
                        {customer.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        {hasPermission('customers.edit') && (
                          <Button variant="outline" size="sm" onClick={() => handleEditCustomer(customer)} className="cursor-pointer">
                            <Edit className="w-4 h-4" />
                          </Button>
                        )}
                        {hasPermission('customers.view') && (
                          <Button variant="outline" size="sm" onClick={() => handleViewCustomer(customer)} title="View Details" className="cursor-pointer">
                            <Eye className="w-4 h-4" />
                          </Button>
                        )}
                        {hasPermission('customers.delete') && (
                          <Button variant="danger" size="sm" onClick={() => setDeleteConfirm({ id: customer.id, name: `${customer.firstName} ${customer.lastName}` })} title="Delete Customer">
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {filteredCustomers.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-gray-500 py-8">No customers found.</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Onboard/Edit Customer Modal */}
      <Modal
        open={showModal}
        onClose={() => { setShowModal(false); setEditingCustomer(null); reset(); }}
        title={editingCustomer ? 'Edit Customer' : 'Onboard New Customer'}
        size="md"
      >
        <form onSubmit={handleSubmit(handleOnboard)} className="space-y-4">
          {onboardError && <Alert variant="danger" dismissible onDismiss={() => setOnboardError('')}>{onboardError}</Alert>}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">First Name</label>
              <Input {...register('firstName')} placeholder="John" />
              {errors.firstName && <p className="text-sm text-danger-600 mt-1">{errors.firstName.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Last Name</label>
              <Input {...register('lastName')} placeholder="Doe" />
              {errors.lastName && <p className="text-sm text-danger-600 mt-1">{errors.lastName.message}</p>}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
            <Input type="email" {...register('email')} placeholder="john.doe@example.com" />
            {errors.email && <p className="text-sm text-danger-600 mt-1">{errors.email.message}</p>}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">PAN / Tax ID</label>
              <Input {...register('panNumber')} placeholder="ABCDE1234F" />
              {errors.panNumber && <p className="text-sm text-danger-600 mt-1">{errors.panNumber.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Aadhaar (Optional)</label>
              <Input {...register('aadhaarNumber')} placeholder="1234 5678 9012" />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Phone (Optional)</label>
            <Input type="tel" {...register('phoneNumber')} placeholder="+91 98765 43210" />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t">
            <Button type="button" variant="outline" onClick={() => { setShowModal(false); setEditingCustomer(null); reset(); }}>Cancel</Button>
            <Button
              type="submit"
              disabled={loading}
              variant="primary"
              className="cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
            >
              {editingCustomer ? 'Update' : 'Onboard Customer'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* View Customer Details Modal */}
      <Modal
        open={viewCustomer !== null}
        onClose={() => setViewCustomer(null)}
        title="Customer Details"
        size="md"
      >
        <CardContent className="space-y-4">
          {viewCustomer && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-gray-500">Customer Code</p>
                <p className="text-sm font-medium text-gray-900">{viewCustomer.customerCode}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Name</p>
                <p className="text-sm font-medium text-gray-900">{viewCustomer.firstName} {viewCustomer.lastName}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Email</p>
                <p className="text-sm font-medium text-gray-900">{viewCustomer.email}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">PAN / Tax ID</p>
                <p className="text-sm font-medium text-gray-900">{viewCustomer.panNumber}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Aadhaar</p>
                <p className="text-sm font-medium text-gray-900">{viewCustomer.aadhaarNumber || 'Not provided'}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Phone</p>
                <p className="text-sm font-medium text-gray-900">{viewCustomer.phoneNumber || 'Not provided'}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">KYC Status</p>
                <Badge variant={viewCustomer.kycStatus === 'Verified' ? 'success' : viewCustomer.kycStatus === 'Frozen' ? 'danger' : 'warning'}>{viewCustomer.kycStatus}</Badge>
              </div>
              <div>
                <p className="text-sm text-gray-500">Status</p>
                <Badge variant={viewCustomer.isActive ? 'success' : 'default'}>{viewCustomer.isActive ? 'Active' : 'Inactive'}</Badge>
              </div>
              <div>
                <p className="text-sm text-gray-500">Created At</p>
                <p className="text-sm font-medium text-gray-900">{viewCustomer.createdAt}</p>
              </div>
            </div>
          )}
        </CardContent>
      </Modal>

      {/* Delete Confirm Dialog */}
      <ConfirmDialog
        open={deleteConfirm !== null}
        onClose={() => setDeleteConfirm(null)}
        onConfirm={() => deleteConfirm && handleDeleteCustomer(deleteConfirm.id)}
        title="Delete Customer"
        message={`Are you sure you want to delete "${deleteConfirm?.name}"? This action cannot be undone.`}
        confirmText="Delete"
        cancelText="Cancel"
        variant="danger"
      />

    </div>
  );
}