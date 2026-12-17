import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  HeartPulse,
  KeyRound,
  LogIn,
  Shield,
  Stethoscope,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const DEMO_ACCOUNTS = [
  {
    role: 'Admin',
    email: 'admin@demo.com',
    pass: 'Admin@123',
    icon: Shield,
    badge: 'bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300',
  },
  {
    role: 'Doctor',
    email: 'doctor@demo.com',
    pass: 'Doctor@123',
    icon: Stethoscope,
    badge: 'bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-300',
  },
  {
    role: 'Patient',
    email: 'patient@demo.com',
    pass: 'Patient@123',
    icon: User,
    badge: 'bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300',
  },
];

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const performLogin = async (targetEmail: string, targetPassword: string) => {
    setError('');
    setSubmitting(true);
    try {
      const loggedInUser = await login(targetEmail, targetPassword);
      showToast('success', 'Welcome back', `Signed in as ${loggedInUser.name}`);
      navigate(loggedInUser.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to sign in. Check credentials.';
      setError(message);
      showToast('error', 'Sign-in failed', message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void performLogin(email, password);
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-gradient-to-br from-sky-50 via-white to-teal-50 px-4 py-10 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <div className="mx-auto w-full max-w-md">
        <Link
          to="/"
          className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-sky-600 dark:text-slate-400"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Home
        </Link>

        <div className="glass-card p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-teal-500 text-white shadow-sm">
              <HeartPulse className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-white">
                Sign in to PulseCare
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Patient Health Monitoring System
              </p>
            </div>
          </div>

          {error && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="doctor@demo.com"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 pr-10 text-sm outline-none focus:border-sky-500 dark:border-slate-700 dark:bg-slate-950"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-600 to-teal-600 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" />
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          {/* Demo Accounts Hint */}
          <div className="mt-6 rounded-2xl border border-sky-200/80 bg-sky-50/70 p-4 dark:border-sky-900/60 dark:bg-sky-950/30">
            <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-800 dark:text-sky-300">
              <KeyRound className="h-3.5 w-3.5" />
              Demo Accounts (Click to Sign In)
            </div>
            <div className="space-y-2">
              {DEMO_ACCOUNTS.map((acc) => {
                const Icon = acc.icon;
                return (
                  <button
                    key={acc.email}
                    type="button"
                    disabled={submitting}
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword(acc.pass);
                      void performLogin(acc.email, acc.pass);
                    }}
                    className="flex w-full items-center justify-between rounded-xl border border-white/80 bg-white px-3 py-2 text-left text-xs shadow-sm transition hover:border-sky-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-sky-700"
                  >
                    <span className="flex items-center gap-2">
                      <Icon className="h-4 w-4 text-sky-600" />
                      <span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {acc.email}
                        </span>
                        <span className="ml-2 text-slate-400">{acc.pass}</span>
                      </span>
                    </span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${acc.badge}`}>
                      {acc.role}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <p className="mt-5 text-center text-xs text-slate-600 dark:text-slate-400">
            New to PulseCare?{' '}
            <Link
              to="/register"
              className="font-semibold text-sky-600 hover:underline dark:text-sky-400"
            >
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
