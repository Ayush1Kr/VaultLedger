import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { GitBranch, ArrowLeftRight, DollarSign, Users, TrendingUp } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

export function SplitPayments() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Split Payments</h1>
          <p className="text-gray-500 mt-1">Atomic multi-party payments with platform commission</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Concept: Split Payment</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="p-4 bg-primary-50 border border-primary-200 rounded-lg mb-4">
            <p className="font-medium">Single Debit, Multiple Credits</p>
            <p className="text-sm text-primary-600 mt-1">A single buyer debit is split automatically across multiple vendor accounts plus a platform commission GL account in one atomic double-entry transaction.</p>
          </div>

          <div className="space-y-4">
            <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-lg">
              <div className="w-12 h-12 bg-danger-100 rounded-lg flex items-center justify-center text-danger-600">
                <DollarSign className="w-6 h-6" />
              </div>
              <div>
                <p className="font-medium">Buyer Account</p>
                <p className="text-sm text-gray-500">Single debit of total amount</p>
              </div>
              <div className="flex-1 text-right">
                <p className="font-bold text-danger-600">Debit $100.00</p>
              </div>
            </div>

            <div className="border-t border-gray-200 pt-4">
              <p className="font-medium mb-2">Credits (Auto-Split)</p>
              <div className="space-y-2">
                <div className="flex items-center justify-between p-3 bg-success-50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <Users className="w-5 h-5 text-success-600" />
                    <div>
                      <p className="font-medium">Vendor A</p>
                      <p className="text-sm text-gray-500">Electronics vendor</p>
                    </div>
                    <p className="font-bold text-success-600">Credit $40.00</p>
                  </div>
                </div>
                <div className="flex items-center justify-between p-3 bg-success-50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <Users className="w-5 h-5 text-success-600" />
                    <div>
                      <p className="font-medium">Vendor B</p>
                      <p className="text-sm text-gray-500">Logistics partner</p>
                    </div>
                    <p className="font-bold text-success-600">Credit $35.00</p>
                  </div>
                </div>
                <div className="flex items-center justify-between p-3 bg-success-50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <Users className="w-5 h-5 text-success-600" />
                    <div>
                      <p className="font-medium">Vendor C</p>
                      <p className="text-sm text-gray-500">Payment gateway</p>
                    </div>
                    <p className="font-bold text-success-600">Credit $20.00</p>
                  </div>
                </div>
                <div className="flex items-center justify-between p-3 bg-primary-50 rounded-lg border border-primary-200">
                  <div className="flex items-center gap-3">
                    <TrendingUp className="w-5 h-5 text-primary-600" />
                    <div>
                      <p className="font-medium">Platform Commission GL</p>
                      <p className="text-sm text-gray-500">Revenue share</p>
                    </div>
                    <p className="font-bold text-primary-600">Credit $5.00</p>
                  </div>
                </div>
              </div>

              <div className="border-t border-gray-200 pt-4">
                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                  <p className="font-bold text-lg">Total: <span className="text-danger-600">Debit $100.00</span> = <span className="text-success-600">Credits $100.00</span></p>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-success-50 text-success-700">BALANCED</span>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>API Integration</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-gray-600 mb-4">Execute split payments via the Transfers API by creating a JournalHeader with multiple JournalLines:</p>
          <pre className="bg-gray-900 text-green-400 p-4 rounded-lg text-sm overflow-x-auto"><code>{`POST /api/transfers
{
  "idempotencyKey": "split-payment-001",
  "debitAccountId": 1001,
  "creditAccountId": 2001,
  "amount": 100.00,
  "currencyCode": "INR",
  "description": "Split payment: Order #12345",
  "narration": "Buyer debit split to 3 vendors + commission"
}

// Server creates JournalHeader with multiple JournalLines:
// Debit: Buyer Account (1001) - 100.00 INR
// Credit: Vendor A (2001) - 40.00 INR
// Credit: Vendor B (2002) - 35.00 INR
// Credit: Vendor C (2003) - 20.00 INR
// Credit: Platform Commission GL (9999) - 5.00 INR
// SUM Debits = SUM Credits = 100.00 ✓`}</code></pre>
        </CardContent>
      </Card>
    </div>
  );
}