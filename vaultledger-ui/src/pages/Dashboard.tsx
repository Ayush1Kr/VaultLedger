import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useCustomers, useAccounts, useFraudAlerts, useEod } from '@/hooks/useApi';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import {
  Users,
  CreditCard,
  AlertTriangle,
  Activity,
  DollarSign,
  Shield,
  RefreshCw,
  ExternalLink,
  ArrowLeftRight,
  Wallet,
  GitBranch,
  GitMerge,
  FileText,
} from 'lucide-react';
import { formatCurrency, formatDate, cn } from '@/lib/utils';

export function Dashboard() {
  const { user, isAuthenticated, hasPermission } = useAuth();
  const { customers, loading: customersLoading, fetchCustomers, fetchMe } = useCustomers();
  const { accounts, loading: accountsLoading, fetchAccounts, fetchMyAccounts } = useAccounts();
  const { alerts, loading: fraudLoading, fetchAlerts } = useFraudAlerts();
  const { runTrialBalance, loading: eodLoading, error: eodError } = useEod();
  const staffBase = user?.type === 'Staff' ? '/staff' : '';
  const [trialResult, setTrialResult] = useState<{ balanced: boolean; totalDebits: number; totalCredits: number; difference: number; journalCount: number } | null>(null);
  const [runningTrial, setRunningTrial] = useState(false);

  const isCustomer = user?.type === 'Customer';
  const customerId = user?.id;

  const loading = customersLoading || accountsLoading || fraudLoading || eodLoading || runningTrial;

  useEffect(() => {
    if (isCustomer) {
      fetchMe();
      fetchMyAccounts();
      fetchAlerts();
    } else {
      fetchCustomers();
      fetchAccounts();
      fetchAlerts();
    }
  }, [fetchCustomers, fetchAccounts, fetchAlerts, fetchMe, fetchMyAccounts, isCustomer]);

  const handleTrialBalance = async () => {
    setRunningTrial(true);
    try {
      const response = await runTrialBalance();
      setTrialResult(response.success && response.data ? response.data : null);
    } finally {
      setRunningTrial(false);
    }
  };

  const customerAccounts = accounts;
  const customerAlerts = alerts;

  const stats = isCustomer ? [
    {
      name: 'Your Accounts',
      value: customerAccounts.length,
      icon: CreditCard,
      color: 'text-primary-600',
      bg: 'bg-primary-50',
    },
    {
      name: 'Open Fraud Alerts',
      value: customerAlerts.filter(a => a.status === 'Open').length,
      icon: AlertTriangle,
      color: 'text-warning-600',
      bg: 'bg-warning-50',
    },
    {
      name: 'Total Ledger Balance',
      value: formatCurrency(customerAccounts.reduce((sum, a) => sum + a.ledgerBalance, 0)),
      icon: DollarSign,
      color: 'text-primary-600',
      bg: 'bg-primary-50',
    },
    {
      name: 'Total Available Balance',
      value: formatCurrency(customerAccounts.reduce((sum, a) => sum + a.availableBalance, 0)),
      icon: Wallet,
      color: 'text-success-600',
      bg: 'bg-success-50',
    },
  ] : [
    {
      name: 'Total Customers',
      value: customers.length,
      icon: Users,
      color: 'text-primary-600',
      bg: 'bg-primary-50',
    },
    {
      name: 'Active Accounts',
      value: accounts.filter(a => a.status === 'Active').length,
      icon: CreditCard,
      color: 'text-success-600',
      bg: 'bg-success-50',
    },
    {
      name: 'Open Fraud Alerts',
      value: alerts.filter(a => a.status === 'Open').length,
      icon: AlertTriangle,
      color: 'text-warning-600',
      bg: 'bg-warning-50',
    },
    {
      name: 'Total Ledger Balance',
      value: formatCurrency(accounts.reduce((sum, a) => sum + a.ledgerBalance, 0)),
      icon: DollarSign,
      color: 'text-primary-600',
      bg: 'bg-primary-50',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{isCustomer ? 'Customer Dashboard' : 'Dashboard'}</h1>
          <p className="text-gray-500 mt-1">{isCustomer ? 'Your personal banking overview' : 'Live operations overview'}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => window.location.reload()} disabled={loading}>
            <RefreshCw className={runningTrial ? 'w-4 h-4 mr-2 animate-spin' : 'w-4 h-4 mr-2'} />
            Refresh
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, index) => (
          <div key={`${stat.name}-${index}`} className="card-hover">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">{stat.name}</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">{stat.value}</p>
              </div>
              <div className={`${stat.bg} p-3 rounded-xl`}>
                {React.createElement(stat.icon, { className: cn('w-6 h-6', stat.color) })}
              </div>
            </div>
          </div>
        ))}
      </div>

      {!isCustomer && (
        <>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle>Trial Balance Verification</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {hasPermission('eod.run') && (
                    <Button onClick={handleTrialBalance} disabled={runningTrial || !hasPermission('eod.run')} className="w-full sm:w-auto">
                      <RefreshCw className={runningTrial ? 'w-4 h-4 mr-2 animate-spin' : 'w-4 h-4 mr-2'} />
                      {runningTrial ? 'Running...' : 'Run Trial Balance'}
                    </Button>
                  )}
                  {eodError && (
                    <Alert variant="danger">
                      Trial balance failed: {eodError}
                    </Alert>
                  )}
                  {trialResult && (
                    <Alert variant={trialResult.balanced ? 'success' : 'danger'}>
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-semibold">{trialResult.balanced ? 'BALANCED' : 'OUT OF BALANCE'}</p>
                          <p className="text-sm text-gray-600 mt-1">
                            Debits: {formatCurrency(trialResult.totalDebits)} | Credits: {formatCurrency(trialResult.totalCredits)} | Diff: {formatCurrency(trialResult.difference)}
                          </p>
                          <p className="text-sm text-gray-600">Journals: {trialResult.journalCount}</p>
                        </div>
                      </div>
                    </Alert>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          <div>
            <Card>
              <CardHeader>
                <CardTitle>Quick Actions</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {hasPermission('transfers.create') && (
                    <Link to={`${staffBase}/transfers`} className="block">
                      <Button variant="outline" className="w-full justify-start gap-2">
                        <ArrowLeftRight className="w-4 h-4" />
                        New Transfer
                      </Button>
                    </Link>
                  )}
                  {hasPermission('holds.place') && (
                    <Link to={`${staffBase}/holds`} className="block">
                      <Button variant="outline" className="w-full justify-start gap-2">
                        <Wallet className="w-4 h-4" />
                        Place Hold
                      </Button>
                    </Link>
                  )}
                  {hasPermission('customers.create') && (
                    <Link to={`${staffBase}/customers`} className="block">
                      <Button variant="primary" className="w-full justify-start gap-2">
                        <Users className="w-4 h-4" />
                        Onboard Customer
                      </Button>
                    </Link>
                  )}
                  {hasPermission('split_payments.create') && (
                    <Link to={`${staffBase}/split-payments`} className="block">
                      <Button variant="outline" className="w-full justify-start gap-2">
                        <GitBranch className="w-4 h-4" />
                        Split Payment
                      </Button>
                    </Link>
                  )}
                  {hasPermission('eod.run') && (
                    <Link to={`${staffBase}/eod`} className="block">
                      <Button variant="outline" className="w-full justify-start gap-2">
                        <Activity className="w-4 h-4" />
                        Run EOD Jobs
                      </Button>
                    </Link>
                  )}
                  {hasPermission('maker_checker.view') && (
                    <Link to={`${staffBase}/maker-checker`} className="block">
                      <Button variant="outline" className="w-full justify-start gap-2">
                        <GitMerge className="w-4 h-4" />
                        Maker-Checker Queue
                      </Button>
                    </Link>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
        </>)}
        {isCustomer && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2">
              <Card>
                <CardHeader>
                  <CardTitle>Your Accounts</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <Link to="/accounts" className="block">
                      <Button variant="outline" className="w-full justify-start gap-2">
                        <CreditCard className="w-4 h-4" />
                        View All Accounts
                      </Button>
                    </Link>
                    <Link to="/transfers" className="block mt-2">
                      <Button variant="outline" className="w-full justify-start gap-2">
                        <ArrowLeftRight className="w-4 h-4" />
                        New Transfer
                      </Button>
                    </Link>
                    <Link to="/holds" className="block mt-2">
                      <Button variant="outline" className="w-full justify-start gap-2">
                        <Wallet className="w-4 h-4" />
                        Place Hold
                      </Button>
                    </Link>
                    <Link to="/statements" className="block mt-2">
                      <Button variant="outline" className="w-full justify-start gap-2">
                        <FileText className="w-4 h-4" />
                        Download Statement
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="lg:col-span-1">
              <Card>
                <CardHeader>
                  <CardTitle>Account Summary</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {customerAccounts.slice(0, 3).map((account, index) => (
                      <div key={`account-${account.id}-${index}`} className="p-3 border rounded-lg bg-gray-50">
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="text-sm font-medium text-gray-900">{account.accountNumber}</p>
                            <p className="text-xs text-gray-500">{account.accountType} • {account.currency}</p>
                            <span className="mt-1 inline-block"><StatusBadge status={account.status} /></span>
                          </div>
                          <div className="text-right">
                            <p className="font-bold text-gray-900">{formatCurrency(account.availableBalance, account.currency)}</p>
                            <p className="text-xs text-gray-500">Available</p>
                          </div>
                        </div>
                      </div>
                    ))}
                    {customerAccounts.length === 0 && (
                      <div className="text-center text-gray-500 py-8">
                        <p>No accounts found.</p>
                        <p className="text-sm mt-2">Contact support to open an account.</p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        )}
        {!isCustomer && (
          <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader className="flex items-center justify-between">
                <CardTitle>Recent Accounts</CardTitle>
                <Link to={`${staffBase}/accounts`} className="text-sm text-primary-600 hover:underline">
                  View all <ExternalLink className="w-3 h-3 inline ml-1" />
                </Link>
              </CardHeader>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Account</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Currency</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Balance</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {accounts.slice(0, 5).map((account, index) => (
                      <TableRow key={`account-${account.id}-${index}`}>
                        <TableCell><strong>{account.accountNumber}</strong></TableCell>
                        <TableCell>{account.customerCode}</TableCell>
                        <TableCell>{account.currency}</TableCell>
                        <TableCell><StatusBadge status={account.status} /></TableCell>
                        <TableCell className="text-right">{formatCurrency(account.ledgerBalance, account.currency)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </Card>

            <Card>
              <CardHeader className="flex items-center justify-between">
                <CardTitle>Open Fraud Alerts</CardTitle>
                <Link to={`${staffBase}/fraud`} className="text-sm text-primary-600 hover:underline">
                  View all <ExternalLink className="w-3 h-3 inline ml-1" />
                </Link>
              </CardHeader>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Alert Code</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Rule</TableHead>
                      <TableHead>Action</TableHead>
                      <TableHead>Time</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {alerts.filter(a => a.status === 'Open').slice(0, 5).map((alert, index) => (
                      <TableRow key={`alert-${alert.id}-${index}`}>
                        <TableCell><code className="text-xs">{alert.alertCode}</code></TableCell>
                        <TableCell>{alert.customerCode}</TableCell>
                        <TableCell>{alert.ruleCode}</TableCell>
                        <TableCell><Badge variant={['BlockAndFreeze'].includes(alert.actionTaken) ? 'danger' : 'warning'}>{alert.actionTaken}</Badge></TableCell>
                        <TableCell className="text-gray-500 text-sm">{formatDate(alert.createdAt)}</TableCell>
                      </TableRow>
                    ))}
                    {alerts.filter(a => a.status === 'Open').length === 0 && (
                      <tr>
                        <td colSpan={5} className="text-center text-gray-500 py-8">No open fraud alerts</td>
                      </tr>
                    )}
                  </TableBody>
                </Table>
              </div>
            </Card>
          </div>
          </>
        )}

        {isCustomer && customerAlerts.length > 0 && (
          <Card>
            <CardHeader className="flex items-center justify-between">
              <CardTitle>Your Fraud Alerts</CardTitle>
              <Link to="/fraud" className="text-sm text-primary-600 hover:underline">
                View all <ExternalLink className="w-3 h-3 inline ml-1" />
              </Link>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Alert Code</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Rule</TableHead>
                      <TableHead>Action</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Time</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {customerAlerts.slice(0, 5).map((alert, index) => (
                      <TableRow key={`alert-${alert.id}-${index}`}>
                        <TableCell><code className="text-xs">{alert.alertCode}</code></TableCell>
                        <TableCell>{alert.customerCode}</TableCell>
                        <TableCell>{alert.ruleCode}</TableCell>
                        <TableCell><Badge variant={['BlockAndFreeze'].includes(alert.actionTaken) ? 'danger' : 'warning'}>{alert.actionTaken}</Badge></TableCell>
                        <TableCell><span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${alert.status === 'Open' ? 'bg-warning-50 text-warning-700' : 'bg-success-50 text-success-700'}`}>{alert.status}</span></TableCell>
                        <TableCell className="text-gray-500 text-sm">{formatDate(alert.createdAt)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
  );
}