import { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { Alert } from '@/components/ui/Alert';
import { Settings, DollarSign, CreditCard, Database, Users, Shield, Key, SlidersHorizontal, UserPlus } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { api } from '@/services/api';
import { Link } from 'react-router-dom';

export function Admin() {
  const [savingsRate, setSavingsRate] = useState('0.04');
  const [savingsRateLoading, setSavingsRateLoading] = useState(false);
  const [feeCode, setFeeCode] = useState('');
  const [feeAmount, setFeeAmount] = useState('');
  const [feeType, setFeeType] = useState('Maintenance');
  const [feeLoading, setFeeLoading] = useState(false);
  const [rateError, setRateError] = useState('');
  const [rateSuccess, setRateSuccess] = useState('');
  const [feeError, setFeeError] = useState('');
  const [feeSuccess, setFeeSuccess] = useState('');
  const [chartOfAccounts, setChartOfAccounts] = useState<Array<{ code: string; name: string; type: string; currency: string; status: string }>>([]);

  useEffect(() => {
    fetchInterestRate();
    fetchFeeRules();
    fetchChartOfAccounts();
  }, []);

  const fetchInterestRate = async () => {
    try {
      const data = await api.get<{ rate: number }>('/admin/interest-rate');
      setSavingsRate(data.rate?.toString() || '0.04');
    } catch (err) {
      console.error('Failed to fetch interest rate:', err);
    }
  };

  const saveInterestRate = async () => {
    setRateError('');
    setRateSuccess('');
    setSavingsRateLoading(true);
    try {
      await api.put('/admin/interest-rate', { rate: parseFloat(savingsRate), updatedBy: 'web' });
      setRateSuccess('Interest rate saved successfully!');
      fetchInterestRate();
    } catch (err: any) {
      setRateError(err.response?.data?.error || err.message || 'Failed to save interest rate');
    } finally {
      setSavingsRateLoading(false);
    }
  };

  const fetchFeeRules = async () => {
    try {
      const rules = await api.get<any[]>('/admin/fees');
      if (rules && rules.length > 0) {
        const rule = rules[0];
        setFeeCode(rule.ruleCode || '');
        setFeeAmount(rule.amount?.toString() || '');
        setFeeType(rule.frequency || 'Maintenance');
      }
    } catch (err) {
      console.error('Failed to fetch fee rules:', err);
    }
  };

  const saveFeeRule = async () => {
    setFeeError('');
    setFeeSuccess('');
    setFeeLoading(true);
    try {
      await api.put(`/admin/fees/${feeCode || 'MAINT-FEE'}`, {
        amount: parseFloat(feeAmount || '0'),
        currencyCode: 'INR',
        name: feeType,
        frequency: feeType,
        isActive: true,
      });
      setFeeSuccess('Fee rule saved successfully!');
    } catch (err: any) {
      setFeeError(err.response?.data?.error || err.message || 'Failed to save fee rule');
    } finally {
      setFeeLoading(false);
    }
  };

  const fetchChartOfAccounts = async () => {
    try {
      const accounts = await api.get<any[]>('/admin/chart-of-accounts');
      setChartOfAccounts(
        (accounts || []).map((a: any) => ({
          code: a.accountCode || a.code,
          name: a.accountName || a.name,
          type: a.accountType || a.type,
          currency: a.currencyCode || a.currency,
          status: a.status || 'Active',
        }))
      );
    } catch (err) {
      console.error('Failed to fetch chart of accounts:', err);
    }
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
      </div>

      {rateError && <Alert variant="danger" className="mb-4">{rateError}</Alert>}
      {rateSuccess && <Alert variant="success" className="mb-4">{rateSuccess}</Alert>}
      {feeError && <Alert variant="danger" className="mb-4">{feeError}</Alert>}
      {feeSuccess && <Alert variant="success" className="mb-4">{feeSuccess}</Alert>}

      <div className="grid lg:grid-cols-3 gap-6">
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
                <div className="p-3 bg-gray-50 rounded-lg font-mono text-lg">{savingsRate}% p.a. (Daily: {(parseFloat(savingsRate) / 365).toFixed(4)}%)</div>
              </div>
            </div>
            <Button
              onClick={saveInterestRate}
              disabled={savingsRateLoading}
              className="w-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-lg hover:shadow-xl transition-all duration-200 border-0"
            >
              {savingsRateLoading ? 'Saving...' : 'Save Interest Rate'}
            </Button>
          </div>
        </div>

        <div className="card">
          <div className="p-6 border-b border-gray-200 flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-primary-600" />
            <h3 className="text-lg font-semibold">Fee Rule Configuration</h3>
          </div>
          <div className="p-6 space-y-4">
            <p className="text-gray-600 text-sm">Monthly maintenance fees, low-balance penalties, transaction fee tiers.</p>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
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
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Amount</label>
                  <Input type="number" step="0.01" value={feeAmount} onChange={(e) => setFeeAmount(e.target.value)} placeholder="0.00" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Currency</label>
                  <Select value="INR" options={[
                    { value: 'INR', label: 'INR' },
                    { value: 'USD', label: 'USD' },
                    { value: 'EUR', label: 'EUR' },
                  ]} />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Applies To</label>
                <Select value="Savings" options={[
                  { value: 'Savings', label: 'Savings Accounts' },
                  { value: 'Current', label: 'Current Accounts' },
                  { value: 'All', label: 'All Account Types' },
                ]} />
              </div>
              <div className="flex gap-2">
                <label className="flex items-center gap-2">
                  <input type="checkbox" className="rounded border-gray-300 text-primary-600 focus:ring-primary-500" /> Active
                </label>
                <label className="flex items-center gap-2 ml-4">
                  <input type="checkbox" className="rounded border-gray-300 text-primary-600 focus:ring-primary-500" /> Apply to dormant accounts
                </label>
              </div>
            </div>
            <Button
              onClick={saveFeeRule}
              disabled={feeLoading}
              className="w-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-lg hover:shadow-xl transition-all duration-200 border-0"
            >
              {feeLoading ? 'Saving...' : 'Save Fee Rule'}
            </Button>
          </div>
        </div>

        <div className="card">
          <div className="p-6 border-b border-gray-200 flex items-center gap-2">
            <Database className="w-5 h-5 text-primary-600" />
            <h3 className="text-lg font-semibold">Chart of Accounts (GL)</h3>
          </div>
          <div className="p-6">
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
                    <TableRow key={i} className="border-b border-gray-100 hover:bg-gray-50">
                      <TableCell><code>{gl.code}</code></TableCell>
                      <TableCell>{gl.name}</TableCell>
                      <TableCell><span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700">{gl.type}</span></TableCell>
                      <TableCell>{gl.currency}</TableCell>
                      <TableCell><span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-success-50 text-success-700">{gl.status}</span></TableCell>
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
          </div>
        </div>
      </div>

      {/* Staff Management */}
      <div className="card mt-6">
        <div className="p-6 border-b border-gray-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-primary-600" />
            <h3 className="text-lg font-semibold">Staff Management</h3>
          </div>
          <a href="/staff/management" className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors">
            <Shield className="w-4 h-4 text-gray-600 hover:text-primary-600" />
            <span className="text-sm font-medium text-gray-600 hover:text-primary-600">Manage Staff Members</span>
          </a>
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
              <a href="/staff/management" className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors">
                Manage Staff Users
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
