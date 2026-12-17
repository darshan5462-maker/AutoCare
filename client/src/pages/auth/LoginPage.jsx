import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { Wrench, Shield, UserCheck, ArrowRight, Lock, Mail } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getErrorMessage } from '../../services/api';
import Button from '../../components/ui/Button';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [demoLoading, setDemoLoading] = useState(null);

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
    const user = await login(email, password);
    toast.success(`Welcome back, ${user.name}!`);
    navigate(user.role === 'staff' ? '/staff/dashboard' : '/customer/dashboard', { replace: true });
  };

  const onSubmit = async (values) => {
    try {
      await performLogin(values.email, values.password);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Invalid credentials'));
    }
  };

  const handleDemoLogin = async (role) => {
    const creds =
      role === 'staff'
        ? { email: 'staff@autocare.in', password: 'Staff@123' }
        : { email: 'rahul@autocare.in', password: 'Customer@123' };

    setValue('email', creds.email);
    setValue('password', creds.password);
    setDemoLoading(role);
    try {
      await performLogin(creds.email, creds.password);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Demo login failed. Make sure the backend & seed ran.'));
    } finally {
      setDemoLoading(null);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-slate-50 dark:bg-slate-950">
      {/* Left Brand Showcase */}
      <div className="hidden lg:flex flex-col justify-between bg-[#101828] p-12 text-white">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 shadow-lg">
            <Wrench className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">AutoCare</h1>
            <p className="text-xs text-slate-400">Smart Vehicle Care. Simplified Maintenance.</p>
          </div>
        </div>

        <div className="max-w-lg space-y-6">
          <span className="inline-flex items-center rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
            Workshop Operations &amp; Customer Care Platform
          </span>
          <h2 className="text-4xl font-bold leading-tight tracking-tight">
            Centralized Service Bay, Inventory &amp; Billing Management.
          </h2>
          <p className="text-slate-300 leading-relaxed">
            Built on MongoDB, Express, React, and Node.js with embedded job card tasks, atomic
            inventory transactions, GST invoicing, automated maintenance alerts, and live
            aggregation analytics.
          </p>
          <div className="grid grid-cols-2 gap-4 pt-2">
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
              <p className="text-sm font-semibold text-white">Job Card Lifecycle</p>
              <p className="mt-1 text-xs text-slate-400">
                Real-time repair progress, technician tasks &amp; spare parts tracking.
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
              <p className="text-sm font-semibold text-white">Smart Reminders</p>
              <p className="mt-1 text-xs text-slate-400">
                Automated date &amp; odometer threshold monitoring with Node-Cron.
              </p>
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-500">
          AutoCare Automotive SaaS &bull; Powered by MongoDB Aggregation &amp; ACID Transactions
        </p>
      </div>

      {/* Right Auth Form */}
      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-7">
          <div className="lg:hidden flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <Wrench className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900 dark:text-white">AutoCare</h1>
              <p className="text-xs text-slate-500">Smart Vehicle Care. Simplified Maintenance.</p>
            </div>
          </div>

          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Sign in to your account
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Access the staff workshop suite or your vehicle owner dashboard.
            </p>
          </div>

          {/* Demo Role Switcher */}
          <div className="space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Quick Demo Access (Real Backend Auth)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleDemoLogin('staff')}
                disabled={Boolean(demoLoading)}
                className="group flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-left shadow-sm transition hover:border-indigo-500 hover:ring-2 hover:ring-indigo-500/15 disabled:opacity-60 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                  <Shield className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1">
                    Login as Staff
                    <ArrowRight className="h-3.5 w-3.5 opacity-0 transition group-hover:opacity-100" />
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">staff@autocare.in</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleDemoLogin('customer')}
                disabled={Boolean(demoLoading)}
                className="group flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-left shadow-sm transition hover:border-blue-500 hover:ring-2 hover:ring-blue-500/15 disabled:opacity-60 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-500"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
                  <UserCheck className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1">
                    Login as Customer
                    <ArrowRight className="h-3.5 w-3.5 opacity-0 transition group-hover:opacity-100" />
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">rahul@autocare.in</p>
                </div>
              </button>
            </div>
          </div>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200 dark:border-slate-800" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-slate-50 px-2.5 text-slate-400 dark:bg-slate-950">
                Or continue with credentials
              </span>
            </div>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Email Address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  {...register('email')}
                  placeholder="you@example.com"
                  className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
              {errors.email && (
                <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="password"
                  {...register('password')}
                  placeholder="Enter your password"
                  className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
              {errors.password && (
                <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>
              )}
            </div>

            <Button type="submit" loading={isSubmitting} className="w-full py-2.5">
              Sign In
            </Button>
          </form>

          <p className="text-center text-sm text-slate-600 dark:text-slate-400">
            New vehicle owner?{' '}
            <Link
              to="/register"
              className="font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
            >
              Create Customer Account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
