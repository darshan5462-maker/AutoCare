import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  IndianRupee,
  Users,
  Car,
  ClipboardList,
  CheckCircle2,
  Clock,
  CalendarCheck,
  AlertTriangle,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import api, { getErrorMessage } from '../services/api';
import { formatINR, formatNumber, formatDate } from '../utils/format';
import PageHeader from '../components/ui/PageHeader';
import StatCard from '../components/ui/StatCard';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import { Skeleton } from '../components/ui/Skeleton';
import ErrorState from '../components/ErrorState';

const PIE_COLORS = ['#4F46E5', '#2563EB', '#10B981', '#F59E0B', '#F43F5E', '#8B5CF6', '#64748B'];

export default function StaffDashboard() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [overview, setOverview] = useState(null);
  const [monthlyRev, setMonthlyRev] = useState({ monthly: [], byCategory: [] });
  const [serviceVol, setServiceVol] = useState({ monthly: [] });
  const [topParts, setTopParts] = useState([]);
  const [jobStatus, setJobStatus] = useState([]);
  const [paymentStatus, setPaymentStatus] = useState({ statuses: [] });

  const fetchDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const [ovRes, revRes, volRes, partsRes, jobRes, payRes] = await Promise.all([
        api.get('/reports/overview'),
        api.get('/reports/monthly-revenue'),
        api.get('/reports/service-volume'),
        api.get('/reports/top-parts?limit=6'),
        api.get('/reports/job-status'),
        api.get('/reports/payment-status'),
      ]);
      setOverview(ovRes.data.data);
      setMonthlyRev(revRes.data.data);
      setServiceVol(volRes.data.data);
      setTopParts(partsRes.data.data);
      setJobStatus(jobRes.data.data);
      setPaymentStatus(payRes.data.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <div className="grid lg:grid-cols-2 gap-6">
          <Skeleton className="h-80" />
          <Skeleton className="h-80" />
        </div>
      </div>
    );
  }

  if (error) {
    return <ErrorState message={error} onRetry={fetchDashboard} />;
  }

  const kpis = overview?.kpis || {};
  const recent = overview?.recentActivity || {};

  return (
    <div className="space-y-6">
      <PageHeader
        title="Workshop Operations Dashboard"
        description="Real-time KPIs, MongoDB aggregation analytics, and workshop activity across all bays."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={fetchDashboard}>
              <RefreshCw className="h-4 w-4" /> Refresh
            </Button>
            <Link to="/staff/job-cards">
              <Button size="sm">Manage Job Cards</Button>
            </Link>
          </>
        }
      />

      {/* 8 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Total Revenue"
          value={formatINR(kpis.totalRevenue)}
          subtitle={`Collected: ${formatINR(kpis.totalCollected)}`}
          icon={IndianRupee}
          accent="emerald"
        />
        <StatCard
          title="Total Customers"
          value={formatNumber(kpis.totalCustomers)}
          subtitle="Registered vehicle owners"
          icon={Users}
          accent="indigo"
        />
        <StatCard
          title="Registered Vehicles"
          value={formatNumber(kpis.totalVehicles)}
          subtitle="Active fleet under care"
          icon={Car}
          accent="blue"
        />
        <StatCard
          title="Active Job Cards"
          value={formatNumber(kpis.activeJobCards)}
          subtitle="In inspection or repair bays"
          icon={ClipboardList}
          accent="violet"
        />
        <StatCard
          title="Completed This Month"
          value={formatNumber(kpis.completedThisMonth)}
          subtitle="Completed & delivered jobs"
          icon={CheckCircle2}
          accent="emerald"
        />
        <StatCard
          title="Pending Payments"
          value={formatINR(kpis.pendingPayments)}
          subtitle="Outstanding invoice balance"
          icon={Clock}
          accent="amber"
        />
        <StatCard
          title="Today's Appointments"
          value={formatNumber(kpis.todaysAppointments)}
          subtitle="Scheduled bays today"
          icon={CalendarCheck}
          accent="blue"
        />
        <StatCard
          title="Low Stock Parts"
          value={formatNumber(kpis.lowStockCount)}
          subtitle="Below minimum threshold"
          icon={AlertTriangle}
          accent="rose"
        />
      </div>

      {/* 6 Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Monthly Service Volume
              </h3>
              <p className="text-xs text-slate-500">Completed vs active jobs per month</p>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={serviceVol.monthly || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="completedServices" name="Completed" fill="#10B981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="activeServices" name="Active" fill="#4F46E5" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Monthly Revenue Trends
            </h3>
            <p className="text-xs text-slate-500">Billed revenue vs collected payments (INR)</p>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyRev.monthly || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(val) => formatINR(val)} />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="billedRevenue"
                  name="Billed"
                  stroke="#4F46E5"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
                <Line
                  type="monotone"
                  dataKey="collectedRevenue"
                  name="Collected"
                  stroke="#10B981"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Most Used Spare Parts
            </h3>
            <p className="text-xs text-slate-500">Top consumed SKUs by quantity ($unwind)</p>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topParts} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
                <YAxis dataKey="partCode" type="category" width={100} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="totalQuantity" name="Units Used" fill="#2563EB" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Revenue by Service Category
            </h3>
            <p className="text-xs text-slate-500">Total billed value per service category</p>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyRev.byCategory || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(val) => formatINR(val)} />
                <Bar dataKey="revenue" name="Revenue" fill="#4F46E5" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Job Card Status Distribution
            </h3>
            <p className="text-xs text-slate-500">Current distribution across workflow stages</p>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={jobStatus}
                  dataKey="count"
                  nameKey="status"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={90}
                  paddingAngle={3}
                  label
                >
                  {jobStatus.map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Payment Status Distribution
            </h3>
            <p className="text-xs text-slate-500">Invoice settlement status breakdown</p>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={paymentStatus.statuses || []}
                  dataKey="count"
                  nameKey="status"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={90}
                  paddingAngle={3}
                  label
                >
                  {(paymentStatus.statuses || []).map((entry, idx) => {
                    const color =
                      entry.status === 'Paid'
                        ? '#10B981'
                        : entry.status === 'Partial'
                        ? '#F59E0B'
                        : '#F43F5E';
                    return <Cell key={idx} fill={color} />;
                  })}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Recent Activities Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Recent Service Bookings
            </h3>
            <Link to="/staff/appointments" className="text-xs font-medium text-indigo-600 flex items-center gap-1">
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {(recent.recentAppointments || []).map((apt) => (
              <div key={apt._id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-medium text-slate-900 dark:text-white truncate">
                    {apt.appointmentNumber} &bull; {apt.vehicleId?.registrationNumber}
                  </p>
                  <p className="text-slate-500 truncate">
                    {apt.customerId?.name} &bull; {formatDate(apt.preferredDate)}
                  </p>
                </div>
                <Badge status={apt.status} />
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Recently Completed Job Cards
            </h3>
            <Link to="/staff/job-cards" className="text-xs font-medium text-indigo-600 flex items-center gap-1">
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {(recent.recentlyCompleted || []).map((sr) => (
              <Link
                key={sr._id}
                to={`/staff/job-cards/${sr._id}`}
                className="py-2.5 flex items-center justify-between gap-2 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded px-1"
              >
                <div className="min-w-0">
                  <p className="font-medium text-slate-900 dark:text-white truncate">
                    {sr.jobCardNumber} &bull; {sr.vehicleId?.registrationNumber}
                  </p>
                  <p className="text-slate-500 truncate">
                    {sr.customerId?.name} &bull; {formatINR(sr.invoice?.grandTotal || 0)}
                  </p>
                </div>
                <Badge status={sr.serviceStatus} />
              </Link>
            ))}
          </div>
        </Card>

        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Latest Payments
            </h3>
            <Link to="/staff/payments" className="text-xs font-medium text-indigo-600 flex items-center gap-1">
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {(recent.latestPayments || []).map((pay) => (
              <div key={pay._id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-medium text-slate-900 dark:text-white truncate">
                    {pay.paymentId} &bull; {pay.invoiceNumber}
                  </p>
                  <p className="text-slate-500 truncate">
                    {pay.customerId?.name} &bull; {pay.paymentMethod}
                  </p>
                </div>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  {formatINR(pay.amount)}
                </span>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              New Customer Registrations
            </h3>
            <Link to="/staff/customers" className="text-xs font-medium text-indigo-600 flex items-center gap-1">
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {(recent.newCustomers || []).map((cust) => (
              <Link
                key={cust._id}
                to={`/staff/customers/${cust._id}`}
                className="py-2.5 flex items-center justify-between gap-2 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded px-1"
              >
                <div className="min-w-0">
                  <p className="font-medium text-slate-900 dark:text-white truncate">{cust.name}</p>
                  <p className="text-slate-500 truncate">{cust.email}</p>
                </div>
                <span className="text-slate-400">{formatDate(cust.createdAt)}</span>
              </Link>
            ))}
          </div>
        </Card>

        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Low Inventory Alerts
            </h3>
            <Link to="/staff/inventory" className="text-xs font-medium text-indigo-600 flex items-center gap-1">
              Restock <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {(recent.lowStockParts || []).length === 0 ? (
              <p className="py-4 text-xs text-slate-500">All parts are adequately stocked.</p>
            ) : (
              recent.lowStockParts.map((part) => (
                <div key={part._id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 dark:text-white truncate">{part.partName}</p>
                    <p className="text-slate-500">{part.partCode}</p>
                  </div>
                  <span className="rounded-full bg-rose-50 px-2 py-0.5 font-semibold text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                    {part.availableQuantity} / {part.minimumStockLevel}
                  </span>
                </div>
              ))
            )}
          </div>
        </Card>

        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Upcoming Maintenance Reminders
            </h3>
            <Link to="/staff/maintenance" className="text-xs font-medium text-indigo-600 flex items-center gap-1">
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {(recent.upcomingReminders || []).map((rem) => (
              <div key={rem._id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-medium text-slate-900 dark:text-white truncate">
                    {rem.vehicleId?.registrationNumber} &bull; {rem.customerId?.name}
                  </p>
                  <p className="text-slate-500 truncate">{rem.message}</p>
                </div>
                <Badge status={rem.reminderType} />
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
