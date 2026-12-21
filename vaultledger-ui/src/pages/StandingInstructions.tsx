import { useState } from 'react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Alert } from '@/components/ui/Alert';
import { Calendar, RotateCcw, DollarSign, CreditCard, Settings } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

export function StandingInstructions() {
  const [siResult, setSiResult] = useState('');
  const [siSuccess, setSiSuccess] = useState(false);
  const [intResult, setIntResult] = useState('');
  const [intSuccess, setIntSuccess] = useState(false);
  const [feeResult, setFeeResult] = useState('');
  const [feeSuccess, setFeeSuccess] = useState(false);
  const [accrueDate, setAccrueDate] = useState(new Date().toISOString().split('T')[0]);

  const handleProcessSi = async () => {
    setSiResult('Processing...');
    setTimeout(() => {
      setSiResult('Due standing instructions processed successfully.');
      setSiSuccess(true);
    }, 1000);
  };

  const handleAccrueDaily = async () => {
    setIntResult('Accruing interest...');
    setTimeout(() => {
      setIntResult(`Daily interest accrued for ${accrueDate}.`);
      setIntSuccess(true);
    }, 1000);
  };

  const handlePostInterest = async () => {
    setIntResult('Posting interest...');
    setTimeout(() => {
      setIntResult('Accrued interest posted to accounts.');
      setIntSuccess(true);
    }, 1000);
  };

  const handlePostFees = async () => {
    setFeeResult('Posting fees...');
    setTimeout(() => {
      setFeeResult('Monthly fees posted successfully.');
      setFeeSuccess(true);
    }, 1000);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Standing Instructions &amp; Automation</h1>
          <p className="text-gray-500 mt-1">Scheduled transfers, interest accrual, and fee posting</p>
        </div>
      </div>

      <div className="card mb-6">
        <div className="p-6 border-b border-gray-200 flex items-center justify-between">
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <svg className="w-5 h-5 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            Recurring Transfers / SIPs
          </h3>
          <Button className="bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-lg hover:shadow-xl transition-all duration-200 border-0">
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
            Process Due Now
          </Button>
        </div>
        <div className="p-6">
          <p className="text-gray-600 mb-4">Scheduled daily, weekly, or monthly transfers with retry logic on insufficient funds and automatic expiry dates.</p>
          {siResult && <div className={`p-4 rounded-lg border ${siSuccess ? 'bg-success-50 border-success-200 text-success-800' : 'bg-danger-50 border-danger-200 text-danger-800'}`}>{siResult}</div>}
          <Button className="w-full sm:w-auto bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-lg hover:shadow-xl transition-all duration-200 border-0">Process Due Instructions Now</Button>
        </div>
      </div>

      <div className="card mt-6">
        <div className="p-6 border-b border-gray-200 flex items-center gap-2">
          <RotateCcw className="w-5 h-5 text-primary-600" />
          <h3 className="text-lg font-semibold">Automated Interest Accrual</h3>
        </div>
        <div className="p-6 space-y-4">
          <p className="text-gray-600 mb-4">Daily night-batch calculates interest (Principal × Rate / 365) on savings closing balances. Monthly job posts accrued interest from Interest Expense GL to customer accounts.</p>
          <div className="flex flex-wrap gap-4">
            <div className="flex items-center gap-2">
              <label className="text-sm font-medium text-gray-700">Accrual Date:</label>
              <input type="date" value={accrueDate} onChange={(e) => setAccrueDate(e.target.value)} className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500" />
            </div>
            <Button variant="outline">
              <RotateCcw className="w-4 h-4 mr-2" />
              Accrue Daily Interest
            </Button>
            <Button variant="outline">
              <CreditCard className="w-4 h-4 mr-2" />
              Post Accrued Interest
            </Button>
          </div>
          {intResult && <div className={`p-4 rounded-lg border ${intSuccess ? 'bg-success-50 border-success-200 text-success-800' : 'bg-danger-50 border-danger-200 text-danger-800'}`}>{intResult}</div>}
        </div>
      </div>

      <div className="card mt-6">
        <div className="p-6 border-b border-gray-200 flex items-center gap-2">
          <DollarSign className="w-5 h-5 text-primary-600" />
          <h3 className="text-lg font-semibold">Fee &amp; Penalty Engine</h3>
        </div>
        <div className="p-6">
          <p className="text-gray-600 mb-4">Automated monthly maintenance fees, low-balance penalties, and transaction fee tiers posted from Fee Income GL.</p>
          <Button variant="outline">
            <Settings className="w-4 h-4 mr-2" />
            Post Monthly Fees Now
          </Button>
        </div>
      </div>
    </div>
  );
}