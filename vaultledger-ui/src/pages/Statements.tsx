import { useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Alert } from '@/components/ui/Alert';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Download, FileText, Calendar, Printer, Eye } from 'lucide-react';
import { formatCurrency, formatDate } from '@/lib/utils';

export function Statements() {
  const [accountNumber, setAccountNumber] = useState('');
  const [statementMonth, setStatementMonth] = useState(new Date().toISOString().split('T')[0].slice(0, 7));
  const [stmtResult, setStmtResult] = useState('');

  const handleDownloadCsv = () => {
    setStmtResult('CSV statement for ' + accountNumber + ' for ' + statementMonth + ' generated and downloaded.');
    setTimeout(() => setStmtResult(''), 3000);
  };

  const handleDownloadPdf = () => {
    setStmtResult('PDF statement for ' + accountNumber + ' for ' + statementMonth + ' generated and downloaded.');
    setTimeout(() => setStmtResult(''), 3000);
  };

  const demoRows = [
    { date: '01 Dec 2024', narration: 'Opening Balance', debit: null, credit: null, balance: 10000 },
    { date: '05 Dec 2024', narration: 'ATM Withdrawal', debit: 500, credit: null, balance: 9500 },
    { date: '07 Dec 2024', narration: 'UPI Payment to Merchant XYZ', debit: 1200, credit: null, balance: 8300 },
    { date: '10 Dec 2024', narration: 'POS Payment - Amazon India', debit: 2450, credit: null, balance: 5850 },
    { date: '12 Dec 2024', narration: 'Salary Credit - ACME Corp', debit: null, credit: 50000, balance: 55850 },
    { date: '15 Dec 2024', narration: 'NEFT Transfer to John Doe', debit: 10000, credit: null, balance: 45850 },
    { date: '15 Dec 2024', narration: 'Interest Credit', debit: null, credit: 125.50, balance: 45975.50 },
    { date: '20 Dec 2024', narration: 'IMPS Transfer from Jane Smith', debit: null, credit: 5000, balance: 50975.50 },
    { date: '25 Dec 2024', narration: 'Bill Payment - Electricity', debit: 2350, credit: null, balance: 48625.50 },
    { date: '31 Dec 2024', narration: 'Closing Balance', debit: null, credit: null, balance: 13300.50 },
  ];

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
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Account Number</label>
              <Input value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} placeholder="e.g., ACC-001" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Month</label>
              <Input type="month" value={statementMonth} onChange={(e) => setStatementMonth(e.target.value)} />
            </div>
            <div className="flex items-end gap-2">
              <Button className="flex-1 flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-lg hover:shadow-xl transition-all duration-200 border-0" onClick={handleDownloadCsv}>
                <Download className="w-4 h-4" />
                Download CSV
              </Button>
              <Button variant="outline" className="flex-1 flex items-center justify-center gap-2" onClick={handleDownloadPdf}>
                <FileText className="w-4 h-4" />
                Download PDF
              </Button>
            </div>
            {stmtResult && <div className="p-4 bg-success-50 border border-success-200 text-success-800 rounded-lg col-span-3">{stmtResult}</div>}
          </div>
        </CardContent>
      </Card>

      <Card className="mt-6">
        <CardHeader className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Eye className="w-5 h-5 text-primary-600" />
            Statement Preview (Demo)
          </CardTitle>
          <div className="flex gap-2">
            <Button variant="outline" size="sm">
              <Eye className="w-4 h-4 mr-1" />
              Preview
            </Button>
            <Button variant="outline" size="sm">
              <Printer className="w-4 h-4 mr-1" />
              Print
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Narration</TableHead>
                  <TableHead className="text-right">Debit</TableHead>
                  <TableHead className="text-right">Credit</TableHead>
                  <TableHead className="text-right">Running Balance</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {demoRows.map((row, i) => (
                  <TableRow key={i} className={'border-b border-gray-100 hover:bg-gray-50 ' + (row.narration === 'Opening Balance' || row.narration === 'Closing Balance' ? 'bg-gray-50 font-bold' : '')}>
                    <TableCell>{row.date}</TableCell>
                    <TableCell>{row.narration}</TableCell>
                    <TableCell className="text-right text-red-600 font-mono">{row.debit !== null ? '₹' + row.debit.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—'}</TableCell>
                    <TableCell className="text-right text-green-600 font-mono">{row.credit !== null ? '₹' + row.credit.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—'}</TableCell>
                    <TableCell className="text-right font-mono font-bold">₹{row.balance.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}