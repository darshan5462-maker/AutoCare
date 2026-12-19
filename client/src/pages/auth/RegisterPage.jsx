import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import {
  Wrench,
  User,
  Phone,
  Mail,
  Lock,
  Eye,
  EyeOff,
  MapPin,
  ChevronDown,
  ChevronUp,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getErrorMessage } from '../../services/api';
import AuthShowcase from '../../components/AuthShowcase';
import Button from '../../components/ui/Button';

const registerSchema = z.object({
  name: z.string().min(2, 'Full name is required'),
  email: z.string().email('Valid email is required'),
  phone: z.string().min(8, 'Valid phone number is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  pinCode: z.string().optional(),
});

export default function RegisterPage() {
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [showAddress, setShowAddress] = useState(false);
  const [formError, setFormError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (values) => {
    setFormError('');
    try {
      const user = await registerUser(values);
      toast.success(`Account created! Welcome to AutoCare, ${user.name}.`);
      navigate('/customer/dashboard', { replace: true });
    } catch (err) {
      const msg =
        err?.message === 'Network Error'
          ? 'Unable to reach the AutoCare server. Please try again shortly.'
          : getErrorMessage(err);
      setFormError(msg);
      toast.error(msg);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-[#F6F7FB] dark:bg-[#0B0F19]">
      <AuthShowcase badge="Join Thousands of Vehicle Owners" />

      <div className="flex items-center justify-center p-6 sm:p-10 lg:p-12">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#6D28D9] text-white shadow-md">
              <Wrench className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-slate-900 dark:text-white">AutoCare</h1>
              <p className="text-xs text-slate-500">Smart Vehicle Care. Simplified Maintenance.</p>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200/80 bg-white p-7 sm:p-8 shadow-[0_8px_30px_rgba(16,24,40,0.06)] dark:border-[#1E2942] dark:bg-[#13192B]">
            <div className="mb-6">
              <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                Create your account
              </h2>
              <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                Register your vehicles, book workshop slots, and track service live.
              </p>
            </div>

            {formError && (
              <div
                role="alert"
                className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label
                  htmlFor="reg-name"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Full Name *
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="reg-name"
                    autoComplete="name"
                    {...register('name')}
                    placeholder="e.g. Aarav Mehta"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#6D28D9] focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-500/20 dark:border-[#273352] dark:bg-[#0B0F19] dark:text-white"
                  />
                </div>
                {errors.name && <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>}
              </div>

              <div>
                <label
                  htmlFor="reg-phone"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Phone Number *
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="reg-phone"
                    autoComplete="tel"
                    {...register('phone')}
                    placeholder="+91 98765 43210"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#6D28D9] focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-500/20 dark:border-[#273352] dark:bg-[#0B0F19] dark:text-white"
                  />
                </div>
                {errors.phone && (
                  <p className="mt-1 text-xs text-rose-600">{errors.phone.message}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="reg-email"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Email Address *
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    {...register('email')}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#6D28D9] focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-500/20 dark:border-[#273352] dark:bg-[#0B0F19] dark:text-white"
                  />
                </div>
                {errors.email && (
                  <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="reg-password"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Password *
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    {...register('password')}
                    placeholder="Minimum 6 characters"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#6D28D9] focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-500/20 dark:border-[#273352] dark:bg-[#0B0F19] dark:text-white"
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

              {/* Optional expandable address fields to reduce signup friction */}
              <button
                type="button"
                onClick={() => setShowAddress((v) => !v)}
                className="flex w-full items-center justify-between rounded-xl border border-dashed border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:border-[#6D28D9] hover:text-[#6D28D9] dark:border-slate-700 dark:text-slate-400"
              >
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5" /> Add address details (optional)
                </span>
                {showAddress ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>

              {showAddress && (
                <div className="space-y-3 rounded-xl bg-slate-50 p-3.5 dark:bg-[#0B0F19]">
                  <input
                    {...register('address')}
                    placeholder="Street Address"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-[#273352] dark:bg-[#13192B] dark:text-white"
                  />
                  <div className="grid grid-cols-3 gap-2.5">
                    <input
                      {...register('city')}
                      placeholder="City"
                      className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-[#273352] dark:bg-[#13192B] dark:text-white"
                    />
                    <input
                      {...register('state')}
                      placeholder="State"
                      className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-[#273352] dark:bg-[#13192B] dark:text-white"
                    />
                    <input
                      {...register('pinCode')}
                      placeholder="PIN Code"
                      className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-[#273352] dark:bg-[#13192B] dark:text-white"
                    />
                  </div>
                </div>
              )}

              <Button
                type="submit"
                loading={isSubmitting}
                className="w-full py-3 text-sm font-bold shadow-md shadow-violet-600/20"
              >
                Create Account &amp; Continue
              </Button>
            </form>

            <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
              Already have an account?{' '}
              <Link
                to="/login"
                className="font-bold text-[#6D28D9] hover:text-[#5B21B6] dark:text-violet-400"
              >
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
