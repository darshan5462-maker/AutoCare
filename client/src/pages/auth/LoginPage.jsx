import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import {
  Wrench,
  UserCheck,
  ArrowRight,
  Lock,
  Mail,
  Eye,
  EyeOff,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getErrorMessage } from '../../services/api';
import AuthShowcase from '../../components/AuthShowcase';
import Button from '../../components/ui/Button';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [demoLoading, setDemoLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState('');

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const performLogin = async (email, password) => {
    setFormError('');
    const user = await login(email, password);
    toast.success(`Welcome back, ${user.name}!`);
    navigate(user.role === 'staff' ? '/staff/dashboard' : '/customer/dashboard', { replace: true });
  };

  const onSubmit = async (values) => {
    try {
      await performLogin(values.email, values.password);
    } catch (err) {
      const msg =
        err?.message === 'Network Error'
          ? 'Unable to reach the AutoCare server. Please try again in a moment.'
          : getErrorMessage(err, 'Invalid email or password.');
      setFormError(msg);
      toast.error(msg);
    }
  };

  const handleDemoLogin = async () => {
    const creds = { email: 'rahul@autocare.in', password: 'Customer@123' };
    setValue('email', creds.email);
    setValue('password', creds.password);
    setDemoLoading(true);
    try {
      await performLogin(creds.email, creds.password);
    } catch (err) {
      const msg =
        err?.message === 'Network Error'
          ? 'Unable to reach the AutoCare server. Please check backend connectivity or try again shortly.'
          : getErrorMessage(err, 'Demo login failed. Please try again.');
      setFormError(msg);
      toast.error(msg);
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-[#F6F7FB] dark:bg-[#0B0F19]">
      <AuthShowcase />

      {/* Right Auth Column */}
      <div className="flex items-center justify-center p-6 sm:p-10 lg:p-14">
        <div className="w-full max-w-md space-y-6">
          {/* Mobile Brand Header */}
          <div className="lg:hidden flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#6D28D9] text-white shadow-md">
              <Wrench className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-slate-900 dark:text-white">AutoCare</h1>
              <p className="text-xs text-slate-500">Smart Vehicle Care. Simplified Maintenance.</p>
            </div>
          </div>

          {/* Elevated Form Card */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-7 sm:p-8 shadow-[0_8px_30px_rgba(16,24,40,0.06)] dark:border-[#1E2942] dark:bg-[#13192B]">
            <div className="mb-6">
              <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                Welcome back
              </h2>
              <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                Sign in to manage your vehicles, appointments, and service history.
              </p>
            </div>

            {/* Persistent Inline Error Banner */}
            {formError && (
              <div
                role="alert"
                className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            {/* Quick Customer Demo */}
            <button
              type="button"
              onClick={handleDemoLogin}
              disabled={demoLoading || isSubmitting}
              className="group flex w-full items-center justify-between gap-3 rounded-2xl border border-violet-200/80 bg-violet-50/70 p-3.5 text-left transition hover:border-[#6D28D9] hover:bg-violet-50 disabled:opacity-60 dark:border-violet-800/50 dark:bg-violet-950/25 dark:hover:border-violet-500"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#6D28D9] text-white shadow-sm">
                  <UserCheck className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    {demoLoading ? 'Signing in...' : 'Try Customer Demo'}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    Explore a pre-loaded garage &bull; rahul@autocare.in
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-[#6D28D9] transition group-hover:translate-x-0.5 dark:text-violet-400" />
            </button>

            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200 dark:border-[#1E2942]" />
              </div>
              <div className="relative flex justify-center text-[11px] font-semibold uppercase tracking-wider">
                <span className="bg-white px-3 text-slate-400 dark:bg-[#13192B]">
                  Or sign in with email
                </span>
              </div>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    {...register('email')}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-[#6D28D9] focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-500/20 dark:border-[#273352] dark:bg-[#0B0F19] dark:text-white"
                  />
                </div>
                {errors.email && (
                  <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    {...register('password')}
                    placeholder="Enter your password"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-10 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-[#6D28D9] focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-500/20 dark:border-[#273352] dark:bg-[#0B0F19] dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>
                )}
              </div>

              <Button
                type="submit"
                loading={isSubmitting}
                disabled={demoLoading}
                className="w-full py-3 text-sm font-bold shadow-md shadow-violet-600/20"
              >
                Sign In to AutoCare
              </Button>
            </form>

            <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
              New vehicle owner?{' '}
              <Link
                to="/register"
                className="font-bold text-[#6D28D9] hover:text-[#5B21B6] dark:text-violet-400"
              >
                Create Account
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
