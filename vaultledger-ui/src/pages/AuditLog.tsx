import { useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { Shield, RefreshCw, AlertTriangle, CheckCircle, XCircle, Hash, Download } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { formatDate } from '@/lib/utils';
import { auditApi } from '@/services/api';
import type { AuditLog } from '@/types';

export function AuditLog() {
  const [verifyResult, setVerifyResult] = useState<{ valid: boolean; message: string } | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(false);

  const handleVerifyChain = async () => {
    setVerifying(true);
    try {
      const result = await auditApi.verifyChain() as { valid: boolean; message: string };
      setVerifyResult(result);
      if (result.valid) {
        alert('✓ ' + result.message);
      } else {
        alert('✗ ' + result.message);
      }
    } catch (err) {
      alert('Verification failed: ' + (err instanceof Error ? err.message : 'Unknown error'));
    } finally {
      setVerifying(false);
    }
  };

  const handleFetchLogs = async () => {
    setLoading(true);
    try {
      const data = await auditApi.getLogs();
      setLogs(data || []);
    } catch (err) {
      console.error('Failed to fetch audit logs:', err);
    } finally {
      setLoading(false);
    }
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
          <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
          {loading ? 'Loading...' : 'Refresh Logs'}
        </Button>
      </div>

      <Card className="mb-6">
        <CardHeader className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Hash className="w-5 h-5 text-primary-600" />
            Hash-Chained Audit Log
          </CardTitle>
          <Button variant="outline" onClick={handleVerifyChain} disabled={verifying}>
            <RefreshCw className={`w-4 h-4 mr-2 ${verifying ? 'animate-spin' : ''}`} />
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
          <div className="flex gap-2">
            <Button variant="outline" onClick={handleVerifyChain} disabled={verifying}>
              <RefreshCw className={`w-4 h-4 mr-2 ${verifying ? 'animate-spin' : ''}`} />
              Run Full Verification
            </Button>
            <Button variant="outline" onClick={() => { alert('Export feature coming soon'); }}>
              <Download className="w-4 h-4 mr-2" />
              Export Audit Log
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <RefreshCw className="w-5 h-5 text-primary-600" />
            Recent Audit Entries
          </CardTitle>
          <Button variant="outline" size="sm" onClick={handleFetchLogs} disabled={loading || verifying}>
            <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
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
                  <TableHead>Hash Chain</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.length > 0 ? (
                  logs.map((e, i) => (
                    <TableRow key={i} className="border-b border-gray-100 hover:bg-gray-50">
                      <TableCell className="text-gray-500 text-sm">{formatDate(e.changedAt)}</TableCell>
                      <TableCell><Badge variant="default">{e.entityType}</Badge></TableCell>
                      <TableCell>#{e.entityId}</TableCell>
                      <TableCell><Badge variant="default">{e.action}</Badge></TableCell>
                      <TableCell className="text-gray-500">{e.changedBy}</TableCell>
                      <TableCell className="font-mono text-xs text-gray-500 max-w-[150px] truncate">{e.currentHash}</TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-gray-500 py-8">No audit logs found.</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex items-center justify-between">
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
          <div className="flex gap-2">
            <Button onClick={handleVerifyChain} disabled={verifying}>
              <RefreshCw className={`w-4 h-4 mr-2 ${verifying ? 'animate-spin' : ''}`} />
              Run Full Verification
            </Button>
            <Button variant="outline" onClick={() => { alert('Export feature coming soon'); }}>
              <Download className="w-4 h-4 mr-2" />
              Export Verification Report
            </Button>
          </div>
          <div className="p-4 bg-gray-50 rounded-lg">
            <p className="font-medium text-gray-900 mb-2">Last Verification: {verifyResult ? 'Just now' : 'Not yet run'}</p>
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
