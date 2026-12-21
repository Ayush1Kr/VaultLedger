import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ToastProvider } from '@/components/ui/Toast';
import { MainLayout } from '@/components/layout/MainLayout';
import { PublicLayout } from '@/components/layout/MainLayout';
import { ProtectedRoute, PublicRoute } from '@/components/auth/ProtectedRoute';
import { Home } from '@/pages/Home';
import { Dashboard } from '@/pages/Dashboard';
import { Customers } from '@/pages/Customers';
import { Accounts } from '@/pages/Accounts';
import { Transfers } from '@/pages/Transfers';
import { Holds } from '@/pages/Holds';
import { SplitPayments } from '@/pages/SplitPayments';
import { StandingInstructions } from '@/pages/StandingInstructions';
import { FraudAlerts } from '@/pages/FraudAlerts';
import { Eod } from '@/pages/Eod';
import { MakerChecker } from '@/pages/MakerChecker';
import { AuditLog } from '@/pages/AuditLog';
import { Admin } from '@/pages/Admin';
import { Statements } from '@/pages/Statements';
import { Login } from '@/pages/Login';
import { Register } from '@/pages/Register';
import { StaffDashboard } from '@/pages/StaffDashboard';
import { StaffManagement } from '@/pages/StaffManagement';

function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <Routes>
          {/* Public routes */}
          <Route element={<PublicRoute><PublicLayout /></PublicRoute>}>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<div className="min-h-screen flex items-center justify-center bg-gray-50"><div className="text-center p-8"><h1 className="text-2xl font-bold text-gray-900">Forgot Password</h1><p className="mt-4 text-gray-600">Password reset page coming soon</p></div></div>} />
            <Route path="/verify-email" element={<div className="min-h-screen flex items-center justify-center bg-gray-50"><div className="text-center p-8"><h1 className="text-2xl font-bold text-gray-900">Verify Email</h1><p className="mt-4 text-gray-600">Email verification page coming soon</p></div></div>} />
            <Route path="/reset-password" element={<div className="min-h-screen flex items-center justify-center bg-gray-50"><div className="text-center p-8"><h1 className="text-2xl font-bold text-gray-900">Reset Password</h1><p className="mt-4 text-gray-600">Password reset page coming soon</p></div></div>} />
          </Route>

          {/* Customer protected routes */}
          <Route element={<ProtectedRoute requireStaff={false}><MainLayout /></ProtectedRoute>}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/accounts" element={<Accounts />} />
            <Route path="/transfers" element={<Transfers />} />
            <Route path="/holds" element={<Holds />} />
            <Route path="/split-payments" element={<SplitPayments />} />
            <Route path="/standing-instructions" element={<StandingInstructions />} />
            <Route path="/statements" element={<Statements />} />
            <Route path="/fraud" element={<FraudAlerts />} />
          </Route>

          {/* Staff/Admin protected routes */}
          <Route element={<ProtectedRoute requireStaff={true}><MainLayout /></ProtectedRoute>}>
            <Route path="/staff/dashboard" element={<StaffDashboard />} />
            <Route path="/staff/customers" element={<Customers />} />
            <Route path="/staff/accounts" element={<Accounts />} />
            <Route path="/staff/transfers" element={<Transfers />} />
            <Route path="/staff/holds" element={<Holds />} />
            <Route path="/staff/split-payments" element={<SplitPayments />} />
            <Route path="/staff/standing-instructions" element={<StandingInstructions />} />
            <Route path="/staff/fraud" element={<FraudAlerts />} />
            <Route path="/staff/eod" element={<Eod />} />
            <Route path="/staff/maker-checker" element={<MakerChecker />} />
            <Route path="/staff/audit" element={<AuditLog />} />
            <Route path="/staff/admin" element={<Admin />} />
            <Route path="/staff/statements" element={<Statements />} />
          </Route>

          {/* Admin only routes */}
          <Route element={<ProtectedRoute allowedRoles={['SuperAdmin', 'Admin']} requireStaff={true}><MainLayout /></ProtectedRoute>}>
            <Route path="/admin" element={<Admin />} />
            <Route path="/staff/management" element={<StaffManagement />} />
          </Route>

          {/* Default redirect */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  );
}

export default App;