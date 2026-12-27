import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Alert } from '@/components/ui/Alert';
import { Shield, ArrowLeft, CheckCircle, XCircle, Loader2, Mail } from 'lucide-react';
import { authApi } from '@/services/api';

export function VerifyEmail() {
  const [searchParams] = useSearchParams();
  const [token, setToken] = useState(searchParams.get('token') || '');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const verify = async (value: string) => {
    setStatus('loading');
    setMessage('');
    try {
      const result = await authApi.verifyEmail(value);
      setStatus('success');
      setMessage((result as any)?.message || 'Email verified successfully. You can now log in.');
    } catch (err: any) {
      setStatus('error');
      setMessage(err?.response?.data?.error || err?.message || 'Invalid or expired verification token');
    }
  };

  useEffect(() => {
    const initialToken = searchParams.get('token');
    if (initialToken) {
      setToken(initialToken);
      verify(initialToken);
    }
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!token.trim()) {
      setStatus('error');
      setMessage('Enter the verification token from your email.');
      return;
    }
    verify(token.trim());
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <nav className="w-full bg-white border-b border-gray-200 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex justify-between items-center h-14">
          <Link to="/" className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-emerald-600" />
            <span className="text-sm font-extrabold text-gray-900">VaultLedger</span>
          </Link>
          <Link to="/login" className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 inline-flex items-center gap-1.5">
            <ArrowLeft className="w-4 h-4" />
            Back to Login
          </Link>
        </div>
      </nav>

      <div className="flex-1 flex items-center justify-center py-12 px-4">
        <div className="w-full max-w-md">
          <div className="flex justify-center mb-6">
            <Shield className="w-12 h-12 text-primary-600" />
          </div>
          <h2 className="text-center text-3xl font-extrabold text-gray-900 mb-6">Verify your email</h2>
          <Card className="bg-white shadow-sm">
            <CardHeader>
              <CardTitle>Email Verification</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {status === 'loading' && (
                <Alert variant="info">
                  <span className="inline-flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Verifying your email...</span>
                </Alert>
              )}
              {status === 'success' && (
                <Alert variant="success">
                  <span className="inline-flex items-center gap-2"><CheckCircle className="w-4 h-4" /> {message}</span>
                </Alert>
              )}
              {status === 'error' && (
                <Alert variant="danger">
                  <span className="inline-flex items-center gap-2"><XCircle className="w-4 h-4" /> {message}</span>
                </Alert>
              )}
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Verification Token</label>
                  <Input value={token} onChange={(e) => setToken(e.target.value)} placeholder="Paste your verification token" />
                </div>
                <Button type="submit" disabled={status === 'loading'} className="w-full bg-[#2563eb] text-white hover:bg-[#1d4ed8]">
                  {status === 'loading' ? 'Verifying...' : 'Verify Email'}
                </Button>
              </form>
              <div className="text-center text-sm text-gray-600">
                <Link to="/login" className="text-primary-600 hover:underline inline-flex items-center gap-1">
                  <Mail className="w-4 h-4" /> Continue to login
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
