import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useEod } from '@/hooks/useApi';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Alert } from '@/components/ui/Alert';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { Activity, FileText, Upload, Download, Settings, Database, DollarSign, CreditCard, RotateCw, Loader2 } from 'lucide-react';
import { formatCurrency, formatDate } from '@/lib/utils';
import { eodApiExtended } from '@/services/api';
import type { EODJobRun, TrialBalanceResult } from '@/types';

interface ReconciliationExceptionRow {
  id: number;
  externalReferenceId: string;
  exceptionType: string;
  description: string;
  externalAmount?: number | null;
  internalAmount?: number | null;
  status: string;
  createdAt: string;
  resolvedAt?: string | null;
  resolvedBy?: string | null;
}

interface ReconciliationSummary {
  processed: number;
  matched: number;
  exceptions: number;
  exceptionsList: Array<{
    id: number;
    externalReferenceId: string;
    exceptionType: string;
    description: string;
    externalAmount?: number | null;
    internalAmount?: number | null;
  }>;
}

export function Eod() {
  const { runTrialBalance, postFees, accrueDaily, postInterest } = useEod();
  const { user, hasPermission } = useAuth();
  const [tbDate, setTbDate] = useState(new Date().toISOString().split('T')[0]);
  const [tbResult, setTbResult] = useState<TrialBalanceResult | null>(null);
  const [runningJobs, setRunningJobs] = useState<Record<string, boolean>>({});
  const [feedback, setFeedback] = useState<{ type: 'success' | 'danger' | 'info'; message: string } | null>(null);

  const [jobs, setJobs] = useState<EODJobRun[]>([]);
  const [exceptions, setExceptions] = useState<ReconciliationExceptionRow[]>([]);
  const [loadingLists, setLoadingLists] = useState(false);
  const [reconcileFile, setReconcileFile] = useState<File | null>(null);
  const [reconciling, setReconciling] = useState(false);
  const [reconResult, setReconResult] = useState<ReconciliationSummary | null>(null);
  const [resolvingId, setResolvingId] = useState<number | null>(null);

  const canRun = hasPermission('eod.run');

  const loadOperations = useCallback(async () => {
    setLoadingLists(true);
    try {
      const [jobData, exceptionData] = await Promise.all([
        eodApiExtended.getJobs().catch(() => []),
        eodApiExtended.getExceptions().catch(() => []),
      ]);
      setJobs((jobData || []) as EODJobRun[]);
      setExceptions((exceptionData || []) as ReconciliationExceptionRow[]);
    } finally {
      setLoadingLists(false);
    }
  }, []);

  useEffect(() => {
    loadOperations();
  }, [loadOperations]);

  const handleTrialBalance = async () => {
    setRunningJobs(prev => ({ ...prev, trialBalance: true }));
    setFeedback(null);
    try {
      const response = await runTrialBalance(tbDate);
      const result = response.success ? response.data : null;
      if (result) {
        setTbResult(result);
        setFeedback({
          type: result.balanced ? 'success' : 'danger',
          message: result.balanced
            ? `Trial balance is balanced for ${tbDate}.`
            : `Trial balance is out of balance by ${formatCurrency(result.difference)}.`,
        });
      } else {
        setTbResult(null);
        setFeedback({ type: 'danger', message: response.error || 'Trial balance job failed.' });
      }
      await loadOperations();
    } finally {
      setRunningJobs(prev => ({ ...prev, trialBalance: false }));
    }
  };

  const handlePostFees = async () => {
    setRunningJobs(prev => ({ ...prev, fees: true }));
    setFeedback(null);
    try {
      const response = await postFees();
      setFeedback({
        type: response.success ? 'success' : 'danger',
        message: response.success ? 'Monthly fees posted successfully.' : (response.error || 'Fee posting failed.'),
      });
      await loadOperations();
    } finally {
      setRunningJobs(prev => ({ ...prev, fees: false }));
    }
  };

  const handleAccrueDaily = async () => {
    setRunningJobs(prev => ({ ...prev, accrue: true }));
    setFeedback(null);
    try {
      const response = await accrueDaily(tbDate);
      setFeedback({
        type: response.success ? 'success' : 'danger',
        message: response.success ? `Daily interest accrued for ${tbDate}.` : (response.error || 'Accrual failed.'),
      });
      await loadOperations();
    } finally {
      setRunningJobs(prev => ({ ...prev, accrue: false }));
    }
  };

  const handlePostInterest = async () => {
    setRunningJobs(prev => ({ ...prev, interest: true }));
    setFeedback(null);
    try {
      const response = await postInterest();
      setFeedback({
        type: response.success ? 'success' : 'danger',
        message: response.success ? 'Accrued interest posted successfully.' : (response.error || 'Interest posting failed.'),
      });
      await loadOperations();
    } finally {
      setRunningJobs(prev => ({ ...prev, interest: false }));
    }
  };

  const handleRunAll = async () => {
    setFeedback(null);
    await handlePostFees();
    await handleAccrueDaily();
    await handlePostInterest();
    await handleTrialBalance();
  };

  const handleReconcile = async () => {
    setFeedback(null);
    setReconResult(null);
    if (!reconcileFile) {
      setFeedback({ type: 'danger', message: 'Choose a CSV settlement file to reconcile.' });
      return;
    }
    setReconciling(true);
    try {
      const result = await eodApiExtended.reconcile(reconcileFile);
      setReconResult(result as ReconciliationSummary);
      setFeedback({
        type: (result as ReconciliationSummary).exceptions > 0 ? 'info' : 'success',
        message: `Processed ${result.processed} rows: ${result.matched} matched, ${result.exceptions} exception(s).`,
      });
      await loadOperations();
    } catch (err: any) {
      setFeedback({
        type: 'danger',
        message: err?.response?.data?.error || err?.message || 'Reconciliation failed. Check the CSV headers and values.',
      });
    } finally {
      setReconciling(false);
    }
  };

  const handleResolveException = async (id: number) => {
    setResolvingId(id);
    setFeedback(null);
    try {
      await eodApiExtended.resolveException(id, String(user?.id || user?.email || 'web'));
      setFeedback({ type: 'success', message: `Reconciliation exception #${id} resolved.` });
      await loadOperations();
    } catch (err: any) {
      setFeedback({ type: 'danger', message: err?.response?.data?.error || err?.message || 'Failed to resolve exception.' });
    } finally {
      setResolvingId(null);
    }
  };

  const statementsPath = user?.type === 'Staff' ? '/staff/statements' : '/statements';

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
        <Button variant="outline" onClick={loadOperations} disabled={loadingLists}>
          <RotateCw className={`w-4 h-4 ${loadingLists ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {feedback && <Alert variant={feedback.type}>{feedback.message}</Alert>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card>
          <CardHeader>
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
                <Input type="date" value={tbDate} onChange={(e) => setTbDate(e.target.value)} />
              </div>
              <Button
                onClick={handleTrialBalance}
                disabled={runningJobs.trialBalance || !canRun}
                variant="primary"
                className="w-full sm:w-auto flex items-center justify-center gap-2 self-end"
              >
                {runningJobs.trialBalance ? <Loader2 className="w-4 h-4 animate-spin" /> : <Activity className="w-4 h-4" />}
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
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-primary-600" />
              External Settlement Reconciliation
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-gray-600 text-sm">Upload a CSV settlement file with headers <code>externalReferenceId, amount, currencyCode, settlementDate</code>. Mismatches are recorded as exceptions.</p>
            <div className="space-y-2">
              <Input
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => setReconcileFile(e.target.files && e.target.files[0] ? e.target.files[0] : null)}
              />
              <Button variant="primary" onClick={handleReconcile} disabled={reconciling} className="w-full">
                {reconciling ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                {reconciling ? 'Reconciling...' : 'Reconcile Settlement File'}
              </Button>
            </div>
            {reconResult && (
              <div className="p-3 bg-gray-50 rounded-lg text-sm">
                <p><strong>Processed:</strong> {reconResult.processed}</p>
                <p><strong>Matched:</strong> {reconResult.matched}</p>
                <p><strong>Exceptions:</strong> {reconResult.exceptions}</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-primary-600" />
              Account Statements
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-gray-600 text-sm">Generate monthly PDF/CSV bank statements with opening balance, itemized debits/credits, running balance, and closing balance.</p>
            <Link to={statementsPath} className="block">
              <Button variant="primary" className="w-full flex items-center justify-center gap-2">
                <Download className="w-4 h-4" />
                Generate Statement
              </Button>
            </Link>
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
              <Button variant="primary" onClick={handlePostFees} disabled={runningJobs.fees || !canRun}>
                <DollarSign className="w-5 h-5" />
                Post Monthly Fees
              </Button>
              <Button variant="primary" onClick={handleAccrueDaily} disabled={runningJobs.accrue || !canRun}>
                <RotateCw className="w-5 h-5" />
                Accrue Daily Interest
              </Button>
              <Button variant="primary" onClick={handlePostInterest} disabled={runningJobs.interest || !canRun}>
                <CreditCard className="w-5 h-5" />
                Post Accrued Interest
              </Button>
              <Button variant="primary" onClick={handleRunAll} disabled={runningJobs.fees || runningJobs.accrue || runningJobs.interest || runningJobs.trialBalance || !canRun}>
                <Database className="w-5 h-5" />
                Run All EOD Jobs
              </Button>
            </div>
            {!canRun && (
              <p className="text-sm text-gray-500 mt-3">You need the <code>eod.run</code> permission to execute EOD jobs.</p>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Reconciliation Exceptions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Reference</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead className="text-right">External</TableHead>
                    <TableHead className="text-right">Internal</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {exceptions.map((exception) => (
                    <TableRow key={exception.id} className="border-b border-gray-100 hover:bg-gray-50">
                      <TableCell className="font-mono text-xs">{exception.externalReferenceId}</TableCell>
                      <TableCell><Badge variant="warning">{exception.exceptionType}</Badge></TableCell>
                      <TableCell className="text-sm max-w-xs">{exception.description}</TableCell>
                      <TableCell className="text-right font-mono text-sm">{exception.externalAmount != null ? exception.externalAmount.toFixed(2) : '—'}</TableCell>
                      <TableCell className="text-right font-mono text-sm">{exception.internalAmount != null ? exception.internalAmount.toFixed(2) : '—'}</TableCell>
                      <TableCell>
                        <Badge variant={exception.status === 'Resolved' ? 'success' : 'warning'}>{exception.status}</Badge>
                      </TableCell>
                      <TableCell className="text-sm text-gray-500">{exception.createdAt ? formatDate(exception.createdAt) : '—'}</TableCell>
                      <TableCell className="text-right">
                        {exception.status !== 'Resolved' ? (
                          <Button
                            size="sm"
                            variant="success"
                            onClick={() => handleResolveException(exception.id)}
                            disabled={resolvingId === exception.id}
                          >
                            {resolvingId === exception.id ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                            Resolve
                          </Button>
                        ) : (
                          <span className="text-sm text-gray-400">Resolved</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                  {exceptions.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center text-gray-500 py-8">
                        {loadingLists ? 'Loading exceptions...' : 'No reconciliation exceptions.'}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Recent EOD Job Runs</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Job Type</TableHead>
                    <TableHead>Run Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Started</TableHead>
                    <TableHead>Completed</TableHead>
                    <TableHead>Error</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {jobs.map((job) => (
                    <TableRow key={job.id} className="border-b border-gray-100 hover:bg-gray-50">
                      <TableCell>{job.jobType}</TableCell>
                      <TableCell>{job.runDate ? new Date(job.runDate).toLocaleDateString() : '—'}</TableCell>
                      <TableCell>
                        <Badge variant={job.status === 'Completed' ? 'success' : job.status === 'Failed' ? 'danger' : 'warning'}>{job.status}</Badge>
                      </TableCell>
                      <TableCell className="text-sm text-gray-500">{job.startedAt ? formatDate(job.startedAt) : '—'}</TableCell>
                      <TableCell className="text-sm text-gray-500">{job.completedAt ? formatDate(job.completedAt) : '—'}</TableCell>
                      <TableCell className="text-sm text-danger-600">{job.errorMessage || '—'}</TableCell>
                    </TableRow>
                  ))}
                  {jobs.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-gray-500 py-8">
                        {loadingLists ? 'Loading job runs...' : 'No EOD job runs recorded yet.'}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
