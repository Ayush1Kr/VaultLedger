import { useCallback, useEffect, useMemo, useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Alert } from '@/components/ui/Alert';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Download, FileText, Eye, Loader2, Printer } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { accountApi, statementApi } from '@/services/api';
import { useAuth } from '@/hooks/useAuth';
import type { Account, AccountStatement } from '@/types';

function formatStatementDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
}

export function Statements() {
  const { user } = useAuth();
  const isCustomer = user?.type === 'Customer';

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [accountId, setAccountId] = useState('');
  const [statementMonth, setStatementMonth] = useState(new Date().toISOString().slice(0, 7));
  const [statement, setStatement] = useState<AccountStatement | null>(null);
  const [accountsLoading, setAccountsLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState<'csv' | 'pdf' | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let cancelled = false;
    const loadAccounts = async () => {
      setAccountsLoading(true);
      setError('');
      try {
        const data = isCustomer ? await accountApi.getMyAccounts() : await accountApi.getAll();
        if (cancelled) return;
        const list = (data || []) as Account[];
        setAccounts(list);
        if (list.length > 0) {
          setAccountId((current) => current || String(list[0].id));
        }
      } catch (err: any) {
        if (cancelled) return;
        setError(err?.response?.data?.error || err?.message || 'Failed to load accounts');
      } finally {
        if (!cancelled) setAccountsLoading(false);
      }
    };
    loadAccounts();
    return () => {
      cancelled = true;
    };
  }, [isCustomer]);

  const selectedAccount = accounts.find((account) => String(account.id) === accountId);

  const parsedPeriod = useMemo(() => {
    const [yearStr, monthStr] = statementMonth.split('-');
    const year = Number(yearStr);
    const month = Number(monthStr);
    return { year, month };
  }, [statementMonth]);

  const handlePreview = useCallback(async () => {
    setError('');
    setMessage('');
    if (!accountId) {
      setError('Select an account first.');
      return;
    }
    if (!parsedPeriod.year || !parsedPeriod.month) {
      setError('Select a valid month.');
      return;
    }
    setLoading(true);
    try {
      const data = await statementApi.get(Number(accountId), parsedPeriod.year, parsedPeriod.month);
      setStatement(data as AccountStatement);
    } catch (err: any) {
      setStatement(null);
      setError(err?.response?.data?.error || err?.message || 'Failed to generate statement');
    } finally {
      setLoading(false);
    }
  }, [accountId, parsedPeriod]);

  const handleDownload = async (format: 'csv' | 'pdf') => {
    setError('');
    setMessage('');
    if (!accountId) {
      setError('Select an account first.');
      return;
    }
    if (!parsedPeriod.year || !parsedPeriod.month) {
      setError('Select a valid month.');
      return;
    }
    setDownloading(format);
    try {
      const blob = format === 'csv'
        ? await statementApi.downloadCsv(Number(accountId), parsedPeriod.year, parsedPeriod.month)
        : await statementApi.downloadPdf(Number(accountId), parsedPeriod.year, parsedPeriod.month);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `statement-${selectedAccount?.accountNumber || accountId}-${parsedPeriod.year}-${String(parsedPeriod.month).padStart(2, '0')}.${format}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setMessage(`${format.toUpperCase()} statement downloaded.`);
    } catch (err: any) {
      setError(err?.response?.data?.error || err?.message || `Failed to download ${format.toUpperCase()} statement`);
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FileText className="w-6 h-6 text-primary-600" />
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Account Statements</h1>
            <p className="text-gray-500 mt-1">Generate monthly PDF/CSV bank statements</p>
          </div>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-primary-600" />
            Monthly Statement Generation
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-gray-600">Generate monthly PDF/CSV bank statements with opening balance, itemized debits/credits, running balance, and closing balance.</p>

          {error && <Alert variant="danger">{error}</Alert>}
          {message && <Alert variant="success">{message}</Alert>}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Account</label>
              <Select
                value={accountId}
                onChange={(e) => {
                  setAccountId(e.target.value);
                  setStatement(null);
                }}
                disabled={accountsLoading || accounts.length === 0}
                options={accounts.map((account) => ({
                  value: String(account.id),
                  label: `${account.accountNumber} - ${account.accountType} (${account.currency})`,
                }))}
                placeholder={accountsLoading ? 'Loading accounts...' : 'Select account'}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Month</label>
              <Input type="month" value={statementMonth} onChange={(e) => setStatementMonth(e.target.value)} />
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1 flex items-center justify-center gap-2"
                onClick={handlePreview}
                disabled={loading || !accountId}
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Eye className="w-4 h-4" />}
                Preview
              </Button>
              <Button
                variant="primary"
                className="flex-1 flex items-center justify-center gap-2"
                onClick={() => handleDownload('csv')}
                disabled={downloading !== null || !accountId}
              >
                {downloading === 'csv' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                CSV
              </Button>
              <Button
                variant="secondary"
                className="flex-1 flex items-center justify-center gap-2"
                onClick={() => handleDownload('pdf')}
                disabled={downloading !== null || !accountId}
              >
                {downloading === 'pdf' ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
                PDF
              </Button>
            </div>
          </div>

          {!accountsLoading && accounts.length === 0 && (
            <Alert variant="info">No accounts are available for statement generation.</Alert>
          )}
        </CardContent>
      </Card>

      <Card className="mt-6">
        <CardHeader className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            <Eye className="w-5 h-5 text-primary-600" />
            Statement Preview
          </CardTitle>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={handlePreview} disabled={loading || !accountId}>
              <Eye className="w-4 h-4 mr-1" />
              Refresh
            </Button>
            <Button variant="outline" size="sm" onClick={() => window.print()} disabled={!statement}>
              <Printer className="w-4 h-4 mr-1" />
              Print
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {!statement ? (
            <div className="text-center text-gray-500 py-10">
              Select an account and month, then click <strong>Preview</strong> to load the real ledger statement.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4 text-sm">
                <div className="p-3 bg-gray-50 rounded-lg">
                  <p className="text-gray-500">Account</p>
                  <p className="font-mono font-semibold">{statement.accountNumber}</p>
                </div>
                <div className="p-3 bg-gray-50 rounded-lg">
                  <p className="text-gray-500">Period</p>
                  <p className="font-medium">{formatStatementDate(statement.startDate)} - {formatStatementDate(statement.endDate)}</p>
                </div>
                <div className="p-3 bg-gray-50 rounded-lg">
                  <p className="text-gray-500">Opening Balance</p>
                  <p className="font-mono font-semibold">{formatCurrency(statement.openingBalance, statement.currencyCode)}</p>
                </div>
                <div className="p-3 bg-gray-50 rounded-lg">
                  <p className="text-gray-500">Closing Balance</p>
                  <p className="font-mono font-semibold">{formatCurrency(statement.closingBalance, statement.currencyCode)}</p>
                </div>
              </div>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Reference</TableHead>
                      <TableHead>Narration</TableHead>
                      <TableHead className="text-right">Debit</TableHead>
                      <TableHead className="text-right">Credit</TableHead>
                      <TableHead className="text-right">Running Balance</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {statement.transactions.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center text-gray-500 py-8">
                          No transactions found for this period.
                        </TableCell>
                      </TableRow>
                    )}
                    {statement.transactions.map((row, index) => (
                      <TableRow key={`${row.referenceNumber}-${index}`} className="border-b border-gray-100 hover:bg-gray-50">
                        <TableCell>{formatStatementDate(row.date)}</TableCell>
                        <TableCell className="font-mono text-xs">{row.referenceNumber}</TableCell>
                        <TableCell>{row.narration || '—'}</TableCell>
                        <TableCell className="text-right text-red-600 font-mono">
                          {row.entryType === 'Debit' ? formatCurrency(row.amount, statement.currencyCode) : '—'}
                        </TableCell>
                        <TableCell className="text-right text-green-600 font-mono">
                          {row.entryType === 'Credit' ? formatCurrency(row.amount, statement.currencyCode) : '—'}
                        </TableCell>
                        <TableCell className="text-right font-mono font-bold">
                          {formatCurrency(row.runningBalance, statement.currencyCode)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
