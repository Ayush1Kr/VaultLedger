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
import { Plus, User, PlusCircle, Edit2, Trash2, Shield } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StaffMember {
  id: number;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  fullName: string;
  role: string;
  roleValue: number;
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

const STAFF_ROLES: StaffRoleOption[] = [
  { role: 'SuperAdmin', roleValue: 1, permissions: [], permissionCount: 0 },
  { role: 'Admin', roleValue: 2, permissions: [], permissionCount: 0 },
  { role: 'Teller', roleValue: 3, permissions: [], permissionCount: 0 },
  { role: 'ComplianceOfficer', roleValue: 4, permissions: [], permissionCount: 0 },
  { role: 'Auditor', roleValue: 5, permissions: [], permissionCount: 0 },
  { role: 'Support', roleValue: 6, permissions: [], permissionCount: 0 },
  { role: 'Custom', roleValue: 7, permissions: [], permissionCount: 0 },
];

const staffSchema = z.object({
  username: z.string().min(3, 'Username must be at least 3 characters'),
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  role: z.string().min(1, 'Role is required'),
  customPermissions: z.string().optional(),
});

type StaffForm = z.infer<typeof staffSchema>;

export function StaffManagement() {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [staffRoles, setStaffRoles] = useState<StaffRoleOption[]>([]);
  const [allPermissions, setAllPermissions] = useState<PermissionItem[]>([]);
  const { register, handleSubmit, formState: { errors }, reset } = useForm<StaffForm>({ resolver: zodResolver(staffSchema) });
  const roleOptions = staffRoles.map(r => ({ value: String(r.roleValue), label: `${getRoleDisplayName(r.role)} (${r.permissionCount} permissions)` }));

  useEffect(() => {
    fetchStaff();
    fetchRoles();
    fetchPermissions();
  }, []);

  const fetchStaff = async () => {
    try {
      const response = await fetch('/api/admin/staff');
      if (!response.ok) throw new Error('Failed to fetch staff');
      const data = await response.json();
      setStaff(data);
    } catch (err) {
      console.error('Failed to fetch staff:', err);
    }
  };

  const fetchRoles = async () => {
    try {
      const response = await fetch('/api/admin/staff/roles');
      if (!response.ok) throw new Error('Failed to fetch roles');
      const data = await response.json();
      setStaffRoles(data);
    } catch (err) {
      console.error('Failed to fetch roles:', err);
    }
  };

  const fetchPermissions = async () => {
    try {
      const response = await fetch('/api/admin/staff/permissions');
      if (!response.ok) throw new Error('Failed to fetch permissions');
      const data = await response.json();
      setAllPermissions(data);
    } catch (err) {
      console.error('Failed to fetch permissions:', err);
    }
  };

  const handleSubmitStaff = async (data: StaffForm) => {
    setError('');
    try {
      const result = await fetch('/api/admin/staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!result.ok) {
        const errorData = await result.json();
        throw new Error(errorData.error || 'Failed to create staff');
      }
      setSuccess('Staff member created successfully!');
      setShowModal(false);
      reset();
      await fetchStaff();
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || 'Failed to create staff');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this staff member?')) return;
    try {
      const response = await fetch(`/api/admin/staff/${id}`, { method: 'DELETE' });
      if (!response.ok) throw new Error('Failed to delete staff');
      setSuccess('Staff member deleted successfully');
      await fetchStaff();
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || 'Failed to delete staff');
    }
  };

  const handleEdit = (staff: StaffMember) => {
    setEditingStaff(staff);
    setShowModal(true);
  };

  const handleDeleteClick = (id: number) => {
    if (confirm('Are you sure you want to delete this staff member?')) {
      handleDelete(id);
    }
  };

  const getRoleDisplayName = (role: string) => {
    const roleMap: Record<string, string> = {
      SuperAdmin: 'Super Admin',
      Admin: 'Admin',
      Teller: 'Teller / Operations',
      ComplianceOfficer: 'Compliance Officer',
      Auditor: 'Auditor',
      Support: 'Support',
      Custom: 'Custom',
    };
    return roleMap[role] || role;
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
        <Button onClick={() => setShowModal(true)} className="bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-lg hover:shadow-xl transition-all duration-200 border-0">
          <PlusCircle className="w-4 h-4 mr-2" />
          Add Staff Member
        </Button>
      </div>

      {error && <Alert variant="danger" className="mb-4">{error}</Alert>}
      {success && <Alert variant="success" className="mb-4">{success}</Alert>}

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
          {staff.map((staff) => (
            <TableRow key={staff.id} className="border-b border-gray-100 hover:bg-gray-50">
              <td className="p-3"><strong>{staff.username}</strong></td>
              <td className="p-3">{staff.email}</td>
              <td className="p-3">{staff.fullName}</td>
              <td className="p-3">
                <Badge variant={true ? 'success' : 'info'} size="sm">
                  {getRoleDisplayName(staff.role)}
                </Badge>
              </td>
              <td className="p-3">
                <div className="flex flex-wrap gap-2">
                  {staff.permissions.slice(0, 5).map((perm) => (
                    <Badge key={perm} variant="info" size="sm" className="bg-blue-100 text-blue-700">
                      {perm}
                    </Badge>
                  ))}
                  {staff.permissions.length > 5 && (
                    <Badge variant="info" className="bg-gray-200 text-gray-700">
                      +{staff.permissions.length - 5} more
                    </Badge>
                  )}
                </div>
              </td>
              <td className="p-3">
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => handleEdit(staff)}>
                    <Edit2 className="w-4 h-4 mr-2" />
                    Edit
                  </Button>
                  <Button variant="danger" size="sm" onClick={() => handleDeleteClick(staff.id)}>
                    <Trash2 className="w-4 h-4 mr-2" />
                    Delete
                  </Button>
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

      {/* Create/Edit Staff Modal */}
      <Modal
        open={showModal}
        onClose={() => { setShowModal(false); setEditingStaff(null); reset(); }}
        title={editingStaff ? 'Edit Staff Member' : 'Add Staff Member'}
        size="md"
      >
        <form onSubmit={handleSubmit(handleSubmitStaff)} className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Username</label>
              <Input {...register('username')} placeholder="Enter username" />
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
            <label className="block text-sm font-medium text-gray-700 mb-1">Role</label>
            <Select
              {...register('role')}
              options={roleOptions}
              placeholder="Select role"
            />
            {errors.role && <p className="text-sm text-danger-600">{errors.role.message}</p>}
          </div>
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">Permissions</label>
            <div className="flex flex-wrap gap-2">
              {allPermissions.map((perm) => (
                <div className="flex items-center gap-2" key={perm.id}>
                  <input
                    type="checkbox"
                    value={perm.id}
                    id={`perm-${perm.id}`}
                    className="rounded border-gray-300 text-emerald-600 focus:ring-emerald-600"
                  />
                  <label htmlFor={`perm-${perm.id}`} className="text-sm text-gray-700 cursor-pointer">
                    {perm.name}
                  </label>
                </div>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t">
            <Button variant="outline" onClick={() => { setShowModal(false); setEditingStaff(null); reset(); }}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading} className="bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-lg hover:shadow-xl transition-all duration-200 border-0">
              Create Staff Member
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function getRoleDisplayName(role: string): string {
  const roleMap: Record<string, string> = {
    SuperAdmin: 'Super Admin',
    Admin: 'Admin',
    Teller: 'Teller / Operations',
    ComplianceOfficer: 'Compliance Officer',
    Auditor: 'Auditor',
    Support: 'Support',
    Custom: 'Custom',
  };
  return roleMap[role] || role;
}

function isCustomerRole(role: string): boolean {
  return role === 'Customer' || role === 'Customer';
}

function getPermissionShortName(permission: string): string {
  const parts = permission.split('.');
  return parts[parts.length - 1].replace(/_/g, ' ');
}