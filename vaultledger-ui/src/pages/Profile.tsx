import { useEffect, useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Shield, User, Lock, CheckCircle } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { authApi } from '@/services/api';

interface ProfileInfo {
  id: number;
  fullName?: string;
  email?: string;
  username?: string;
  role?: string;
  type?: string;
  customerCode?: string;
  kycStatus?: string;
  permissions?: string[];
}

export function Profile() {
  const { user, changePassword } = useAuth();
  const [profile, setProfile] = useState<ProfileInfo | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setProfileLoading(true);
      try {
        const data = await authApi.getCurrentUser();
        if (!cancelled) setProfile(data as ProfileInfo);
      } catch (err: any) {
        if (!cancelled) setProfileError(err?.response?.data?.error || err?.message || 'Failed to load profile');
      } finally {
        if (!cancelled) setProfileLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!currentPassword || !newPassword) {
      setError('Current password and new password are required.');
      return;
    }
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }
    setSaving(true);
    const result = await changePassword(currentPassword, newPassword);
    if (result.success) {
      setSuccess('Password changed successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } else {
      setError(result.error || 'Failed to change password');
    }
    setSaving(false);
  };

  const info = profile || {
    id: user?.id || 0,
    fullName: user?.fullName,
    email: user?.email,
    username: user?.username,
    role: user?.role,
    type: user?.type,
    customerCode: user?.customerCode,
    kycStatus: user?.kycStatus,
    permissions: user?.permissions,
  };
  const isStaff = (info.type || user?.type) === 'Staff';

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <User className="w-6 h-6 text-primary-600" />
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Profile &amp; Security</h1>
          <p className="text-gray-500 mt-1">Review your account details and change your password</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {isStaff ? <Shield className="w-5 h-5 text-primary-600" /> : <User className="w-5 h-5 text-primary-600" />}
              Account Information
            </CardTitle>
          </CardHeader>
          <CardContent>
            {profileError && <Alert variant="danger" className="mb-4">{profileError}</Alert>}
            {profileLoading ? (
              <p className="text-gray-500">Loading profile...</p>
            ) : (
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <dt className="text-sm text-gray-500">Full Name</dt>
                  <dd className="text-sm font-medium text-gray-900 mt-1">{info.fullName || '—'}</dd>
                </div>
                <div>
                  <dt className="text-sm text-gray-500">Account Type</dt>
                  <dd className="mt-1"><Badge variant={isStaff ? 'success' : 'default'}>{isStaff ? 'Staff' : 'Customer'}</Badge></dd>
                </div>
                <div>
                  <dt className="text-sm text-gray-500">Email</dt>
                  <dd className="text-sm font-medium text-gray-900 mt-1">{info.email || '—'}</dd>
                </div>
                {isStaff ? (
                  <>
                    <div>
                      <dt className="text-sm text-gray-500">Username</dt>
                      <dd className="text-sm font-medium text-gray-900 mt-1">{info.username || '—'}</dd>
                    </div>
                    <div>
                      <dt className="text-sm text-gray-500">Role</dt>
                      <dd className="text-sm font-medium text-gray-900 mt-1">{info.role || '—'}</dd>
                    </div>
                    <div>
                      <dt className="text-sm text-gray-500">Permissions</dt>
                      <dd className="text-sm font-medium text-gray-900 mt-1">{info.permissions?.length ?? 0} granted</dd>
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <dt className="text-sm text-gray-500">Customer Code</dt>
                      <dd className="text-sm font-mono font-medium text-gray-900 mt-1">{info.customerCode || '—'}</dd>
                    </div>
                    <div>
                      <dt className="text-sm text-gray-500">KYC Status</dt>
                      <dd className="mt-1">
                        <Badge variant={info.kycStatus === 'Verified' ? 'success' : info.kycStatus === 'Rejected' || info.kycStatus === 'Frozen' ? 'danger' : 'warning'}>
                          {info.kycStatus || 'Pending'}
                        </Badge>
                      </dd>
                    </div>
                  </>
                )}
                <div>
                  <dt className="text-sm text-gray-500">User ID</dt>
                  <dd className="text-sm font-mono font-medium text-gray-900 mt-1">#{info.id}</dd>
                </div>
              </dl>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="w-5 h-5 text-primary-600" />
              Change Password
            </CardTitle>
          </CardHeader>
          <CardContent>
            {error && <Alert variant="danger" className="mb-4">{error}</Alert>}
            {success && (
              <Alert variant="success" className="mb-4">
                <span className="inline-flex items-center gap-2"><CheckCircle className="w-4 h-4" /> {success}</span>
              </Alert>
            )}
            <form onSubmit={handleChangePassword} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Current Password</label>
                <Input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">New Password</label>
                <Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="At least 8 characters" autoComplete="new-password" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Confirm New Password</label>
                <Input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" />
              </div>
              <Button type="submit" variant="primary" disabled={saving}>
                <Lock className="w-4 h-4" />
                {saving ? 'Updating...' : 'Change Password'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
