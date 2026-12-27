import { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Alert } from '@/components/ui/Alert';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, User, PlusCircle, Edit2, Trash2, Shield, Eye, EyeOff } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import { staffApi } from '@/services/api';

const ROLE_DISPLAY_NAMES: Record<string, string> = {
  SuperAdmin: 'Super Admin',
  Admin: 'Admin',
  Teller: 'Teller / Operations',
  ComplianceOfficer: 'Compliance Officer',
  Auditor: 'Auditor',
  Support: 'Support',
  Custom: 'Custom',
};

interface StaffMember {
  id: number;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  fullName: string;
  role: string | null;
  roleValue: number | null;
  customPermissions: string | null;
  isActive: boolean;
  isEmailVerified: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  permissions: string[];
}

interface PermissionItem {
  id: string;
  name: string;
  category: string;
}

interface StaffRoleOption {
  role: string;
  roleValue: number;
  permissions: string[];
  permissionCount: number;
}

const staffSchema = z.object({
  username: z.string().min(3, 'Username must be at least 3 characters'),
  email: z.string().email('Invalid email address'),
  password: z.union([z.literal(''), z.string().min(8, 'Password must be at least 8 characters')]).optional(),
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  role: z.string().optional().or(z.literal('')),
  customPermissions: z.string().optional().or(z.literal('')),
});

type StaffForm = z.infer<typeof staffSchema>;

export function StaffManagement() {
  const { user, hasPermission } = useAuth();
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [staffRoles, setStaffRoles] = useState<StaffRoleOption[]>([]);
  const [allPermissions, setAllPermissions] = useState<PermissionItem[]>([]);
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);
  const [showPassword, setShowPassword] = useState(false);
  const { register, handleSubmit, formState: { errors }, reset, watch } = useForm<StaffForm>({ resolver: zodResolver(staffSchema) });
  const selectedRole = watch('role', '');

  const roleOptions = [
    { value: '', label: 'Support (default)' },
    ...staffRoles.map(r => ({ value: r.role, label: `${ROLE_DISPLAY_NAMES[r.role] || r.role} (${r.permissionCount} permissions)` }))
  ];

  useEffect(() => {
    fetchStaff();
    fetchRoles();
    fetchPermissions();
  }, []);

  const fetchStaff = async () => {
    try {
      const data = await staffApi.getAll();
      setStaff(data);
    } catch (err: any) {
      setError(err?.response?.data?.error || err?.message || 'Failed to fetch staff');
    }
  };

  const fetchRoles = async () => {
    try {
      const data = await staffApi.getRoles();
      setStaffRoles(data);
    } catch (err) {
      console.error('Failed to fetch roles:', err);
    }
  };

  const fetchPermissions = async () => {
    try {
      const data = await staffApi.getPermissions();
      setAllPermissions(data);
    } catch (err) {
      console.error('Failed to fetch permissions:', err);
    }
  };

  const handlePermissionToggle = (permissionId: string) => {
    setSelectedPermissions(prev =>
      prev.includes(permissionId)
        ? prev.filter(p => p !== permissionId)
        : [...prev, permissionId]
    );
  };

  const isPermissionSelected = (permissionId: string) => {
    return selectedPermissions.includes(permissionId);
  };

  const handleSubmitStaff = async (formData: StaffForm) => {
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      if (!editingStaff && (!formData.password || formData.password.length < 8)) {
        setError('Password is required and must be at least 8 characters');
        setLoading(false);
        return;
      }

      const payload: Record<string, unknown> = {
        username: formData.username.trim(),
        email: formData.email.trim(),
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        role: formData.role || null,
      };

      if (formData.password) {
        payload.password = formData.password;
      }

      if (formData.role === 'Custom') {
        payload.customPermissions = selectedPermissions.length > 0 ? selectedPermissions.join(',') : null;
      } else {
        payload.customPermissions = null;
      }

      console.log('Submitting staff data:', payload);

      const isEditing = !!editingStaff;

      try {
        if (isEditing) {
          const updateData: any = {
            firstName: formData.firstName.trim(),
            lastName: formData.lastName.trim(),
            email: formData.email.trim(),
            role: formData.role || undefined,
            customPermissions: formData.role === 'Custom' ? (selectedPermissions.length > 0 ? selectedPermissions.join(',') : undefined) : undefined,
            isActive: editingStaff.isActive,
          };
          if (formData.password) {
            updateData.password = formData.password;
          }
          await staffApi.update(editingStaff.id, updateData);
        } else {
          await staffApi.create({
            username: formData.username.trim(),
            email: formData.email.trim(),
            password: formData.password || '',
            firstName: formData.firstName.trim(),
            lastName: formData.lastName.trim(),
            role: formData.role || undefined,
            customPermissions: formData.role === 'Custom' && selectedPermissions.length > 0 ? selectedPermissions.join(',') : undefined,
          });
        }
      } catch (err: any) {
        setError(err.response?.data?.error || err.message || 'Failed to save staff');
        setLoading(false);
        return;
      }

      setSuccess(isEditing ? 'Staff member updated successfully!' : 'Staff member created successfully!');
      setShowModal(false);
      setEditingStaff(null);
      reset();
      setSelectedPermissions([]);
      await fetchStaff();
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: number) => {
    setError('');
    setSuccess('');
    try {
      await staffApi.delete(id);
      setSuccess('Staff member deleted successfully');
      await fetchStaff();
    } catch (err: any) {
      setError(err.response?.data?.error || err.response?.data?.message || err.message || 'Failed to delete staff');
    }
  };

  const openCreateModal = () => {
    setEditingStaff(null);
    setSelectedPermissions([]);
    setError('');
    setSuccess('');
    reset({
      username: '',
      email: '',
      firstName: '',
      lastName: '',
      password: '',
      role: '',
      customPermissions: '',
    });
    setShowModal(true);
  };

  const handleEdit = (staffMember: StaffMember) => {
    setEditingStaff(staffMember);
    setSelectedPermissions(staffMember.role === 'Custom' ? (staffMember.permissions || []) : []);
    setError('');
    setSuccess('');
    // Mount modal first, then reset form to avoid "form not connected" error
    setShowModal(true);
    setTimeout(() => {
      reset({
        username: staffMember.username,
        email: staffMember.email,
        firstName: staffMember.firstName,
        lastName: staffMember.lastName,
        password: '',
        role: staffMember.role || '',
        customPermissions: staffMember.customPermissions || '',
      });
    }, 0);
  };

  const handleDeleteClick = (id: number) => {
    if (confirm('Are you sure you want to delete this staff member?')) {
      handleDelete(id);
    }
  };

  const getRoleDisplayName = (role: string | null | undefined): string => {
    if (!role) return 'No Role';
    return ROLE_DISPLAY_NAMES[role] || role;
  };

  const getPermissionBadgeColor = (permission: string) => {
    if (permission.startsWith('customers')) return 'bg-blue-100 text-blue-700';
    if (permission.startsWith('accounts')) return 'bg-green-100 text-green-700';
    if (permission.startsWith('transfers')) return 'bg-purple-100 text-purple-700';
    if (permission.startsWith('holds')) return 'bg-amber-100 text-amber-700';
    if (permission.startsWith('fraud')) return 'bg-red-100 text-red-700';
    if (permission.startsWith('audit')) return 'bg-gray-100 text-gray-700';
    if (permission.startsWith('staff')) return 'bg-purple-100 text-purple-700';
    if (permission.startsWith('eod')) return 'bg-indigo-100 text-indigo-700';
    return 'bg-gray-100 text-gray-700';
  };

  const getPermissionShortName = (permission: string) => {
    const parts = permission.split('.');
    return parts[parts.length - 1].replace(/_/g, ' ');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Staff Management</h1>
          <p className="text-gray-600">Manage staff members, roles, and permissions</p>
        </div>
        {hasPermission('staff.manage') && (
          <Button onClick={openCreateModal} variant="primary">
            <PlusCircle className="w-4 h-4 mr-2" />
            Add Staff Member
          </Button>
        )}
      </div>

      {error && !showModal && <Alert variant="danger" className="mb-4" dismissible onDismiss={() => setError('')}>{error}</Alert>}
      {success && <Alert variant="success" className="mb-4" dismissible onDismiss={() => setSuccess('')}>{success}</Alert>}

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Username</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Full Name</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Permissions</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {staff.map((staffMember) => (
            <TableRow key={staffMember.id} className="border-b border-gray-100 hover:bg-gray-50">
              <td className="p-3"><strong>{staffMember.username}</strong></td>
              <td className="p-3">{staffMember.email}</td>
              <td className="p-3">{staffMember.fullName}</td>
              <td className="p-3">
                <Badge variant={staffMember.role ? 'success' : 'info'} size="sm">
                  {staffMember.role ? getRoleDisplayName(staffMember.role) : 'No Role'}
                </Badge>
              </td>
              <td className="p-3">
                <div className="flex flex-wrap gap-2">
                  {staffMember.permissions.slice(0, 5).map((perm) => (
                    <Badge key={perm} variant="info" size="sm" className={getPermissionBadgeColor(perm)}>
                      {getPermissionShortName(perm)}
                    </Badge>
                  ))}
                  {staffMember.permissions.length > 5 && (
                    <Badge variant="info" className="bg-gray-200 text-gray-700">
                      +{staffMember.permissions.length - 5} more
                    </Badge>
                  )}
                </div>
              </td>
              <td className="p-3">
                <div className="flex gap-2">
                  {hasPermission('staff.manage') && (
                    <>
                      <Button variant="outline" size="sm" onClick={() => handleEdit(staffMember)}>
                        <Edit2 className="w-4 h-4 mr-2" />
                        Edit
                      </Button>
                      <Button variant="danger" size="sm" onClick={() => handleDeleteClick(staffMember.id)}>
                        <Trash2 className="w-4 h-4 mr-2" />
                        Delete
                      </Button>
                    </>
                  )}
                </div>
              </td>
            </TableRow>
          ))}
          {staff.length === 0 && (
            <TableRow>
              <td className="text-center text-gray-500 py-8" colSpan={6}>No staff members found.</td>
            </TableRow>
          )}
        </TableBody>
      </Table>

      <Modal
        open={showModal}
        onClose={() => { setShowModal(false); setEditingStaff(null); reset(); setSelectedPermissions([]); }}
        title={editingStaff ? 'Edit Staff Member' : 'Add Staff Member'}
        size="md"
      >
        <form onSubmit={handleSubmit(handleSubmitStaff)} className="space-y-6">
          {error && (
            <Alert variant="danger" dismissible className="mb-4" onDismiss={() => setError('')}>
              {error}
            </Alert>
          )}
          {(errors.username || errors.email || errors.password || errors.firstName || errors.lastName) && (
            <Alert variant="danger" className="mb-4">
              <p className="font-semibold mb-1">Please fix the following errors:</p>
              <ul className="list-disc list-inside text-sm text-red-600 space-y-1">
                {errors.username && <li>{errors.username.message}</li>}
                {errors.email && <li>{errors.email.message}</li>}
                {errors.password && <li>{errors.password.message}</li>}
                {errors.firstName && <li>{errors.firstName.message}</li>}
                {errors.lastName && <li>{errors.lastName.message}</li>}
              </ul>
            </Alert>
          )}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Username</label>
              <Input {...register('username')} placeholder="Enter username" disabled={!!editingStaff} />
              {errors.username && <p className="text-sm text-danger-600">{errors.username.message}</p>}
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <Input type="email" {...register('email')} placeholder="john@example.com" />
              {errors.email && <p className="text-sm text-danger-600">{errors.email.message}</p>}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">First Name</label>
              <Input {...register('firstName')} placeholder="John" />
              {errors.firstName && <p className="text-sm text-danger-600">{errors.firstName.message}</p>}
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Last Name</label>
              <Input {...register('lastName')} placeholder="Doe" />
              {errors.lastName && <p className="text-sm text-danger-600">{errors.lastName.message}</p>}
            </div>
          </div>
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
            <div className="relative">
              <Input
                type={showPassword ? 'text' : 'password'}
                {...register('password')}
                placeholder="••••••••"
                className="pl-10 pr-10"
                autoComplete="new-password"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
            {errors.password && <p className="text-sm text-danger-600">{errors.password.message}</p>}
          </div>
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">Role</label>
            <Select
              {...register('role')}
              options={roleOptions}
              placeholder="Select role (optional)"
            />
          </div>
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">Permissions</label>
            {selectedRole === 'Custom' ? (
              <>
                <div className="flex flex-wrap gap-2 max-h-60 overflow-y-auto p-2 bg-gray-50 rounded-lg border border-gray-200">
                  {allPermissions.map((perm) => (
                    <div key={perm.id} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={isPermissionSelected(perm.id)}
                        onChange={() => handlePermissionToggle(perm.id)}
                        id={`perm-${perm.id}`}
                        className="rounded border-gray-300 text-emerald-600 focus:ring-emerald-600 cursor-pointer"
                      />
                      <label htmlFor={`perm-${perm.id}`} className="text-sm text-gray-700 cursor-pointer">
                        {perm.name}
                      </label>
                    </div>
                  ))}
                  {allPermissions.length === 0 && (
                    <p className="text-sm text-gray-500">Loading permissions...</p>
                  )}
                </div>
                <p className="text-xs text-gray-500 mt-1">Select specific permissions for Custom role.</p>
              </>
            ) : selectedRole === 'SuperAdmin' ? (
              <div className="p-2 bg-emerald-50 rounded-lg border border-emerald-200">
                <p className="text-xs text-emerald-700 font-medium">Super Admin gets all permissions automatically.</p>
              </div>
            ) : (
              <p className="text-xs text-gray-500 mt-1">Permissions are predefined for this role. Select "Custom" to choose specific permissions.</p>
            )}
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t">
            <Button variant="outline" onClick={() => { setShowModal(false); setEditingStaff(null); reset(); setSelectedPermissions([]); }}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={loading}
              variant="primary"
              className="cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
            >
              {loading ? 'Saving...' : editingStaff ? 'Update Staff Member' : 'Create Staff Member'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function getPermissionShortName(permission: string): string {
  const parts = permission.split('.');
  return parts[parts.length - 1].replace(/_/g, ' ');
}