import { Link } from 'react-router-dom';
import { ArrowRight, Banknote, Shield, Users, BarChart3, DollarSign, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export function Home() {
  return (
    <div className="relative min-h-screen bg-white">
      {/* Navigation Bar */}
      <nav className="fixed w-full z-50 bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center gap-2">
              <Shield className="w-7 h-7 text-primary-600" />
              <span className="text-xl font-extrabold text-gray-900">VaultLedger</span>
            </div>
            <div className="hidden md:flex items-center gap-6">
              <Link to="/" className="text-sm font-medium text-gray-700 hover:text-primary-600 transition-colors">
                Home
              </Link>
              <Link to="/customers" className="text-sm font-medium text-gray-700 hover:text-primary-600 transition-colors">
                Customers
              </Link>
              <Link to="/accounts" className="text-sm font-medium text-gray-700 hover:text-primary-600 transition-colors">
                Accounts
              </Link>
              <Link to="/transfers" className="text-sm font-medium text-gray-700 hover:text-primary-600 transition-colors">
                Transfers
              </Link>
              <Link to="/holds" className="text-sm font-medium text-gray-700 hover:text-primary-600 transition-colors">
                Holds
              </Link>
              <Link to="/eod" className="text-sm font-medium text-gray-700 hover:text-primary-600 transition-colors">
                EOD Jobs
              </Link>
              <Link to="/audit" className="text-sm font-medium text-gray-700 hover:text-primary-600 transition-colors">
                Audit Trail
              </Link>
            </div>
            <div className="flex items-center gap-3">
              <a href="/login" className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 transition-colors inline-block flex items-center gap-1.5 shadow-sm hover:shadow-md">
                Sign In
              </a>
              <Link to="/register" className="flex items-center gap-1.5">
                <Button size="sm" className="bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white shadow-lg hover:shadow-xl transition-all">
                  Create Account
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative py-16 sm:py-20 lg:py-24 overflow-hidden">
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-emerald-50 to-teal-50" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="max-w-2xl text-center">
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-gray-900 tracking-tight mb-4">
              Core Banking Made Simple
            </h1>
            <p className="text-base sm:text-lg text-gray-600 mb-6 max-w-xl mx-auto leading-relaxed">
              Institutional-grade Core Banking & Double-Entry Ledger system with real-time double-entry verification, idempotent transfers, fraud detection, and immutable audit trails.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button size="lg" className="bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white shadow-lg hover:shadow-xl flex items-center gap-2 transition-all">
                <ArrowRight className="w-5 h-5" />
                Get Started Free
              </Button>
              <Button size="lg" variant="outline" className="border-emerald-500 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-900 shadow-md hover:shadow-lg transition-all flex items-center gap-2">
                <ArrowRight className="w-5 h-5" />
                Log in to your account
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-10 bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="p-4 bg-gray-50 rounded-xl border border-gray-200">
              <div className="flex items-center gap-2">
                <Banknote className="w-6 h-6 text-primary-600" />
                <span className="text-xs font-medium text-gray-500">Processing Volume</span>
              </div>
              <p className="mt-1.5 text-xl font-bold text-gray-900">$0M+</p>
            </div>
            <div className="p-4 bg-gray-50 rounded-xl border border-gray-200">
              <div className="flex items-center gap-2">
                <Shield className="w-6 h-6 text-success-600" />
                <span className="text-xs font-medium text-gray-500">Immutable Records</span>
              </div>
              <p className="mt-1.5 text-xl font-bold text-gray-900">100%</p>
            </div>
            <div className="p-4 bg-gray-50 rounded-xl border border-gray-200">
              <div className="flex items-center gap-2">
                <Users className="w-6 h-6 text-warning-600" />
                <span className="text-xs font-medium text-gray-500">Customers</span>
              </div>
              <p className="mt-1.5 text-xl font-bold text-gray-900">10,000+</p>
            </div>
            <div className="p-4 bg-gray-50 rounded-xl border border-gray-200">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-6 h-6 text-primary-600" />
                <span className="text-xs font-medium text-gray-500">Uptime</span>
              </div>
              <p className="mt-1.5 text-xl font-bold text-gray-900">99.9%</p>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-16 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-8">
            <h2 className="text-2xl font-extrabold text-gray-900 mb-2">Everything You Need</h2>
            <p className="text-gray-500 max-w-2xl mx-auto">Powerful features for modern banking operations</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-5 bg-white rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
              <div className="w-10 h-10 bg-emerald-100 rounded-lg flex items-center justify-center mb-3">
                <Users className="w-5 h-5 text-emerald-600" />
              </div>
              <h3 className="text-base font-bold text-gray-900 mb-1.5">Customer Management</h3>
              <p className="text-sm text-gray-500 leading-relaxed">
                Onboard customers with KYC verification, manage profiles, and track KYC status.
              </p>
            </div>
            <div className="p-5 bg-white rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
              <div className="w-10 h-10 bg-teal-100 rounded-lg flex items-center justify-center mb-3">
                <DollarSign className="w-5 h-5 text-teal-600" />
              </div>
              <h3 className="text-base font-bold text-gray-900 mb-1.5">Double-Entry Ledger</h3>
              <p className="text-sm text-gray-500 leading-relaxed">
                Immutable double-entry accounting with SQL CHECK constraints for integrity.
              </p>
            </div>
            <div className="p-5 bg-white rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
              <div className="w-10 h-10 bg-rose-100 rounded-lg flex items-center justify-center mb-3">
                <AlertTriangle className="w-5 h-5 text-rose-600" />
              </div>
              <h3 className="text-base font-bold text-gray-900 mb-1.5">Fraud Detection</h3>
              <p className="text-sm text-gray-500 leading-relaxed">
                Real-time fraud detection with configurable rules and automated blocking.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-12 bg-gradient-to-b from-emerald-600 to-teal-700 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-white mb-2">Ready to Streamline Your Banking?</h2>
            <p className="text-emerald-200 text-sm mb-6">
              Join thousands of institutions using VaultLedger for their core banking operations.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button size="lg" className="bg-gradient-to-r from-rose-500 to-orange-500 hover:from-rose-600 hover:to-orange-600 text-white shadow-lg hover:shadow-xl flex items-center gap-2 transition-all">
                <ArrowRight className="w-5 h-5" />
                Get Started Free
              </Button>
              <Button size="lg" variant="outline" className="border-blue-500 text-blue-700 hover:bg-blue-50 hover:text-blue-900 shadow-md hover:shadow-lg transition-all flex items-center gap-2">
                Contact Sales
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-gray-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-6">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-1.5">
                <Shield className="w-5 h-5 text-emerald-600" />
                <span className="font-bold text-gray-900 text-sm">VaultLedger</span>
              </div>
              <p className="text-xs text-gray-500 mt-1">
                Institutional-grade Core Banking & Double-Entry Ledger System.
              </p>
            </div>
            <div className="flex flex-col gap-1.5">
              <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider mb-2">Product</h3>
              <ul className="space-y-1.5">
                <li><Link to="/accounts" className="text-xs text-gray-500 hover:text-emerald-600">Accounts</Link></li>
                <li><Link to="/transfers" className="text-xs text-gray-500 hover:text-emerald-600">Transfers</Link></li>
                <li><Link to="/holds" className="text-xs text-gray-500 hover:text-emerald-600">Holds & Escrow</Link></li>
                <li><Link to="/eod" className="text-xs text-gray-500 hover:text-emerald-600">EOD Jobs</Link></li>
              </ul>
            </div>
            <div className="flex flex-col gap-1.5">
              <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider mb-2">Company</h3>
              <ul className="space-y-1.5">
                <li><a href="#" className="text-xs text-gray-500 hover:text-emerald-600">About</a></li>
                <li><a href="#" className="text-xs text-gray-500 hover:text-emerald-600">Pricing</a></li>
                <li><a href="#" className="text-xs text-gray-500 hover:text-emerald-600">Contact</a></li>
                <li><a href="#" className="text-xs text-gray-500 hover:text-emerald-600">Documentation</a></li>
              </ul>
            </div>
            <div className="flex flex-col gap-1.5">
              <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider mb-2">Legal</h3>
              <ul className="space-y-1.5">
                <li><a href="#" className="text-xs text-gray-500 hover:text-emerald-600">Privacy Policy</a></li>
                <li><a href="#" className="text-xs text-gray-500 hover:text-emerald-600">Terms of Service</a></li>
                <li><a href="#" className="text-xs text-gray-500 hover:text-emerald-600">Cookie Policy</a></li>
              </ul>
            </div>
          </div>
          <div className="border-t border-gray-200 pt-6">
            <div className="flex flex-col sm:flex-row justify-between items-center gap-3 text-xs text-gray-400">
              <p>© 2026 VaultLedger. All rights reserved.</p>
              <div className="flex gap-3">
                <a href="#" className="text-gray-500 hover:text-emerald-600">Twitter</a>
                <a href="#" className="text-gray-500 hover:text-emerald-600">LinkedIn</a>
                <a href="#" className="text-gray-500 hover:text-emerald-600">GitHub</a>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
