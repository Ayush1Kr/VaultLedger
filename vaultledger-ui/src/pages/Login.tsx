import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Alert } from '@/components/ui/Alert';
import { Link } from 'react-router-dom';
import { Shield, Mail, Lock, User, Eye, EyeOff, ArrowLeft } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
  userType: z.enum(['customer', 'staff']),
  rememberMe: z.boolean().optional(),
});

type LoginForm = z.infer<typeof loginSchema>;

export function Login() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { login, loading } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const redirectTo = searchParams.get('redirect');

  const { register, handleSubmit, watch, formState: { errors } } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      userType: 'customer',
      rememberMe: false,
    },
  });

  const userType = watch('userType', 'customer');

  const onSubmit = async (data: LoginForm) => {
    setError('');
    try {
      const isStaff = data.userType === 'staff';
      const result = await login(data.email, data.password, isStaff);
      if (result.success) {
        if (data.rememberMe) {
          localStorage.setItem('rememberMe', 'true');
        }
        const targetRoute = isStaff ? '/staff/dashboard' : (redirectTo || '/dashboard');
        navigate(targetRoute, { replace: true });
      } else {
        setError(result.error || 'Login failed');
      }
    } catch (err) {
      setError('An unexpected error occurred');
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Navbar */}
      <nav className="w-full bg-white border-b border-gray-200 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex justify-between items-center h-14">
          <Link to="/" className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-emerald-600" />
            <span className="text-sm font-extrabold text-gray-900">VaultLedger</span>
          </Link>
          <a href="/" className="px-3 py-1.5 border border-emerald-500 rounded-lg text-sm font-medium text-emerald-700 bg-white hover:bg-emerald-50 hover:text-emerald-900 transition-colors inline-block flex items-center gap-1.5 shadow-sm hover:shadow-md">
            <ArrowLeft className="w-4 h-4" />
            Back to Home
          </a>
        </div>
      </nav>

      <div className="flex-1 flex justify-center py-12 sm:px-6 lg:px-8">
        <div className="flex justify-center">
          <Shield className="w-12 h-12 text-primary-600" />
        </div>
        <h2 className="mt-6 text-center text-3xl font-extrabold text-gray-900">Sign in to VaultLedger</h2>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <Card className="bg-white py-8 px-6 shadow-sm">
          <CardHeader>
            <CardTitle className="text-center">Login</CardTitle>
          </CardHeader>
          <CardContent>
            {error && <Alert variant="danger" className="mb-4">{error}</Alert>}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Account Type</label>
                <div className="flex gap-2 w-full">
                  <label className="flex-1 flex items-center justify-center px-4 py-4 border-2 rounded-lg cursor-pointer transition-all">
                    <input
                      type="radio"
                      {...register('userType')}
                      value="customer"
                      className="sr-only"
                    />
                    <div className="flex flex-col items-center gap-2">
                      <User className={cn('w-6 h-6', userType === 'customer' ? 'text-emerald-600' : 'text-gray-400')} />
                      <span className={cn('font-medium text-sm', userType === 'customer' ? 'text-emerald-700' : 'text-gray-700')}>
                        Customer
                      </span>
                    </div>
                  </label>
                  <label className="flex-1 flex items-center justify-center px-4 py-4 border-2 rounded-lg cursor-pointer transition-all">
                    <input
                      type="radio"
                      {...register('userType')}
                      value="staff"
                      className="sr-only"
                    />
                    <div className="flex flex-col items-center gap-2">
                      <Shield className={cn('w-6 h-6', userType === 'staff' ? 'text-purple-600' : 'text-gray-400')} />
                      <span className={cn('font-medium text-sm', userType === 'staff' ? 'text-purple-700' : 'text-gray-700')}>
                        Staff
                      </span>
                    </div>
                  </label>
                </div>
                {errors.userType && <p className="mt-1 text-sm text-danger-600">{errors.userType.message}</p>}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <Input
                    type="email"
                    {...register('email')}
                    placeholder="you@example.com"
                    className="pl-10"
                    autoComplete="email"
                  />
                  {errors.email && <p className="mt-1 text-sm text-danger-600">{errors.email.message}</p>}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <Input
                    type={showPassword ? 'text' : 'password'}
                    {...register('password')}
                    placeholder="••••••••"
                    className="pl-10 pr-10"
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                  {errors.password && <p className="mt-1 text-sm text-danger-600">{errors.password.message}</p>}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    {...register('rememberMe')}
                    className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                  />
                  <span className="text-sm text-gray-600">Remember me</span>
                </label>
                <a href="/forgot-password" className="text-sm text-primary-600 hover:underline">
                  Forgot password?
                </a>
              </div>

              <Button
                type="submit"
                className="w-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-lg hover:shadow-xl transition-all duration-200 border-0 py-3"
                disabled={loading}
              >
                {loading ? 'Signing in...' : 'Sign in'}
              </Button>
            </form>

            <div className="mt-6 text-center">
              <p className="text-sm text-gray-600">
                Don't have an account?{' '}
                <a href="/register" className="text-primary-600 font-medium hover:underline">
                  Create account
                </a>
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}