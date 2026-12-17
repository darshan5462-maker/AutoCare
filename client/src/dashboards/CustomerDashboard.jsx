import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  CalendarPlus,
  Wrench,
  ChevronRight,
  Gauge,
  AlertTriangle,
  MapPin,
  Phone,
  Clock,
  CheckCircle2,
  Droplets,
  Disc,
  Wind,
  Zap,
  Car,
} from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { formatINR, formatDate, formatNumber } from '../utils/format';
import { useAuth } from '../context/AuthContext';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import ServiceStepper from '../components/ServiceStepper';
import VehicleIllustration from '../components/VehicleIllustration';
import { Skeleton } from '../components/ui/Skeleton';
import ErrorState from '../components/ErrorState';

function getCategoryIcon(category = '') {
  const c = category.toLowerCase();
  if (c.includes('brake')) return Disc;
  if (c.includes('oil')) return Droplets;
  if (c.includes('ac')) return Wind;
  if (c.includes('electr') || c.includes('battery')) return Zap;
  return Wrench;
}

export default function CustomerDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [serviceRecords, setServiceRecords] = useState([]);
  const [selectedVehicleIdx, setSelectedVehicleIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Quick Odometer Modal
  const [odoModalOpen, setOdoModalOpen] = useState(false);
  const [newOdo, setNewOdo] = useState('');
  const [savingOdo, setSavingOdo] = useState(false);

  const fetchOverview = async () => {
    setLoading(true);
    setError('');
    try {
      const [ovRes, srRes] = await Promise.all([
        api.get('/customer/dashboard'),
        api.get('/service-records', { params: { limit: 10 } }),
      ]);
      setData(ovRes.data.data);
      setServiceRecords(srRes.data.data || []);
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
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-5">
          <Skeleton className="h-14 w-80" />
          <Skeleton className="h-44" />
          <Skeleton className="h-72" />
        </div>
        <div className="lg:col-span-4 space-y-4">
          <Skeleton className="h-28" />
          <Skeleton className="h-36" />
          <Skeleton className="h-44" />
        </div>
      </div>
    );
  }

  if (error) return <ErrorState message={error} onRetry={fetchOverview} />;

  const counts = data?.counts || {};
  const vehicles = data?.vehicles || [];
  const activeVehicle = vehicles[selectedVehicleIdx] || vehicles[0] || null;
  const firstName = user?.name?.split(' ')[0] || 'Owner';

  const vehicleAlerts = (data?.maintenanceAlerts || []).filter(
    (a) => String(a.vehicleId?._id || a.vehicleId) === String(activeVehicle?._id)
  );

  const vehicleHistory = activeVehicle
    ? serviceRecords.filter(
        (sr) => String(sr.vehicleId?._id || sr.vehicleId) === String(activeVehicle._id)
      )
    : serviceRecords;

  const displayTimeline = (vehicleHistory.length > 0 ? vehicleHistory : serviceRecords).slice(0, 4);

  const handleOdometerSave = async (e) => {
    e.preventDefault();
    if (!activeVehicle) return;
    setSavingOdo(true);
    try {
      const res = await api.patch(`/vehicles/${activeVehicle._id}/odometer`, {
        currentOdometer: Number(newOdo),
      });
      toast.success(
        res.data.triggeredReminders?.length
          ? `Odometer updated! ${res.data.triggeredReminders.length} maintenance alert(s) triggered.`
          : 'Odometer updated!'
      );
      setOdoModalOpen(false);
      fetchOverview();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingOdo(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* LEFT 8 COLUMNS (Image 2 Style) */}
      <div className="lg:col-span-8 space-y-6">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Hi {firstName} — Your Vehicles
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Here&rsquo;s your vehicle info, upcoming maintenance thresholds, and service history.
          </p>
        </div>

        {/* Vehicle Selector Tabs */}
        {vehicles.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {vehicles.map((v, idx) => (
              <button
                key={v._id}
                type="button"
                onClick={() => setSelectedVehicleIdx(idx)}
                className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  idx === selectedVehicleIdx
                    ? 'bg-slate-900 text-white dark:bg-indigo-600'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                <Car className="h-3.5 w-3.5" />
                {v.registrationNumber} ({v.make} {v.model})
              </button>
            ))}
          </div>
        )}

        {/* Vehicle Showcase Hero Card */}
        {activeVehicle ? (
          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-col sm:flex-row items-center gap-6">
              <div className="shrink-0">
                <VehicleIllustration vehicle={activeVehicle} className="h-32 w-56" />
              </div>

              <div className="flex-1 space-y-2.5 text-center sm:text-left">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                    {activeVehicle.manufacturingYear} {activeVehicle.make} {activeVehicle.model}
                  </h2>
                  <span className="rounded-lg bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    {activeVehicle.registrationNumber}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 text-sm text-slate-600 dark:text-slate-300">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Gauge className="h-4 w-4 text-slate-400" />
                    {formatNumber(activeVehicle.currentOdometer)} km
                  </span>
                  <span className="text-slate-300">&bull;</span>
                  <span>{activeVehicle.fuelType}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setNewOdo(String(activeVehicle.currentOdometer));
                      setOdoModalOpen(true);
                    }}
                    className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    Update Odometer
                  </button>
                </div>

                {vehicleAlerts.length > 0 ? (
                  <div className="inline-flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                    <span>{vehicleAlerts[0].message}</span>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>
                      Next service due: {formatDate(activeVehicle.nextServiceDueDate)} or{' '}
                      {formatNumber(activeVehicle.nextServiceDueOdometer)} km
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
            <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
              No vehicles registered yet.
            </p>
            <Link to="/customer/vehicles" className="mt-3 inline-block">
              <Button size="sm">Add Your First Vehicle</Button>
            </Link>
          </div>
        )}

        {/* Active Job Card Stepper (if in workshop) */}
        {data?.activeServices?.length > 0 && (
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Active Workshop Progress
              </h3>
              <Link
                to="/customer/services"
                className="text-xs font-semibold text-indigo-600 hover:underline"
              >
                Track Details &rarr;
              </Link>
            </div>
            {data.activeServices.slice(0, 1).map((sr) => (
              <div key={sr._id} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-mono font-bold text-indigo-600">
                    {sr.jobCardNumber} &bull; {sr.vehicleId?.registrationNumber}
                  </span>
                  <Badge status={sr.serviceStatus} />
                </div>
                <ServiceStepper currentStatus={sr.serviceStatus} />
              </div>
            ))}
          </div>
        )}

        {/* Service History Vertical Timeline (Image 2 Style) */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-5 flex items-center justify-between">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Service History</h3>
            <span className="text-xs text-slate-400">
              {counts.completedServices || 0} completed service(s)
            </span>
          </div>

          {displayTimeline.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              No service records found for your account yet.
            </p>
          ) : (
            <div className="relative space-y-5 pl-2">
              {/* Vertical Connector Line */}
              <div className="absolute left-[23px] top-4 bottom-4 w-0.5 bg-slate-200 dark:bg-slate-800" />

              {displayTimeline.map((sr) => {
                const Icon = getCategoryIcon(sr.serviceCategory);
                const amount = sr.invoice?.isGenerated
                  ? sr.invoice.grandTotal
                  : (sr.tasks || []).reduce((s, t) => s + Number(t.labourCost || 0), 0) +
                    (sr.partsUsed || []).reduce((s, p) => s + Number(p.totalPrice || 0), 0);

                return (
                  <Link
                    key={sr._id}
                    to="/customer/history"
                    className="group relative flex items-center justify-between gap-4 rounded-xl p-2 transition hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EA580C] text-white shadow-sm">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs text-slate-400">
                          {formatDate(sr.checkInDate)} &bull; {sr.jobCardNumber}
                        </p>
                        <p className="truncate text-sm font-bold text-slate-900 group-hover:text-indigo-600 dark:text-white">
                          {sr.serviceCategory} — {sr.vehicleId?.registrationNumber}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          AutoCare Service Centre &bull; Mechanic: {sr.mechanicName}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right">
                        <p className="text-sm font-bold text-slate-900 dark:text-white">
                          {formatINR(amount)}
                        </p>
                        <Badge status={sr.serviceStatus} />
                      </div>
                      <ChevronRight className="h-4 w-4 text-slate-400" />
                    </div>
                  </Link>
                );
              })}
            </div>
          )}

          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
            <Link
              to="/customer/history"
              className="flex w-full items-center justify-center rounded-xl border border-slate-200 py-2.5 text-xs font-semibold text-[#EA580C] hover:bg-orange-50/50 dark:border-slate-800 dark:text-indigo-400 dark:hover:bg-slate-800"
            >
              View all services
            </Link>
          </div>
        </div>
      </div>

      {/* RIGHT 4 COLUMNS ACTION RAIL (Image 2 Style) */}
      <div className="lg:col-span-4 space-y-4">
        <Link
          to="/customer/book-service"
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#EA580C] px-5 py-4 text-sm font-bold text-white shadow-sm transition hover:bg-[#DC2626]"
        >
          <CalendarPlus className="h-5 w-5" /> Book New Service
        </Link>

        <Link
          to="/customer/services"
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-semibold text-slate-800 shadow-sm transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
        >
          <Wrench className="h-4 w-4 text-indigo-600" /> Track Live Service ({counts.activeServices || 0})
        </Link>

        {/* Pay Invoice Summary Card */}
        <Link
          to="/customer/invoices"
          className="block rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-400 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500">Outstanding Invoices</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
                {formatINR(counts.pendingPaymentsAmount || 0)}
              </p>
              <span
                className={`mt-2 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  (counts.pendingPaymentsAmount || 0) > 0
                    ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                    : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                }`}
              >
                {(counts.pendingPaymentsAmount || 0) > 0
                  ? `${counts.pendingInvoicesCount} Invoice(s) Due`
                  : 'All Invoices Paid'}
              </span>
            </div>
            <ChevronRight className="h-5 w-5 text-slate-400" />
          </div>
        </Link>

        {/* Appointments Quick Card */}
        <Link
          to="/customer/appointments"
          className="block rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-400 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500">Upcoming Appointments</p>
              <p className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
                {counts.upcomingAppointments || 0} Scheduled
              </p>
            </div>
            <ChevronRight className="h-5 w-5 text-slate-400" />
          </div>
        </Link>

        {/* Shop Info Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">Shop Info</h4>
          <div className="mt-3 space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">
                  AutoCare Service Centre
                </p>
                <p>Plot 42, MIDC Automotive Hub, Pune - 411018</p>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <Phone className="h-4 w-4 shrink-0 text-slate-400" />
              <span>+91 20 2748 9012</span>
            </div>
            <div className="flex items-start gap-2.5">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              <div>
                <p>Mon – Fri: 9:00 AM – 7:00 PM</p>
                <p>Sat: 9:00 AM – 4:00 PM</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Odometer Update Modal */}
      <Modal
        isOpen={odoModalOpen}
        onClose={() => setOdoModalOpen(false)}
        title={`Update Odometer — ${activeVehicle?.registrationNumber}`}
        subtitle={`Current reading: ${formatNumber(activeVehicle?.currentOdometer)} km`}
        size="sm"
      >
        <form onSubmit={handleOdometerSave} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              New Odometer Reading (km)
            </label>
            <input
              type="number"
              required
              min={activeVehicle?.currentOdometer || 0}
              value={newOdo}
              onChange={(e) => setNewOdo(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOdoModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingOdo}>
              Save Reading
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
