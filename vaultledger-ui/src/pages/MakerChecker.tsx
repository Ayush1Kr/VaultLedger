import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { Alert } from '@/components/ui/Alert';
import { GitMerge, UserCheck, UserX, RefreshCw } from 'lucide-react';
import { formatDate } from '@/lib/utils';
import { makerCheckerApi } from '@/services/api';
import { useAuth } from '@/hooks/useAuth';
import type { MakerCheckerRequest } from '@/types';

export function MakerChecker() {
  const { user } = useAuth();
  const checkerId = user?.id ?? 0;
  const [requests, setRequests] = useState<MakerCheckerRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [remarks, setRemarks] = useState('');
  const [processingId, setProcessingId] = useState<number | null>(null);
  const [mcResult, setMcResult] = useState('');
  const [mcSuccess, setMcSuccess] = useState(false);
  const [error, setError] = useState('');
  const [requestType, setRequestType] = useState('Transfer');
  const [payloadJson, setPayloadJson] = useState('');
  const [creating, setCreating] = useState(false);

  const fetchRequests = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await makerCheckerApi.getRequests();
      setRequests(data || []);
      setSelectedId(current => {
        if (current && (data || []).some(r => r.id === current)) return current;
        const firstPending = (data || []).find(r => r.status === 'Pending');
        return firstPending ? firstPending.id : null;
      });
    } catch (err: any) {
      setError(err?.response?.data?.error || err?.message || 'Failed to fetch maker-checker requests');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const decide = async (id: number, decision: 'approve' | 'reject') => {
    setMcResult('');
    setError('');
    if (!checkerId) {
      setMcResult('Unable to determine your staff ID from the current session.');
      setMcSuccess(false);
      return;
    }
    setProcessingId(id);
    try {
      if (decision === 'approve') {
        await makerCheckerApi.approve(id, checkerId, remarks.trim() || undefined);
      } else {
        await makerCheckerApi.reject(id, checkerId, remarks.trim() || undefined);
      }
      setRequests(prev => prev.map(x => x.id === id ? {
        ...x,
        status: decision === 'approve' ? 'Approved' : 'Rejected',
        checkerId,
        checkerRemarks: remarks.trim() || undefined,
        decidedAt: new Date().toISOString(),
      } : x));
      setMcResult(decision === 'approve' ? 'Request approved successfully.' : 'Request rejected successfully.');
      setMcSuccess(true);
      setRemarks('');
      setSelectedId(null);
      await fetchRequests();
    } catch (err: any) {
      setMcResult(err?.response?.data?.error || err?.message || `Failed to ${decision} request`);
      setMcSuccess(false);
    } finally {
      setProcessingId(null);
    }
  };

  const handleCreateRequest = async () => {
    setMcResult('');
    setError('');
    if (!checkerId) {
      setMcResult('Unable to determine your staff ID from the current session.');
      setMcSuccess(false);
      return;
    }
    if (!payloadJson.trim()) {
      setMcResult('Enter the request payload as JSON.');
      setMcSuccess(false);
      return;
    }
    try {
      JSON.parse(payloadJson);
    } catch {
      setMcResult('Payload must be valid JSON (for example {"amount":1000,"accountId":1005}).');
      setMcSuccess(false);
      return;
    }
    setCreating(true);
    try {
      const result = await makerCheckerApi.create({
        requestType,
        payloadJson: payloadJson.trim(),
        makerId: checkerId,
      });
      setMcResult(`Request #${result?.id ?? ''} submitted. A different supervisor must approve or reject it.`);
      setMcSuccess(true);
      setPayloadJson('');
      await fetchRequests();
    } catch (err: any) {
      setMcResult(err?.response?.data?.error || err?.message || 'Failed to create maker-checker request');
      setMcSuccess(false);
    } finally {
      setCreating(false);
    }
  };

  const selectedRequest = requests.find(r => r.id === selectedId) || null;
  const pendingRequests = requests.filter(r => r.status === 'Pending');

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <GitMerge className="w-6 h-6 text-primary-600" />
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Maker-Checker (Dual Control)</h1>
            <p className="text-gray-500 mt-1">High-value actions require dual authorization</p>
          </div>
        </div>
        <Button variant="outline" onClick={fetchRequests} disabled={loading}>
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      <Card>
        <div className="p-6">
          <p className="text-gray-600 mb-4">
            High-value transfers, manual ledger adjustments, or account unfreezes require one staff member to <strong>Initiate (Maker)</strong> and a second supervisor to <strong>Approve (Checker)</strong>. The maker cannot approve their own request. You are acting as <strong>{user?.fullName || 'Staff'}</strong> (Staff #{checkerId}).
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 bg-gray-50 rounded-lg">
              <p className="font-medium text-gray-900 mb-2">Maker (Initiator)</p>
              <ul className="text-sm text-gray-600 space-y-1">
                <li>• Initiates high-value transfer</li>
                <li>• Creates adjustment request</li>
                <li>• Requests account unfreeze</li>
                <li>• Cannot approve own request</li>
              </ul>
            </div>
            <div className="p-4 bg-gray-50 rounded-lg">
              <p className="font-medium text-gray-900 mb-2">Checker (Approver)</p>
              <ul className="text-sm text-gray-600 space-y-1">
                <li>• Reviews request details</li>
                <li>• Verifies compliance</li>
                <li>• Approves or rejects with remarks</li>
                <li>• Cannot be the same as maker</li>
              </ul>
            </div>
          </div>
        </div>
      </Card>

      {error && <Alert variant="danger" dismissible onDismiss={() => setError('')}>{error}</Alert>}
      {mcResult && (
        <Alert variant={mcSuccess ? 'success' : 'danger'} dismissible onDismiss={() => setMcResult('')}>
          {mcResult}
        </Alert>
      )}

      <Card>
        <div className="p-6">
          <h3 className="text-lg font-semibold mb-4">New Maker Request</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Request Type</label>
              <select
                value={requestType}
                onChange={(e) => setRequestType(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="Transfer">Transfer</option>
                <option value="Adjustment">Adjustment</option>
                <option value="Unfreeze">Unfreeze</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Payload (JSON)</label>
              <div className="flex flex-col sm:flex-row gap-2">
                <Input
                  value={payloadJson}
                  onChange={(e) => setPayloadJson(e.target.value)}
                  placeholder='{"amount":1000,"accountId":1005,"reason":"High-value transfer"}'
                  className="font-mono"
                />
                <Button variant="primary" onClick={handleCreateRequest} disabled={creating} className="whitespace-nowrap">
                  <GitMerge className="w-4 h-4" />
                  {creating ? 'Submitting...' : 'Submit Request'}
                </Button>
              </div>
              <p className="text-xs text-gray-500 mt-1">Submitted as maker Staff #{checkerId}. Your own requests cannot be approved by you.</p>
            </div>
          </div>
        </div>
      </Card>

      <Card>
        <div className="p-6 border-b border-gray-200 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-semibold">Requests ({pendingRequests.length} pending)</h3>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Reference</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Maker</TableHead>
                <TableHead>Payload</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Checker Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {requests.map((r) => {
                const isSelected = r.id === selectedId;
                const isOwnRequest = r.makerId === checkerId;
                return (
                  <TableRow
                    key={r.id}
                    onClick={() => r.status === 'Pending' && setSelectedId(r.id)}
                    className={`border-b border-gray-100 hover:bg-gray-50 ${isSelected ? 'bg-primary-50' : ''} ${r.status === 'Pending' ? 'cursor-pointer' : ''}`}
                  >
                    <TableCell><strong>{r.referenceNumber}</strong></TableCell>
                    <TableCell>{r.requestType}</TableCell>
                    <TableCell>Staff #{r.makerId}</TableCell>
                    <TableCell className="text-xs text-gray-500 max-w-[220px] truncate" title={r.payloadJson}>{r.payloadJson}</TableCell>
                    <TableCell>
                      <Badge variant={r.status === 'Approved' ? 'success' : r.status === 'Rejected' ? 'danger' : 'warning'}>
                        {r.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-gray-500">{formatDate(r.createdAt)}</TableCell>
                    <TableCell className="text-right">
                      {r.status === 'Pending' ? (
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            variant="success"
                            disabled={processingId === r.id || isOwnRequest}
                            title={isOwnRequest ? 'Maker cannot approve their own request' : 'Approve this request'}
                            onClick={(e) => { e.stopPropagation(); decide(r.id, 'approve'); }}
                          >
                            <UserCheck className="w-4 h-4" />
                            {processingId === r.id ? 'Working...' : 'Approve'}
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            disabled={processingId === r.id || isOwnRequest}
                            title={isOwnRequest ? 'Maker cannot reject their own request' : 'Reject this request'}
                            onClick={(e) => { e.stopPropagation(); decide(r.id, 'reject'); }}
                          >
                            <UserX className="w-4 h-4" />
                            Reject
                          </Button>
                        </div>
                      ) : (
                        <span className="text-gray-500 text-sm">
                          {r.status}{r.checkerId ? ` by Staff #${r.checkerId}` : ''}
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
              {requests.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-gray-500 py-8">
                    {loading ? 'Loading requests...' : 'No maker-checker requests found.'}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        <div className="p-6 border-t border-gray-200">
          <h4 className="text-sm font-semibold text-gray-900 mb-3">Decision Panel</h4>
          {selectedRequest && selectedRequest.status === 'Pending' ? (
            <div className="space-y-4">
              <div className="p-3 bg-gray-50 rounded-lg text-sm">
                <p><strong>Selected request:</strong> {selectedRequest.referenceNumber} — {selectedRequest.requestType}</p>
                <p className="text-gray-600 mt-1"><strong>Payload:</strong> {selectedRequest.payloadJson}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Remarks</label>
                <Input
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Approval/rejection remarks..."
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="success"
                  disabled={processingId === selectedRequest.id || selectedRequest.makerId === checkerId}
                  onClick={() => decide(selectedRequest.id, 'approve')}
                >
                  <UserCheck className="w-4 h-4" />
                  {processingId === selectedRequest.id ? 'Working...' : 'Approve Selected Request'}
                </Button>
                <Button
                  variant="danger"
                  disabled={processingId === selectedRequest.id || selectedRequest.makerId === checkerId}
                  onClick={() => decide(selectedRequest.id, 'reject')}
                >
                  <UserX className="w-4 h-4" />
                  Reject Selected Request
                </Button>
              </div>
              {selectedRequest.makerId === checkerId && (
                <p className="text-sm text-danger-600">You initiated this request, so a different checker must approve or reject it.</p>
              )}
            </div>
          ) : (
            <p className="text-sm text-gray-500">Select a pending request from the table above to approve or reject it.</p>
          )}
        </div>
      </Card>
    </div>
  );
}
