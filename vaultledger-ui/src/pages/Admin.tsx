import { useState, useEffect, useCallback } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { Alert } from '@/components/ui/Alert';
import { Settings, DollarSign, CreditCard, Database, Shield, UserPlus, RefreshCw } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { api } from '@/services/api';
import { Link } from 'react-router-dom';

interface FeeRule {
  ruleCode: string;
  name: string;
  description?: string;
  amount: number;
  currencyCode: string;
  frequency: string;
  isActive: boolean;
}

interface GlAccount {
  code: string;
  name: string;
  type: string;
  currency: string;
  status: string;
}

export function Admin() {
  const [savingsRate, setSavingsRate] = useState('0.04');
  const [savingsRateLoading, setSavingsRateLoading] = useState(false);
  const [feeCode, setFeeCode] = useState('');
  const [feeAmount, setFeeAmount] = useState('');
  const [feeType, setFeeType] = useState('Maintenance');
  const [feeCurrency, setFeeCurrency] = useState('INR');
  const [feeActive, setFeeActive] = useState(true);
  const [feeRules, setFeeRules] = useState<FeeRule[]>([]);
  const [feeLoading, setFeeLoading] = useState(false);
  const [rateError, setRateError] = useState('');
  const [rateSuccess, setRateSuccess] = useState('');
  const [feeError, setFeeError] = useState('');
  const [feeSuccess, setFeeSuccess] = useState('');
  const [chartOfAccounts, setChartOfAccounts] = useState<GlAccount[]>([]);

  const fetchInterestRate = useCallback(async () => {
    try {
      const data = await api.get<{ rate: number }>('/admin/interest-rate');
      setSavingsRate(data.rate?.toString() || '0.04');
    } catch (err: any) {
      setRateError(err?.response?.data?.error || err?.message || 'Failed to fetch interest rate');
    }
  }, []);

  const fetchFeeRules = useCallback(async () => {
    try {
      const rules = await api.get<FeeRule[]>('/admin/fees');
      setFeeRules(rules || []);
    } catch (err: any) {
      setFeeError(err?.response?.data?.error || err?.message || 'Failed to fetch fee rules');
    }
  }, []);

  const fetchChartOfAccounts = useCallback(async () => {
    try {
      const accounts = await api.get<any[]>('/admin/chart-of-accounts');
      setChartOfAccounts(
        (accounts || []).map((a: any) => ({
          code: a.accountCode || a.code || '',
          name: a.accountName || a.name || '',
          type: a.accountType || a.type || (a.isControlAccount ? 'Control' : 'Posting'),
          currency: a.currencyCode || a.currency || 'INR',
          status: a.status || (a.isActive === false ? 'Inactive' : 'Active'),
        }))
      );
    } catch (err: any) {
      setFeeError(err?.response?.data?.error || err?.message || 'Failed to fetch chart of accounts');
    }
  }, []);

  useEffect(() => {
    fetchInterestRate();
    fetchFeeRules();
    fetchChartOfAccounts();
  }, [fetchInterestRate, fetchFeeRules, fetchChartOfAccounts]);

  const saveInterestRate = async () => {
    setRateError('');
    setRateSuccess('');
    const parsed = parseFloat(savingsRate);
    if (Number.isNaN(parsed) || parsed < 0 || parsed > 1) {
      setRateError('Rate must be a number between 0 and 1 (0% to 100%).');
      return;
    }
    setSavingsRateLoading(true);
    try {
      await api.put('/admin/interest-rate', { rate: parsed, updatedBy: 'web' });
      setRateSuccess('Interest rate saved successfully!');
      fetchInterestRate();
    } catch (err: any) {
      setRateError(err.response?.data?.error || err.message || 'Failed to save interest rate');
    } finally {
      setSavingsRateLoading(false);
    }
  };

  const saveFeeRule = async () => {
    setFeeError('');
    setFeeSuccess('');
    if (!feeCode.trim()) {
      setFeeError('Fee rule code is required (e.g., MAINT-FEE).');
      return;
    }
    const parsedAmount = parseFloat(feeAmount);
    if (Number.isNaN(parsedAmount) || parsedAmount < 0) {
      setFeeError('Amount must be zero or greater.');
      return;
    }
    setFeeLoading(true);
    try {
      const code = feeCode.trim().toUpperCase();
      await api.put(`/admin/fees/${encodeURIComponent(code)}`, {
        amount: parsedAmount,
        currencyCode: feeCurrency,
        name: feeType,
        frequency: feeType === 'Transaction' ? 'PerTransaction' : 'Monthly',
        isActive: feeActive,
      });
      setFeeSuccess(`Fee rule ${code} saved successfully!`);
      await fetchFeeRules();
    } catch (err: any) {
      setFeeError(err.response?.data?.error || err.message || 'Failed to save fee rule');
    } finally {
      setFeeLoading(false);
    }
  };

  const editFeeRule = (rule: FeeRule) => {
    setFeeCode(rule.ruleCode);
    setFeeAmount(String(rule.amount ?? ''));
    setFeeType(rule.name || 'Maintenance');
    setFeeCurrency(rule.currencyCode || 'INR');
    setFeeActive(rule.isActive);
    setFeeError('');
    setFeeSuccess('');
  };

  const resetFeeForm = () => {
    setFeeCode('');
    setFeeAmount('');
    setFeeType('Maintenance');
    setFeeCurrency('INR');
    setFeeActive(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Settings className="w-6 h-6 text-primary-600" />
          <div>
            <h1 className="text-2xl font-bold text-gray-900">System Administration</h1>
            <p className="text-gray-500 mt-1">Configure system parameters, rates, and GL accounts</p>
          </div>
        </div>
        <Button
          variant="outline"
          onClick={() => { fetchInterestRate(); fetchFeeRules(); fetchChartOfAccounts(); }}
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </Button>
      </div>

      {rateError && <Alert variant="danger" dismissible onDismiss={() => setRateError('')}>{rateError}</Alert>}
      {rateSuccess && <Alert variant="success" dismissible onDismiss={() => setRateSuccess('')}>{rateSuccess}</Alert>}
      {feeError && <Alert variant="danger" dismissible onDismiss={() => setFeeError('')}>{feeError}</Alert>}
      {feeSuccess && <Alert variant="success" dismissible onDismiss={() => setFeeSuccess('')}>{feeSuccess}</Alert>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card">
          <div className="p-6 border-b border-gray-200 flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-primary-600" />
            <h3 className="text-lg font-semibold">Interest Rate Configuration</h3>
          </div>
          <div className="p-6 space-y-4">
            <p className="text-gray-600 text-sm">Set savings interest rate used by the nightly accrual job (Principal × Rate / 365).</p>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Savings Rate (per annum)</label>
                <div className="flex items-center gap-2">
                  <Input
                    type="text"
                    value={savingsRate}
                    onChange={(e) => setSavingsRate(e.target.value)}
                    placeholder="0.04"
                    className="w-32 px-3 py-2"
                  />
                  <span className="text-gray-500">(e.g., 0.04 = 4% p.a.)</span>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Current Accrual Rate</label>
                <div className="p-3 bg-gray-50 rounded-lg font-mono text-lg">
                  {savingsRate} ({((parseFloat(savingsRate) || 0) * 100).toFixed(2)}% p.a. · Daily: {(((parseFloat(savingsRate) || 0) / 365) * 100).toFixed(4)}%)
                </div>
              </div>
            </div>
            <Button onClick={saveInterestRate} disabled={savingsRateLoading} variant="primary">
              {savingsRateLoading ? 'Saving...' : 'Save Interest Rate'}
            </Button>
          </div>
        </div>

        <div className="card lg:col-span-2">
          <div className="p-6 border-b border-gray-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-primary-600" />
              <h3 className="text-lg font-semibold">Fee Rule Configuration</h3>
            </div>
            <Button variant="outline" size="sm" onClick={resetFeeForm}>New / Clear Form</Button>
          </div>
          <div className="p-6 space-y-4">
            <p className="text-gray-600 text-sm">Create or update monthly maintenance fees, low-balance penalties, and transaction fees. Select an existing rule below to edit it.</p>
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Fee Rule Code</label>
                  <Input value={feeCode} onChange={(e) => setFeeCode(e.target.value)} placeholder="e.g., MAINT-FEE, LOW-BAL, TXN-FEE" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Fee Type</label>
                  <Select value={feeType} onChange={(e) => setFeeType(e.target.value)} options={[
                    { value: 'Maintenance', label: 'Monthly Maintenance' },
                    { value: 'LowBalance', label: 'Low Balance Penalty' },
                    { value: 'Transaction', label: 'Per Transaction' },
                    { value: 'Annual', label: 'Annual Fee' },
                  ]} />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Amount</label>
                  <Input type="number" step="0.01" min="0" value={feeAmount} onChange={(e) => setFeeAmount(e.target.value)} placeholder="0.00" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Currency</label>
                  <Select
                    value={feeCurrency}
                    onChange={(e) => setFeeCurrency(e.target.value)}
                    options={[
                      { value: 'INR', label: 'INR' },
                      { value: 'USD', label: 'USD' },
                      { value: 'EUR', label: 'EUR' },
                    ]}
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={feeActive}
                    onChange={(e) => setFeeActive(e.target.checked)}
                    className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                  />
                  Active
                </label>
              </div>
            </div>
            <Button onClick={saveFeeRule} disabled={feeLoading} variant="primary">
              {feeLoading ? 'Saving...' : 'Save Fee Rule'}
            </Button>

            <div className="overflow-x-auto pt-2">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Frequency</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {feeRules.map(rule => (
                    <TableRow key={rule.ruleCode} className="border-b border-gray-100 hover:bg-gray-50">
                      <TableCell><code className="text-xs">{rule.ruleCode}</code></TableCell>
                      <TableCell>{rule.name || '—'}</TableCell>
                      <TableCell className="text-right font-mono">{formatCurrency(rule.amount, rule.currencyCode || 'INR')}</TableCell>
                      <TableCell>{rule.frequency || 'Monthly'}</TableCell>
                      <TableCell>
                        <Badge variant={rule.isActive ? 'success' : 'default'}>{rule.isActive ? 'Active' : 'Inactive'}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button size="sm" variant="outline" onClick={() => editFeeRule(rule)}>Edit</Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {feeRules.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-gray-500 py-6">No fee rules configured yet.</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        </div>
      </div>

      <Card>
        <CardHeader className="flex items-center gap-2">
          <Database className="w-5 h-5 text-primary-600" />
          <CardTitle>Chart of Accounts (GL)</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-gray-600 text-sm mb-4">System-level internal accounts in the closed-loop accounting tree. Control accounts cannot be posted to directly.</p>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Currency</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {chartOfAccounts.map((gl, i) => (
                  <TableRow key={gl.code || i} className="border-b border-gray-100 hover:bg-gray-50">
                    <TableCell><code>{gl.code}</code></TableCell>
                    <TableCell>{gl.name}</TableCell>
                    <TableCell>
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700">{gl.type}</span>
                    </TableCell>
                    <TableCell>{gl.currency}</TableCell>
                    <TableCell>
                      <Badge variant={gl.status === 'Active' ? 'success' : 'default'}>{gl.status}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
                {chartOfAccounts.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center text-gray-500 py-8">No chart of accounts found.</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <div className="card">
        <div className="p-6 border-b border-gray-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-primary-600" />
            <h3 className="text-lg font-semibold">Staff Management</h3>
          </div>
          <Link
            to="/staff/management"
            className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 bg-white hover:bg-gray-50 transition-colors"
          >
            <Shield className="w-4 h-4" />
            <span className="text-sm font-medium">Manage Staff Members</span>
          </Link>
        </div>
        <div className="p-6">
          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <Shield className="w-5 h-5 text-gray-400 flex-shrink-0" />
              <div className="flex flex-col">
                <p className="font-medium text-gray-900 text-sm">Create Staff Users</p>
                <p className="text-sm text-gray-500">Create staff accounts with custom permissions. Each staff member gets their own login credentials and granular permissions.</p>
              </div>
            </div>
            <div className="flex items-center gap-3 mt-3">
              <Link to="/staff/management" className="inline-flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 bg-white hover:bg-gray-50 transition-colors">
                Manage Staff Users
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
