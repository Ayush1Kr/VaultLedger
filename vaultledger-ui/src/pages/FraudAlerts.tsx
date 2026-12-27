import { useState, useEffect } from 'react';
import { useFraudAlerts } from '@/hooks/useApi';
import { useAuth } from '@/hooks/useAuth';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { AlertTriangle, Shield, CheckCircle, XCircle, RefreshCw } from 'lucide-react';
import { formatDate } from '@/lib/utils';

export function FraudAlerts() {
  const { user, hasPermission } = useAuth();
  const { alerts, loading, fetchAlerts, updateAlert } = useFraudAlerts();
  const [search, setSearch] = useState('');
  const [processingId, setProcessingId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'danger'; message: string } | null>(null);

  const isCustomer = user?.type === 'Customer';
  const canReview = !isCustomer && (hasPermission('fraud.review') || hasPermission('fraud.resolve'));

  useEffect(() => {
    fetchAlerts();
  }, [fetchAlerts]);

  const filteredAlerts = alerts.filter(a =>
    a.alertCode.toLowerCase().includes(search.toLowerCase()) ||
    a.customerCode.toLowerCase().includes(search.toLowerCase()) ||
    a.ruleCode.toLowerCase().includes(search.toLowerCase())
  );

  const handleAction = async (id: number, action: 'resolve' | 'dismiss') => {
    setFeedback(null);
    setProcessingId(id);
    const result = await updateAlert(id, action);
    if (result.success) {
      setFeedback({
        type: 'success',
        message: action === 'resolve'
          ? `Alert #${id} marked as ${result.status}.`
          : `Alert #${id} dismissed.`,
      });
    } else {
      setFeedback({ type: 'danger', message: result.error || 'Failed to update fraud alert.' });
    }
    setProcessingId(null);
  };

  const columnCount = (isCustomer ? 7 : 8) + (canReview ? 1 : 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Shield className="w-6 h-6 text-danger-600" />
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{isCustomer ? 'My Fraud Alerts' : 'Fraud & Risk Alerts'}</h1>
            <p className="text-gray-500 mt-1">{isCustomer ? 'Alerts raised on your accounts and transactions' : 'Real-time rule evaluation on every transaction'}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
            <input
              type="text"
              placeholder="Search alerts..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-64 pl-10 pr-4 py-2 border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>
          <Button variant="outline" onClick={fetchAlerts} disabled={loading}>
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {feedback && (
        <Alert variant={feedback.type} dismissible onDismiss={() => setFeedback(null)}>
          {feedback.message}
        </Alert>
      )}

      <Card>
        <div className="p-6 border-b border-gray-200">
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-warning-600" />
            Real-Time Rule Engine
          </h3>
        </div>
        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="p-4 bg-primary-50 rounded-lg">
              <p className="font-medium text-primary-800">Velocity Checks</p>
              <p className="text-sm text-primary-600 mt-1">Max transactions per minute/hour using sliding window</p>
            </div>
            <div className="p-4 bg-warning-50 rounded-lg">
              <p className="font-medium text-warning-800">Amount Anomaly</p>
              <p className="text-sm text-warning-600 mt-1">Flags transfers exceeding 3× 30-day average</p>
            </div>
            <div className="p-4 bg-danger-50 rounded-lg">
              <p className="font-medium text-danger-800">Blacklist / Geo</p>
              <p className="text-sm text-danger-600 mt-1">Sanctioned accounts, suspicious destinations</p>
            </div>
            <div className="p-4 bg-success-50 rounded-lg">
              <p className="font-medium text-success-800">Automated Actions</p>
              <p className="text-sm text-success-600 mt-1">Allow, Challenge (OTP), Hold for Review, Block &amp; Freeze</p>
            </div>
          </div>
        </div>
      </Card>

      <Card>
        <div className="p-6 border-b border-gray-200 flex flex-wrap items-center justify-between gap-4">
          <h3 className="text-lg font-semibold">Fraud Alerts ({filteredAlerts.length})</h3>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Alert Code</TableHead>
                {!isCustomer && <TableHead>Customer</TableHead>}
                <TableHead>Account</TableHead>
                <TableHead>Triggered Rule</TableHead>
                <TableHead>Action Taken</TableHead>
                <TableHead>Details</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
                {canReview && <TableHead className="text-right">Workflow</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredAlerts.map((alert) => (
                <TableRow key={alert.id} className="border-b border-gray-100 hover:bg-gray-50">
                  <TableCell><code className="text-xs">{alert.alertCode}</code></TableCell>
                  {!isCustomer && <TableCell>{alert.customerCode}</TableCell>}
                  <TableCell>{alert.accountId?.toString() || '—'}</TableCell>
                  <TableCell><code className="text-xs">{alert.ruleCode}</code></TableCell>
                  <TableCell>
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                      ['BlockAndFreeze'].includes(alert.actionTaken) ? 'bg-danger-50 text-danger-700' :
                      ['HoldForReview'].includes(alert.actionTaken) ? 'bg-warning-50 text-warning-700' :
                      ['Challenge'].includes(alert.actionTaken) ? 'bg-primary-50 text-primary-700' :
                      'bg-success-50 text-success-700'
                    }`}>{alert.actionTaken}</span>
                  </TableCell>
                  <TableCell className="text-gray-500 text-xs max-w-xs truncate" title={alert.detailsJson}>{alert.detailsJson}</TableCell>
                  <TableCell>
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                      alert.status === 'Open' ? 'bg-warning-50 text-warning-700' :
                      alert.status === 'Resolved' ? 'bg-success-50 text-success-700' :
                      'bg-gray-100 text-gray-700'
                    }`}>{alert.status}</span>
                  </TableCell>
                  <TableCell className="text-gray-500 text-sm">{formatDate(alert.createdAt)}</TableCell>
                  {canReview && (
                    <TableCell className="text-right">
                      {alert.status === 'Open' ? (
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            variant="success"
                            disabled={processingId === alert.id}
                            onClick={() => handleAction(alert.id, 'resolve')}
                          >
                            <CheckCircle className="w-4 h-4" />
                            Resolve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={processingId === alert.id}
                            onClick={() => handleAction(alert.id, 'dismiss')}
                          >
                            <XCircle className="w-4 h-4" />
                            Dismiss
                          </Button>
                        </div>
                      ) : (
                        <span className="text-sm text-gray-500">Reviewed</span>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              ))}
              {filteredAlerts.length === 0 && (
                <TableRow>
                  <TableCell colSpan={columnCount} className="text-center text-gray-500 py-8">
                    {loading ? 'Loading fraud alerts...' : 'No fraud alerts found.'}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
}
