import { useState } from 'react';
import { useEod } from '@/hooks/useApi';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Alert } from '@/components/ui/Alert';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { Activity, FileText, RefreshCw, Upload, Download, Settings, Database, DollarSign, CreditCard, RotateCw } from 'lucide-react';
import { formatCurrency, formatDate } from '@/lib/utils';

export function Eod() {
  const { runTrialBalance, postFees, accrueDaily, postInterest } = useEod();
  const [tbDate, setTbDate] = useState(new Date().toISOString().split('T')[0]);
  const [tbResult, setTbResult] = useState<import('@/types').TrialBalanceResult | null>(null);
  const [recResult, setRecResult] = useState('');
  const [recSuccess, setRecSuccess] = useState(false);
  const [runningJobs, setRunningJobs] = useState<Record<string, boolean>>({});

  const handleTrialBalance = async () => {
    setRunningJobs(prev => ({ ...prev, trialBalance: true }));
    try {
      const result = await runTrialBalance(tbDate);
      setTbResult(result);
    } finally {
      setRunningJobs(prev => ({ ...prev, trialBalance: false }));
    }
  };

  const handlePostFees = async () => {
    setRunningJobs(prev => ({ ...prev, fees: true }));
    try {
      const ok = await postFees();
      alert(ok ? 'Monthly fees posted successfully.' : 'Fee posting failed.');
    } finally {
      setRunningJobs(prev => ({ ...prev, fees: false }));
    }
  };

  const handleAccrueDaily = async () => {
    setRunningJobs(prev => ({ ...prev, accrue: true }));
    try {
      const ok = await accrueDaily(tbDate);
      alert(ok ? `Daily interest accrued for ${tbDate}.` : 'Accrual failed.');
    } finally {
      setRunningJobs(prev => ({ ...prev, accrue: false }));
    }
  };

  const handlePostInterest = async () => {
    setRunningJobs(prev => ({ ...prev, interest: true }));
    try {
      const ok = await postInterest();
      alert(ok ? 'Accrued interest posted successfully.' : 'Posting failed.');
    } finally {
      setRunningJobs(prev => ({ ...prev, interest: false }));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Activity className="w-6 h-6 text-primary-600" />
          <div>
            <h1 className="text-2xl font-bold text-gray-900">EOD &amp; Reconciliation</h1>
            <p className="text-gray-500 mt-1">End-of-day batch jobs and external settlement reconciliation</p>
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <Card>
          <CardHeader className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Activity className="w-5 h-5 text-primary-600" />
              Trial Balance Verification
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-gray-600 text-sm">Night job verifying total Debits = total Credits to the exact paisa/cent.</p>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="flex-1">
                <label className="block text-sm font-medium text-gray-700 mb-1">For Date</label>
                <Input
                  type="date"
                  value={tbDate}
                  onChange={(e) => setTbDate(e.target.value)}
                />
              </div>
              <Button
                onClick={handleTrialBalance}
                disabled={runningJobs.trialBalance}
                className="w-full sm:w-auto flex items-center justify-center gap-2"
              >
                <Activity className={`w-4 h-4 ${runningJobs.trialBalance ? 'animate-spin' : ''}`} />
                {runningJobs.trialBalance ? 'Running...' : 'Run Trial Balance'}
              </Button>
            </div>
            {tbResult && (
              <div className={`p-4 rounded-lg border ${tbResult.balanced ? 'bg-success-50 border-success-200 text-success-800' : 'bg-danger-50 border-danger-200 text-danger-800'}`}>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold">{tbResult.balanced ? 'BALANCED ✓' : 'OUT OF BALANCE ✗'}</p>
                    <p className="text-sm text-gray-600 mt-1">
                      Debits: {formatCurrency(tbResult.totalDebits)} | Credits: {formatCurrency(tbResult.totalCredits)} | Diff: {formatCurrency(tbResult.difference)}
                    </p>
                    <p className="text-sm text-gray-600">Journals: {tbResult.journalCount}</p>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-primary-600" />
              External Settlement Reconciliation
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-gray-600 text-sm">Upload mock CSV/JSON bank settlement file; matches external reference IDs against internal ledger and flags mismatches into Suspense GL.</p>
            <div className="flex gap-2">
              <Input type="file" accept=".csv,.json" className="flex-1" />
              <Button variant="outline">Reconcile (Demo)</Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-primary-600" />
              Account Statements
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-gray-600 text-sm">Generate monthly PDF/CSV bank statements with opening balance, itemized debits/credits, running balance, and closing balance.</p>
            <Button className="w-full flex items-center justify-center gap-2">
              <Download className="w-4 h-4" />
              Generate Statement
            </Button>
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Settings className="w-5 h-5 text-primary-600" />
              EOD Job Controls
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Button className="flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-lg hover:shadow-xl transition-all duration-200 border-0" onClick={handlePostFees} disabled={runningJobs.fees}>
                <DollarSign className="w-5 h-5" />
                Post Monthly Fees
              </Button>
              <Button className="flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-lg hover:shadow-xl transition-all duration-200 border-0" onClick={handleAccrueDaily} disabled={runningJobs.accrue}>
                <RotateCw className="w-5 h-5" />
                Accrue Daily Interest
              </Button>
              <Button className="flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-lg hover:shadow-xl transition-all duration-200 border-0" onClick={handlePostInterest} disabled={runningJobs.interest}>
                <CreditCard className="w-5 h-5" />
                Post Accrued Interest
              </Button>
              <Button className="flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-lg hover:shadow-xl transition-all duration-200 border-0" onClick={() => { handlePostFees(); handleAccrueDaily(); handlePostInterest(); }} disabled={runningJobs.fees || runningJobs.accrue || runningJobs.interest}>
                <Database className="w-5 h-5" />
                Run All EOD Jobs
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}