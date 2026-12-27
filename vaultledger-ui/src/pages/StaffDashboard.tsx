import { useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { Users, CreditCard, ArrowLeftRight, Wallet, AlertTriangle, Activity, Settings, Shield, FileText, CheckCircle, RefreshCw, UserPlus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatCurrency } from '@/lib/utils';
import { accountApi, customerApi, fraudApi, makerCheckerApi } from '@/services/api';
import type { Account, Customer, FraudAlert, MakerCheckerRequest } from '@/types';

export function StaffDashboard() {
  const { user, hasPermission } = useAuth();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [alerts, setAlerts] = useState<FraudAlert[]>([]);
  const [requests, setRequests] = useState<MakerCheckerRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const [customerData, accountData, alertData, requestData] = await Promise.all([
        customerApi.getAll().catch(() => []),
        accountApi.getAll().catch(() => []),
        fraudApi.getAlerts().catch(() => []),
        hasPermission('maker_checker.view') ? makerCheckerApi.getRequests().catch(() => []) : Promise.resolve([]),
      ]);
      setCustomers((customerData || []) as Customer[]);
      setAccounts((accountData || []) as Account[]);
      setAlerts((alertData || []) as FraudAlert[]);
      setRequests((requestData || []) as MakerCheckerRequest[]);
    } catch (err: any) {
      setError(err?.response?.data?.error || err?.message || 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isAdmin = user?.role === 'SuperAdmin' || user?.role === 'Admin';
  const openAlerts = alerts.filter(a => a.status === 'Open').length;
  const pendingRequests = requests.filter(r => r.status === 'Pending').length;
  const totalLedger = accounts.reduce((sum, account) => sum + account.ledgerBalance, 0);

  const staffStats = [
    {
      name: 'Total Customers',
      value: customers.length.toLocaleString(),
      icon: Users,
      color: 'text-primary-600',
      bg: 'bg-primary-50',
      link: '/staff/customers',
    },
    {
      name: 'Active Accounts',
      value: accounts.filter(a => a.status === 'Active').length.toLocaleString(),
      icon: CreditCard,
      color: 'text-success-600',
      bg: 'bg-success-50',
      link: '/staff/accounts',
    },
    {
      name: 'Open Fraud Alerts',
      value: openAlerts.toLocaleString(),
      icon: AlertTriangle,
      color: 'text-danger-600',
      bg: 'bg-danger-50',
      link: '/staff/fraud',
    },
    {
      name: 'Pending Approvals',
      value: pendingRequests.toLocaleString(),
      icon: CheckCircle,
      color: 'text-warning-600',
      bg: 'bg-warning-50',
      link: '/staff/maker-checker',
    },
  ];

  const quickActions = [
    { name: 'View All Customers', icon: Users, link: '/staff/customers', color: 'text-primary-600', bg: 'bg-primary-50', permission: 'customers.view' },
    { name: 'Manage Accounts', icon: CreditCard, link: '/staff/accounts', color: 'text-success-600', bg: 'bg-success-50', permission: 'accounts.view' },
    { name: 'Transfers & History', icon: ArrowLeftRight, link: '/staff/transfers', color: 'text-warning-600', bg: 'bg-warning-50', permission: 'transfers.view' },
    { name: 'Manage Holds', icon: Wallet, link: '/staff/holds', color: 'text-primary-600', bg: 'bg-primary-50', permission: 'holds.view' },
    { name: 'Fraud Alerts', icon: AlertTriangle, link: '/staff/fraud', color: 'text-danger-600', bg: 'bg-danger-50', permission: 'fraud.view' },
    { name: 'Run EOD Jobs', icon: Activity, link: '/staff/eod', color: 'text-primary-600', bg: 'bg-primary-50', permission: 'eod.view' },
    { name: 'Maker-Checker Queue', icon: Shield, link: '/staff/maker-checker', color: 'text-purple-600', bg: 'bg-purple-50', permission: 'maker_checker.view' },
    { name: 'Audit Trail', icon: FileText, link: '/staff/audit', color: 'text-gray-600', bg: 'bg-gray-50', permission: 'audit.view' },
    { name: 'Statements', icon: FileText, link: '/staff/statements', color: 'text-primary-600', bg: 'bg-primary-50', permission: 'accounts.view' },
    { name: 'Profile & Security', icon: Users, link: '/staff/profile', color: 'text-gray-700', bg: 'bg-gray-100' },
    ...(isAdmin ? [
      { name: 'System Admin', icon: Settings, link: '/admin', color: 'text-gray-900', bg: 'bg-gray-100', permission: 'system.configure' },
      { name: 'Staff Management', icon: UserPlus, link: '/staff/management', color: 'text-primary-600', bg: 'bg-primary-50', permission: 'staff.manage' },
    ] : []),
  ].filter(action => !action.permission || hasPermission(action.permission));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Staff Dashboard</h1>
          <p className="text-gray-500 mt-1">Welcome back, {user?.fullName} ({user?.role})</p>
        </div>
        <Button variant="outline" onClick={loadDashboard} disabled={loading}>
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {error && <Alert variant="danger">{error}</Alert>}

      <Alert variant="info">
        <p className="text-sm">
          <strong>Staff Access:</strong> You are logged in as staff with <strong>{user?.role}</strong> privileges.
          Total ledger balance across visible accounts is <strong>{formatCurrency(totalLedger)}</strong>.
        </p>
      </Alert>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {staffStats.map((stat) => (
          <Link key={stat.name} to={stat.link} className="block">
            <div className="card-hover p-6 bg-white rounded-xl border border-gray-200 hover:border-primary-300 transition-colors">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500">{stat.name}</p>
                  <p className="text-2xl font-bold text-gray-900 mt-1">{loading ? '...' : stat.value}</p>
                </div>
                <div className={`${stat.bg} p-3 rounded-xl`}>
                  <stat.icon className={`w-6 h-6 ${stat.color}`} />
                </div>
              </div>
            </div>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {quickActions.map((action) => (
                <Link key={action.name} to={action.link} className="block">
                  <div className="card-hover p-4 bg-white rounded-xl border border-gray-200 hover:border-primary-300 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className={`${action.bg} p-3 rounded-lg`}>
                        <action.icon className={`w-5 h-5 ${action.color}`} />
                      </div>
                      <span className="font-medium text-gray-700">{action.name}</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Pending Maker-Checker Requests</CardTitle>
          </CardHeader>
          <CardContent>
            {requests.filter(r => r.status === 'Pending').slice(0, 5).map(request => (
              <div key={request.id} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
                <div>
                  <p className="text-sm font-medium text-gray-900">{request.requestType}</p>
                  <p className="text-xs font-mono text-gray-500">{request.referenceNumber}</p>
                </div>
                <Link to="/staff/maker-checker" className="text-sm text-primary-600 hover:underline">Review</Link>
              </div>
            ))}
            {pendingRequests === 0 && (
              <p className="text-sm text-gray-500 py-4">No pending approvals.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
