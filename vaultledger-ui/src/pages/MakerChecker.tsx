import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { Alert } from '@/components/ui/Alert';
import { GitMerge, UserCheck, UserX, Clock } from 'lucide-react';
import { formatDate } from '@/lib/utils';
import { makerCheckerApi } from '@/services/api';
import type { MakerCheckerRequest } from '@/types';

export function MakerChecker() {
  const [requests, setRequests] = useState<MakerCheckerRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [checkerId, setCheckerId] = useState('');
  const [remarks, setRemarks] = useState('');
  const [mcResult, setMcResult] = useState('');
  const [mcSuccess, setMcSuccess] = useState(false);

  useEffect(() => {
    fetchRequests();
  }, []);

  const fetchRequests = async () => {
    setLoading(true);
    try {
      const data = await makerCheckerApi.getRequests();
      setRequests(data || []);
    } catch (err) {
      console.error('Failed to fetch maker-checker requests:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (id: number) => {
    if (!checkerId) {
      setMcResult('Enter your checker ID first');
      setMcSuccess(false);
      return;
    }
    try {
      const ok = await makerCheckerApi.approve(id, parseInt(checkerId), remarks);
      if (ok) {
        setRequests(r => r.map(x => x.id === id ? { ...x, status: 'Approved', checkerId: parseInt(checkerId), checkerRemarks: remarks, decidedAt: new Date().toISOString() } : x));
        setMcResult('Request approved successfully');
        setMcSuccess(true);
        setRemarks('');
      }
    } catch (err: any) {
      setMcResult(err.response?.data?.error || 'Failed to approve request');
      setMcSuccess(false);
    }
  };

  const handleReject = async (id: number) => {
    if (!checkerId) {
      setMcResult('Enter your checker ID first');
      setMcSuccess(false);
      return;
    }
    try {
      const ok = await makerCheckerApi.reject(id, parseInt(checkerId), remarks);
      if (ok) {
        setRequests(r => r.map(x => x.id === id ? { ...x, status: 'Rejected', checkerId: parseInt(checkerId), checkerRemarks: remarks, decidedAt: new Date().toISOString() } : x));
        setMcResult('Request rejected successfully');
        setMcSuccess(true);
        setRemarks('');
      }
    } catch (err: any) {
      setMcResult(err.response?.data?.error || 'Failed to reject request');
      setMcSuccess(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Pending': return 'bg-warning-50 text-warning-700';
      case 'Approved': return 'bg-success-50 text-success-700';
      case 'Rejected': return 'bg-danger-50 text-danger-700';
      default: return 'bg-gray-100 text-gray-700';
    }
  };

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
          <Clock className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      <div className="card mb-6">
        <div className="p-6 border-b border-gray-200">
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <GitMerge className="w-5 h-5 text-primary-600" />
            Dual Control Workflow
          </h3>
        </div>
        <div className="p-6">
          <p className="text-gray-600 mb-4">High-value transfers, manual ledger adjustments, or account unfreezes require one staff member to <strong>Initiate (Maker)</strong> and a second supervisor to <strong>Approve (Checker)</strong>. The maker cannot approve their own request.</p>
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
      </div>

      {mcResult && (
        <Alert variant={mcSuccess ? 'success' : 'danger'} className="mb-4">
          {mcResult}
        </Alert>
      )}

      <div className="card">
        <div className="p-6 border-b border-gray-200">
          <h3 className="text-lg font-semibold">Pending Requests</h3>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Reference</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Maker</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Checker Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {requests.map((r) => (
                <TableRow key={r.id} className="border-b border-gray-100 hover:bg-gray-50">
                  <TableCell><strong>{r.referenceNumber}</strong></TableCell>
                  <TableCell>{r.requestType}</TableCell>
                  <TableCell>Staff #{r.makerId}</TableCell>
                  <TableCell>
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(r.status)}`}>
                      {r.status}
                    </span>
                  </TableCell>
                  <TableCell>{formatDate(r.createdAt)}</TableCell>
                  <TableCell className="text-right">
                    {r.status === 'Pending' ? (
                      <div className="flex gap-2">
                        <Button size="sm" variant="success" onClick={() => handleApprove(r.id)}>
                          <UserCheck className="w-4 h-4 mr-1" />
                          Approve
                        </Button>
                        <Button size="sm" variant="danger" onClick={() => handleReject(r.id)}>
                          <UserX className="w-4 h-4 mr-1" />
                          Reject
                        </Button>
                      </div>
                    ) : (
                      <span className="text-gray-500 text-sm">{r.status === 'Approved' ? 'Approved' : 'Rejected'}</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {requests.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-gray-500 py-8">No maker-checker requests found.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        <div className="p-6 border-t border-gray-200">
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">Checker ID (Your Staff ID)</label>
            <Input
              type="number"
              value={checkerId}
              onChange={(e) => setCheckerId(e.target.value)}
              placeholder="e.g. 2"
            />
            <label className="block text-sm font-medium text-gray-700 mt-2 mb-1">Remarks</label>
            <Input
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Approval/Rejection remarks..."
            />
            <div className="flex gap-2 mt-2">
              <Button size="sm" variant="success" onClick={() => {
                // Find first pending request and approve
                const pending = requests.find(r => r.status === 'Pending');
                if (pending) handleApprove(pending.id);
              }}>
                <UserCheck className="w-4 h-4 mr-1" />
                Approve Selected
              </Button>
              <Button size="sm" variant="danger" onClick={() => {
                // Find first pending request and reject
                const pending = requests.find(r => r.status === 'Pending');
                if (pending) handleReject(pending.id);
              }}>
                <UserX className="w-4 h-4 mr-1" />
                Reject Selected
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
