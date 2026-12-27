import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard,
  Users,
  CreditCard,
  ArrowLeftRight,
  Wallet,
  GitBranch,
  Clock,
  AlertTriangle,
  Activity,
  GitMerge,
  FileText,
  Settings,
  ChevronLeft,
  ChevronRight,
  Shield,
  FileSpreadsheet,
  LogOut,
  User,
} from 'lucide-react';

const customerNavigation = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Accounts', href: '/accounts', icon: CreditCard },
  { name: 'Transfers', href: '/transfers', icon: ArrowLeftRight },
  { name: 'Holds / Escrow', href: '/holds', icon: Wallet },
  { name: 'Split Payments', href: '/split-payments', icon: GitBranch },
  { name: 'Standing Instructions', href: '/standing-instructions', icon: Clock },
  { name: 'Fraud Alerts', href: '/fraud', icon: AlertTriangle },
  { name: 'Statements', href: '/statements', icon: FileSpreadsheet },
  { name: 'Profile & Security', href: '/profile', icon: User },
] as const;

const staffNavigation = [
  { name: 'Dashboard', href: '/staff/dashboard', icon: LayoutDashboard },
  { name: 'Customers', href: '/staff/customers', icon: Users, permission: 'customers.view' },
  { name: 'Accounts', href: '/staff/accounts', icon: CreditCard, permission: 'accounts.view' },
  { name: 'Transfers', href: '/staff/transfers', icon: ArrowLeftRight, permission: 'transfers.view' },
  { name: 'Holds / Escrow', href: '/staff/holds', icon: Wallet, permission: 'holds.view' },
  { name: 'Split Payments', href: '/staff/split-payments', icon: GitBranch, permission: 'split_payments.view' },
  { name: 'Standing Instructions', href: '/staff/standing-instructions', icon: Clock, permission: 'standing_instructions.view' },
  { name: 'Fraud Alerts', href: '/staff/fraud', icon: AlertTriangle, permission: 'fraud.view' },
  { name: 'EOD & Reconciliation', href: '/staff/eod', icon: Activity, permission: 'eod.view' },
  { name: 'Maker-Checker', href: '/staff/maker-checker', icon: GitMerge, permission: 'maker_checker.view' },
  { name: 'Audit Trail', href: '/staff/audit', icon: FileText, permission: 'audit.view' },
  { name: 'Statements', href: '/staff/statements', icon: FileSpreadsheet, permission: 'accounts.view' },
  { name: 'Admin', href: '/admin', icon: Settings, roles: ['SuperAdmin', 'Admin'] },
  { name: 'Profile & Security', href: '/staff/profile', icon: User },
] as const;

export function Sidebar({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const location = useLocation();
  const { user, logout, hasPermission } = useAuth();

  const navigation = (user?.type === 'Staff' ? staffNavigation : customerNavigation)
    .filter((item) => {
      if ('roles' in item && !(user?.role && (item.roles as readonly string[]).includes(user.role))) {
        return false;
      }
      if (user?.type === 'Staff' && 'permission' in item && item.permission && !hasPermission(item.permission)) {
        return false;
      }
      return true;
    });

  return (
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-40 bg-white border-r border-gray-200 transition-all duration-300 flex flex-col',
        collapsed ? 'w-16' : 'w-64'
      )}
      aria-label="Main navigation"
    >
      {/* Brand */}
      <div className="flex items-center justify-between h-16 px-4 border-b border-gray-200">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-primary-600 rounded-lg flex items-center justify-center">
            <Shield className="w-5 h-5 text-white" />
          </div>
          {!collapsed && (
            <span className="font-bold text-lg text-gray-900">VaultLedger</span>
          )}
        </div>
        <button
          onClick={onToggle}
          className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-2 py-4 space-y-1" aria-label="Main">
        {navigation.map((item) => {
          const isActive = location.pathname === item.href;
          return (
            <NavLink
              key={item.name}
              to={item.href}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? 'bg-primary-50 text-primary-700'
                    : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                }`
              }
              title={collapsed ? item.name : undefined}
            >
              <item.icon className="w-5 h-5 flex-shrink-0" aria-hidden="true" />
              {!collapsed && <span>{item.name}</span>}
            </NavLink>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-gray-200">
        {!collapsed && (
          <div className="space-y-2">
            <div className="text-center text-xs text-gray-500">
              VaultLedger Core Banking
              <br />
              <span className="text-gray-400">Local Demo - Double-Entry Ledger</span>
            </div>
            <NavLink
              to={user?.type === 'Staff' ? '/staff/dashboard' : '/dashboard'}
              className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50 rounded-lg transition-colors"
            >
              <LayoutDashboard className="w-4 h-4" />
              <span>{user?.type === 'Staff' ? 'Staff Dashboard' : 'Dashboard'}</span>
            </NavLink>
            <button
              onClick={logout}
              className="flex items-center gap-2 w-full px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span>Logout</span>
            </button>
          </div>
        )}
        {collapsed && (
          <div className="text-center space-y-2">
            <span className="text-xs text-gray-400">VL</span>
            <button
              onClick={logout}
              className="w-full px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors"
            >
              Logout
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}

export function Header({ onMenuClick, title }: { onMenuClick: () => void; title: string }) {
  const { user, logout } = useAuth();

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-gray-200 shadow-sm">
      <div className="flex items-center justify-between h-16 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-4">
          <button
            onClick={onMenuClick}
            className="lg:hidden p-2 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100"
            aria-label="Open menu"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <h1 className="text-xl font-bold text-gray-900">{title}</h1>
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden sm:flex items-center gap-3 px-3 py-1.5 bg-gray-50 rounded-lg">
            {user?.type === 'Staff' ? (
              <Shield className="w-4 h-4 text-primary-600" />
            ) : (
              <User className="w-4 h-4 text-gray-400" />
            )}
            <span className="text-sm font-medium text-gray-700">
              {user?.fullName || user?.username || 'User'}
            </span>
            <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-primary-100 text-primary-700">
              {user?.type === 'Staff' ? (user?.role || 'Staff') : 'Customer'}
            </span>
          </div>
          <button
            onClick={logout}
            className="p-2 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
            aria-label="Logout"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </div>
    </header>
  );
}