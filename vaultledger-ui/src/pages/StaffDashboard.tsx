import { useAuth } from '@/hooks/useAuth';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { Users, CreditCard, ArrowLeftRight, Wallet, AlertTriangle, Activity, Settings, Shield, FileText } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatCurrency } from '@/lib/utils';

export function StaffDashboard() {
  const { user } = useAuth();

  const staffStats = [
    {
      name: 'Total Customers',
      value: '2,847',
      icon: Users,
      color: 'text-primary-600',
      bg: 'bg-primary-50',
      link: '/staff/customers',
    },
    {
      name: 'Active Accounts',
      value: '5,231',
      icon: CreditCard,
      color: 'text-success-600',
      bg: 'bg-success-50',
      link: '/staff/accounts',
    },
    {
      name: 'Pending Transfers',
      value: '23',
      icon: ArrowLeftRight,
      color: 'text-warning-600',
      bg: 'bg-warning-50',
      link: '/staff/transfers',
    },
    {
      name: 'Open Fraud Alerts',
      value: '5',
      icon: AlertTriangle,
      color: 'text-danger-600',
      bg: 'bg-danger-50',
      link: '/staff/fraud',
    },
  ];

  const quickActions = [
    { name: 'View All Customers', icon: Users, link: '/staff/customers', color: 'text-primary-600', bg: 'bg-primary-50' },
    { name: 'Manage Accounts', icon: CreditCard, link: '/staff/accounts', color: 'text-success-600', bg: 'bg-success-50' },
    { name: 'Review Transfers', icon: ArrowLeftRight, link: '/staff/transfers', color: 'text-warning-600', bg: 'bg-warning-50' },
    { name: 'Manage Holds', icon: Wallet, link: '/staff/holds', color: 'text-info-600', bg: 'bg-info-50' },
    { name: 'Fraud Alerts', icon: AlertTriangle, link: '/staff/fraud', color: 'text-danger-600', bg: 'bg-danger-50' },
    { name: 'Run EOD Jobs', icon: Activity, link: '/staff/eod', color: 'text-primary-600', bg: 'bg-primary-50' },
    { name: 'Maker-Checker Queue', icon: Shield, link: '/staff/maker-checker', color: 'text-purple-600', bg: 'bg-purple-50' },
    { name: 'Audit Trail', icon: FileText, link: '/staff/audit', color: 'text-gray-600', bg: 'bg-gray-50' },
    { name: 'System Admin', icon: Settings, link: '/admin', color: 'text-gray-900', bg: 'bg-gray-100' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Staff Dashboard</h1>
          <p className="text-gray-500 mt-1">Welcome back, {user?.fullName} ({user?.role})</p>
        </div>
      </div>

      <Alert variant="info" className="mb-6">
        <p className="text-sm">
          <strong>Staff Access:</strong> You are logged in as staff with <strong>{user?.role}</strong> privileges.
          Use the quick actions below to navigate to different management sections.
        </p>
      </Alert>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {staffStats.map((stat) => (
          <Link key={stat.name} to={stat.link} className="block">
            <div className="card-hover p-6 bg-white rounded-xl border border-gray-200 hover:border-primary-300 transition-colors">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500">{stat.name}</p>
                  <p className="text-2xl font-bold text-gray-900 mt-1">{stat.value}</p>
                </div>
                <div className={`${stat.bg} p-3 rounded-xl`}>
                  <stat.icon className={`w-6 h-6 ${stat.color}`} />
                </div>
              </div>
            </div>
          </Link>
        ))}
      </div>

      <div>
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h2>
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
      </div>
    </div>
  );
}