import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Car,
  CalendarClock,
  Wrench,
  CheckCircle2,
  IndianRupee,
  BellRing,
  CalendarPlus,
  ArrowRight,
} from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { formatINR, formatDate, formatNumber } from '../utils/format';
import { useAuth } from '../context/AuthContext';
import PageHeader from '../components/ui/PageHeader';
import StatCard from '../components/ui/StatCard';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import ServiceStepper from '../components/ServiceStepper';
import { Skeleton } from '../components/ui/Skeleton';
import ErrorState from '../components/ErrorState';

export default function CustomerDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchOverview = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/customer/dashboard');
      setData(res.data.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOverview();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return <ErrorState message={error} onRetry={fetchOverview} />;
  }

  const counts = data?.counts || {};

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${user?.name?.split(' ')[0] || 'Owner'}`}
        description="Monitor your vehicles, active service progress, maintenance reminders, and invoices."
        actions={
          <Link to="/customer/book-service">
            <Button size="sm">
              <CalendarPlus className="h-4 w-4" /> Book Service Appointment
            </Button>
          </Link>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard
          title="My Vehicles"
          value={formatNumber(counts.vehicles)}
          subtitle="Registered in your garage"
          icon={Car}
          accent="indigo"
        />
        <StatCard
          title="Upcoming Appointments"
          value={formatNumber(counts.upcomingAppointments)}
          subtitle="Pending or approved slots"
          icon={CalendarClock}
          accent="blue"
        />
        <StatCard
          title="Active Services"
          value={formatNumber(counts.activeServices)}
          subtitle="Currently in workshop"
          icon={Wrench}
          accent="violet"
        />
        <StatCard
          title="Completed Services"
          value={formatNumber(counts.completedServices)}
          subtitle="Historical service records"
          icon={CheckCircle2}
          accent="emerald"
        />
        <StatCard
          title="Pending Payments"
          value={formatINR(counts.pendingPaymentsAmount)}
          subtitle={`${counts.pendingInvoicesCount || 0} open invoice(s)`}
          icon={IndianRupee}
          accent="amber"
        />
        <StatCard
          title="Maintenance Alerts"
          value={formatNumber(counts.maintenanceAlerts)}
          subtitle="Date, odometer & insurance"
          icon={BellRing}
          accent="rose"
        />
      </div>

      {/* Active Service Tracking */}
      {data?.activeServices?.length > 0 && (
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Live Service Tracking
              </h2>
              <p className="text-xs text-slate-500">Real-time repair progress on your active job cards</p>
            </div>
            <Link to="/customer/services" className="text-xs font-medium text-indigo-600 flex items-center gap-1">
              Details <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="space-y-5">
            {data.activeServices.map((sr) => (
              <div
                key={sr._id}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/40"
              >
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-sm font-bold text-indigo-600 dark:text-indigo-400">
                      {sr.jobCardNumber}
                    </span>
                    <span className="mx-2 text-slate-300">&bull;</span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {sr.vehicleId?.make} {sr.vehicleId?.model} ({sr.vehicleId?.registrationNumber})
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-500">Mechanic: {sr.mechanicName}</span>
                    <Badge status={sr.serviceStatus} />
                  </div>
                </div>
                <ServiceStepper currentStatus={sr.serviceStatus} />
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Maintenance Alerts
            </h3>
            <Link to="/customer/maintenance" className="text-xs font-medium text-indigo-600 flex items-center gap-1">
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          {data?.maintenanceAlerts?.length === 0 ? (
            <p className="py-4 text-sm text-slate-500">All vehicles are up to date on maintenance.</p>
          ) : (
            <div className="space-y-3">
              {data.maintenanceAlerts.map((rem) => (
                <div
                  key={rem._id}
                  className="flex items-start justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      {rem.vehicleId?.registrationNumber} — {rem.vehicleId?.make} {rem.vehicleId?.model}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">{rem.message}</p>
                  </div>
                  <Badge status={rem.reminderType} />
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Upcoming Appointments
            </h3>
            <Link to="/customer/appointments" className="text-xs font-medium text-indigo-600 flex items-center gap-1">
              Manage <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          {data?.upcomingAppointments?.length === 0 ? (
            <p className="py-4 text-sm text-slate-500">No upcoming appointments booked.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.upcomingAppointments.map((apt) => (
                <div key={apt._id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      {apt.appointmentNumber} &bull; {apt.serviceCategory}
                    </p>
                    <p className="text-xs text-slate-500">
                      {apt.vehicleId?.registrationNumber} &bull; {formatDate(apt.preferredDate)} at{' '}
                      {apt.preferredTime}
                    </p>
                  </div>
                  <Badge status={apt.status} />
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
