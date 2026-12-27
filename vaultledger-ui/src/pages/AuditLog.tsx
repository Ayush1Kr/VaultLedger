import { useEffect, useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { Shield, RefreshCw, CheckCircle, XCircle, Hash, Download } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { formatDate } from '@/lib/utils';
import { auditApi } from '@/services/api';
import type { AuditLog } from '@/types';

function csvCell(value: unknown): string {
  const text = value == null ? '' : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob(['\uFEFF' + content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function AuditLog() {
  const [verifyResult, setVerifyResult] = useState<{ valid: boolean; message: string } | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [verifiedAt, setVerifiedAt] = useState<string>('');

  const handleFetchLogs = async () => {
    setLoading(true);
    setError('');
    setMessage('');
    try {
      const data = await auditApi.getLogs();
      setLogs(data || []);
    } catch (err: any) {
      setError(err?.response?.data?.error || err?.message || 'Failed to fetch audit logs');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    handleFetchLogs();
  }, []);

  const handleVerifyChain = async () => {
    setVerifying(true);
    setError('');
    setMessage('');
    try {
      const result = await auditApi.verifyChain();
      setVerifyResult(result);
      setVerifiedAt(new Date().toISOString());
    } catch (err: any) {
      setVerifyResult(null);
      setError(err?.response?.data?.error || err?.message || 'Chain verification failed');
    } finally {
      setVerifying(false);
    }
  };

  const handleExportLogs = () => {
    if (logs.length === 0) {
      setError('Load audit logs before exporting.');
      return;
    }
    setError('');
    const header = ['Timestamp', 'Entity', 'Entity ID', 'Action', 'Changed By', 'Previous Hash', 'Current Hash', 'Payload', 'Journal Header ID'];
    const rows = logs.map(log => [
      log.changedAt,
      log.entityType,
      log.entityId,
      log.action,
      log.changedBy,
      log.previousHash || '',
      log.currentHash,
      log.payloadJson || '',
      log.journalHeaderId ?? '',
    ].map(csvCell).join(','));
    downloadFile([header.join(','), ...rows].join('\r\n'), `audit-log-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8');
    setMessage(`Exported ${logs.length} audit log entries to CSV.`);
  };

  const handleExportReport = () => {
    setError('');
    const lines = [
      'VaultLedger Audit Chain Verification Report',
      `Generated: ${new Date().toISOString()}`,
      `Entries loaded: ${logs.length}`,
      `Last verification: ${verifiedAt || 'Not run'}`,
      `Result: ${verifyResult ? (verifyResult.valid ? 'VALID' : 'INVALID') : 'NOT VERIFIED'}`,
      `Message: ${verifyResult?.message || 'Run verification to include a result.'}`,
    ];
    downloadFile(lines.join('\r\n'), `audit-verification-report-${new Date().toISOString().slice(0, 10)}.txt`, 'text/plain;charset=utf-8');
    setMessage('Verification report exported.');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Shield className="w-6 h-6 text-primary-600" />
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Cryptographic Audit Trail</h1>
            <p className="text-gray-500 mt-1">Hash-chained immutable audit log for tamper detection</p>
          </div>
        </div>
        <Button variant="outline" onClick={handleFetchLogs} disabled={loading || verifying}>
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          {loading ? 'Loading...' : 'Refresh Logs'}
        </Button>
      </div>

      {error && <Alert variant="danger">{error}</Alert>}
      {message && <Alert variant="success" dismissible onDismiss={() => setMessage('')}>{message}</Alert>}

      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            <Hash className="w-5 h-5 text-primary-600" />
            Hash-Chained Audit Log
          </CardTitle>
          <Button variant="outline" onClick={handleVerifyChain} disabled={verifying}>
            <RefreshCw className={`w-4 h-4 ${verifying ? 'animate-spin' : ''}`} />
            Verify Chain Integrity
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-gray-600">Every state change stores <code className="bg-gray-100 px-1.5 py-0.5 rounded text-sm font-mono">PreviousHash</code> + <code className="bg-gray-100 px-1.5 py-0.5 rounded text-sm font-mono">SHA256(CurrentPayload + PreviousHash)</code> so any direct database tampering can be detected instantly.</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 bg-gray-50 rounded-lg border-l-4 border-l-primary-500">
              <p className="font-medium text-gray-900 mb-1">Append-Only</p>
              <p className="text-sm text-gray-600">No UPDATE/DELETE on ledger tables. Mistakes fixed only via Reversal/Contra entries.</p>
            </div>
            <div className="p-4 bg-gray-50 rounded-lg border-l-4 border-l-success-500">
              <p className="font-medium text-gray-900 mb-1">Hash Chain</p>
              <p className="text-sm text-gray-600">SHA256(CurrentPayload + PreviousHash) creates immutable chain.</p>
            </div>
            <div className="p-4 bg-gray-50 rounded-lg border-l-4 border-l-warning-500">
              <p className="font-medium text-gray-900 mb-1">Tamper Detection</p>
              <p className="text-sm text-gray-600">Any direct DB tampering breaks the hash chain instantly.</p>
            </div>
          </div>
          {verifyResult && (
            <Alert variant={verifyResult.valid ? 'success' : 'danger'}>
              <div className="flex items-center gap-2">
                {verifyResult.valid ? (
                  <CheckCircle className="w-5 h-5 text-success-600" />
                ) : (
                  <XCircle className="w-5 h-5 text-danger-600" />
                )}
                <span>{verifyResult.message}</span>
              </div>
            </Alert>
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={handleVerifyChain} disabled={verifying}>
              <RefreshCw className={`w-4 h-4 ${verifying ? 'animate-spin' : ''}`} />
              Run Full Verification
            </Button>
            <Button variant="outline" onClick={handleExportLogs}>
              <Download className="w-4 h-4" />
              Export Audit Log (CSV)
            </Button>
            <Button variant="outline" onClick={handleExportReport}>
              <Download className="w-4 h-4" />
              Export Verification Report
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <RefreshCw className="w-5 h-5 text-primary-600" />
            Recent Audit Entries ({logs.length})
          </CardTitle>
          <Button variant="outline" size="sm" onClick={handleFetchLogs} disabled={loading || verifying}>
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Timestamp</TableHead>
                  <TableHead>Entity</TableHead>
                  <TableHead>Entity ID</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Changed By</TableHead>
                  <TableHead>Payload</TableHead>
                  <TableHead>Hash Chain</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.length > 0 ? (
                  logs.map((e, i) => (
                    <TableRow key={e.id ?? i} className="border-b border-gray-100 hover:bg-gray-50">
                      <TableCell className="text-gray-500 text-sm">{formatDate(e.changedAt)}</TableCell>
                      <TableCell><Badge variant="default">{e.entityType}</Badge></TableCell>
                      <TableCell>#{e.entityId}</TableCell>
                      <TableCell><Badge variant="default">{e.action}</Badge></TableCell>
                      <TableCell className="text-gray-500">{e.changedBy}</TableCell>
                      <TableCell className="text-xs text-gray-500 max-w-[200px] truncate" title={e.payloadJson}>{e.payloadJson}</TableCell>
                      <TableCell className="font-mono text-xs text-gray-500 max-w-[150px] truncate" title={e.currentHash}>{e.currentHash}</TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-gray-500 py-8">
                      {loading ? 'Loading audit logs...' : 'No audit logs found.'}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <RefreshCw className="w-5 h-5 text-primary-600" />
            Chain Verification
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="p-4 bg-primary-50 border border-primary-200 rounded-lg">
            <p className="font-medium text-primary-800 mb-2">Chain Verification Process</p>
            <ul className="list-disc list-inside text-sm text-gray-600 mt-2 space-y-1">
              <li>Recompute SHA256(payload + previousHash) for each entry in sequence</li>
              <li>Compare computed hash with stored CurrentHash</li>
              <li>Verify PreviousHash matches previous entry's CurrentHash</li>
              <li>Any mismatch = tampering detected</li>
            </ul>
          </div>
          <div className="p-4 bg-gray-50 rounded-lg">
            <p className="font-medium text-gray-900 mb-2">
              Last Verification: {verifiedAt ? formatDate(verifiedAt) : 'Not yet run'}
            </p>
            {verifyResult ? (
              <p className={`font-mono ${verifyResult.valid ? 'text-success-600' : 'text-danger-600'}`}>
                {verifyResult.valid ? '✓ Chain Valid' : '✗ Chain Invalid'}
              </p>
            ) : (
              <p className="text-gray-500 font-mono">Click "Run Full Verification" to verify chain integrity</p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
