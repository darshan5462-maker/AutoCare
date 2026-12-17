import { useEffect, useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import {
  ArrowUpRight,
  ArrowDownRight,
  ChevronLeft,
  ChevronRight,
  Search,
  RefreshCw,
  AlertTriangle,
  Users,
  Car,
  Wrench,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import api, { getErrorMessage } from '../services/api';
import { formatINR, formatNumber, formatDate } from '../utils/format';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import VehicleIllustration from '../components/VehicleIllustration';
import { Skeleton } from '../components/ui/Skeleton';
import ErrorState from '../components/ErrorState';

const DONUT_COLORS = ['#6D28D9', '#2563EB', '#10B981', '#F59E0B', '#F43F5E', '#8B5CF6', '#64748B'];

function RingMetricCard({ label, percent, amount, color = '#EA580C', subtext }) {
  const clamped = Math.min(100, Math.max(0, Math.round(percent || 0)));
  const r = 20;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;

  return (
    <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-[#0F172A]">
      <div className="relative flex h-14 w-14 shrink-0 items-center justify-center">
        <svg className="h-14 w-14 -rotate-90" viewBox="0 0 50 50">
          <circle
            cx="25"
            cy="25"
            r={r}
            fill="none"
            stroke="currentColor"
            strokeWidth="4.5"
            className="text-slate-100 dark:text-slate-800"
          />
          <circle
            cx="25"
            cy="25"
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="4.5"
            strokeDasharray={c}
            strokeDashoffset={offset}
            strokeLinecap="round"
          />
        </svg>
        <span className="absolute text-[11px] font-bold text-slate-800 dark:text-slate-100">
          {clamped}%
        </span>
      </div>
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
        <p className="mt-0.5 text-base font-bold text-slate-900 dark:text-white truncate">{amount}</p>
        {subtext && <p className="text-[11px] text-slate-400 truncate">{subtext}</p>}
      </div>
    </div>
  );
}

export default function StaffDashboard() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [overview, setOverview] = useState(null);
  const [monthlyRev, setMonthlyRev] = useState({ monthly: [], byCategory: [] });
  const [jobStatus, setJobStatus] = useState([]);
  const [mechanics, setMechanics] = useState([]);
  const [jobCards, setJobCards] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [unpaidInvoices, setUnpaidInvoices] = useState([]);
  const [spareParts, setSpareParts] = useState([]);

  // Interactive states
  const [chartMetric, setChartMetric] = useState('billedRevenue');
  const [jobFilter, setJobFilter] = useState('All');
  const [receivableSort, setReceivableSort] = useState('latest');
  const [partsSearch, setPartsSearch] = useState('');
  const [baseDate, setBaseDate] = useState(dayjs().startOf('day'));
  const [selectedDay, setSelectedDay] = useState(dayjs().format('YYYY-MM-DD'));

  const fetchDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const [ovRes, revRes, jobRes, mechRes, srRes, aptRes, invRes, spRes] = await Promise.all([
        api.get('/reports/overview'),
        api.get('/reports/monthly-revenue'),
        api.get('/reports/job-status'),
        api.get('/reports/mechanic-performance'),
        api.get('/service-records', { params: { limit: 15 } }),
        api.get('/appointments', { params: { limit: 30 } }),
        api.get('/invoices', { params: { limit: 20 } }),
        api.get('/spareparts', { params: { limit: 10 } }),
      ]);
      setOverview(ovRes.data.data);
      setMonthlyRev(revRes.data.data);
      setJobStatus(jobRes.data.data);
      setMechanics(mechRes.data.data);
      setJobCards(srRes.data.data || []);
      setAppointments(aptRes.data.data || []);
      setUnpaidInvoices(
        (invRes.data.data || []).filter((r) => (r.invoice?.balanceAmount || 0) > 0)
      );
      setSpareParts(spRes.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  const weekDays = useMemo(
    () => Array.from({ length: 5 }).map((_, i) => baseDate.add(i - 1, 'day')),
    [baseDate]
  );

  const dayAppointments = useMemo(() => {
    const exact = appointments.filter(
      (a) =>
        dayjs(a.preferredDate).format('YYYY-MM-DD') === selectedDay &&
        !['Rejected', 'Cancelled'].includes(a.status)
    );
    if (exact.length > 0) return { items: exact, isFallback: false };
    const upcoming = appointments
      .filter((a) => !['Rejected', 'Cancelled', 'Converted to Job Card'].includes(a.status))
      .slice(0, 4);
    return { items: upcoming, isFallback: true };
  }, [appointments, selectedDay]);

  const sortedReceivables = useMemo(() => {
    const list = [...unpaidInvoices];
    if (receivableSort === 'largest') {
      list.sort((a, b) => (b.invoice?.balanceAmount || 0) - (a.invoice?.balanceAmount || 0));
    }
    return list.slice(0, 4);
  }, [unpaidInvoices, receivableSort]);

  const filteredJobCards = useMemo(() => {
    if (jobFilter === 'All') return jobCards.slice(0, 4);
    return jobCards.filter((j) => j.serviceStatus === jobFilter).slice(0, 4);
  }, [jobCards, jobFilter]);

  const activeInBay = useMemo(
    () => jobCards.filter((j) => !['Completed', 'Delivered'].includes(j.serviceStatus)).slice(0, 5),
    [jobCards]
  );

  const filteredParts = useMemo(() => {
    const q = partsSearch.trim().toLowerCase();
    if (!q) return spareParts.slice(0, 5);
    return spareParts
      .filter(
        (p) =>
          p.partName.toLowerCase().includes(q) ||
          p.partCode.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [spareParts, partsSearch]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-8 space-y-6">
            <div className="grid grid-cols-3 gap-4">
              <Skeleton className="h-24" />
              <Skeleton className="h-24" />
              <Skeleton className="h-24" />
            </div>
            <Skeleton className="h-72" />
            <Skeleton className="h-52" />
          </div>
          <div className="xl:col-span-4 space-y-6">
            <Skeleton className="h-96" />
            <Skeleton className="h-56" />
          </div>
        </div>
      </div>
    );
  }

  if (error) return <ErrorState message={error} onRetry={fetchDashboard} />;

  const kpis = overview?.kpis || {};
  const totalPartsRev = (monthlyRev.monthly || []).reduce((s, m) => s + (m.partsRevenue || 0), 0);
  const totalLabourRev = (monthlyRev.monthly || []).reduce((s, m) => s + (m.labourRevenue || 0), 0);
  const denomRev = Math.max(1, totalPartsRev + totalLabourRev);
  const totalJobCount = jobStatus.reduce((s, j) => s + j.count, 0);
  const collectionPct = kpis.totalRevenue > 0 ? Math.round((kpis.totalCollected / kpis.totalRevenue) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Main 12-Col Bento Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* LEFT 8 COLUMNS */}
        <div className="xl:col-span-8 space-y-6">
          {/* Top KPI Pill Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-[#0F172A]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Total Revenue</span>
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                  {formatINR(kpis.totalRevenue)}
                </span>
                <span className="text-xs font-semibold text-emerald-600">{collectionPct}% paid</span>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-[#0F172A]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Collected Payments</span>
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                  {formatINR(kpis.totalCollected)}
                </span>
                <span className="text-xs font-semibold text-emerald-600">
                  {kpis.completedThisMonth} jobs/mo
                </span>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-[#0F172A]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Pending Receivables</span>
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
                  <ArrowDownRight className="h-3.5 w-3.5" />
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                  {formatINR(kpis.pendingPayments)}
                </span>
                <span className="text-xs font-semibold text-rose-500">
                  {unpaidInvoices.length} open
                </span>
              </div>
            </div>
          </div>

          {/* Smooth Spline Area Chart */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0F172A]">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-4 text-sm">
                {[
                  { id: 'billedRevenue', label: 'Total Revenue' },
                  { id: 'labourRevenue', label: 'Labour Earnings' },
                  { id: 'partsRevenue', label: 'Parts Sales' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setChartMetric(tab.id)}
                    className={`pb-1 font-semibold transition border-b-2 ${
                      chartMetric === tab.id
                        ? 'border-[#6D28D9] text-slate-900 dark:text-white'
                        : 'border-transparent text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={fetchDashboard}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
              >
                <RefreshCw className="h-3 w-3" /> Live MongoDB
              </button>
            </div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyRev.monthly || []}>
                  <defs>
                    <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6D28D9" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#6D28D9" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip formatter={(val) => formatINR(val)} />
                  <Area
                    type="monotone"
                    dataKey={chartMetric}
                    stroke="#6D28D9"
                    strokeWidth={3}
                    fill="url(#revGrad)"
                    dot={{ r: 4, fill: '#6D28D9', strokeWidth: 2, stroke: '#FFFFFF' }}
                    activeDot={{ r: 6 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 4 Donut-Ring Micro Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <RingMetricCard
              label="Parts Revenue"
              percent={(totalPartsRev / denomRev) * 100}
              amount={formatINR(totalPartsRev)}
              color="#EA580C"
              subtext="From job cards"
            />
            <RingMetricCard
              label="Labour Revenue"
              percent={(totalLabourRev / denomRev) * 100}
              amount={formatINR(totalLabourRev)}
              color="#6D28D9"
              subtext="Technician tasks"
            />
            <RingMetricCard
              label="Active Job Cards"
              percent={totalJobCount > 0 ? (kpis.activeJobCards / totalJobCount) * 100 : 0}
              amount={`${formatNumber(kpis.activeJobCards)} Active`}
              color="#2563EB"
              subtext={`of ${totalJobCount} total`}
            />
            <RingMetricCard
              label="Customers & Fleet"
              percent={100}
              amount={`${formatNumber(kpis.totalVehicles)} Vehicles`}
              color="#10B981"
              subtext={`${formatNumber(kpis.totalCustomers)} owners`}
            />
          </div>

          {/* Recent Job Cards Bento Strip (Dark Navy Cards like Image 1) */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0F172A]">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Recent Job Cards
                </h3>
                <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                  {totalJobCount}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {['All', 'Booked', 'Inspection', 'In Progress', 'Waiting for Parts', 'Completed'].map(
                  (st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setJobFilter(st)}
                      className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                        jobFilter === st
                          ? 'bg-[#1E1B4B] text-white dark:bg-indigo-600'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {st}
                    </button>
                  )
                )}
              </div>
            </div>

            {filteredJobCards.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                No job cards in &ldquo;{jobFilter}&rdquo; stage.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {filteredJobCards.map((sr) => {
                  const totalTasks = sr.tasks?.length || 0;
                  const doneTasks = (sr.tasks || []).filter((t) => t.taskStatus === 'Done').length;
                  const pct = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 25;
                  return (
                    <Link
                      key={sr._id}
                      to={`/staff/job-cards/${sr._id}`}
                      className="group flex flex-col justify-between rounded-2xl bg-[#151A30] p-4 text-white shadow-sm transition hover:-translate-y-0.5 hover:ring-2 hover:ring-indigo-500"
                    >
                      <div>
                        <span className="inline-block rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold text-indigo-200">
                          {sr.serviceStatus}
                        </span>
                        <p className="mt-2.5 font-mono text-[11px] text-slate-400">
                          {sr.vehicleId?.make} {sr.vehicleId?.model} &bull;{' '}
                          {sr.vehicleId?.registrationNumber}
                        </p>
                        <p className="mt-1 text-sm font-bold text-white line-clamp-2 group-hover:text-indigo-300">
                          {sr.serviceCategory}
                        </p>
                      </div>

                      <div className="mt-4 space-y-2.5">
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full rounded-full bg-indigo-400"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-400">
                          <span className="truncate max-w-[100px]">{sr.mechanicName}</span>
                          <span className="font-mono text-indigo-300">{sr.jobCardNumber}</span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {/* Image 3 Inspired Section: Vehicles In Progress + Jobs Donut */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0F172A]">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Vehicles In Progress
                </h3>
                <Link
                  to="/staff/job-cards"
                  className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  Open Bays &rarr;
                </Link>
              </div>
              <div className="space-y-2.5">
                {activeInBay.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-500">All vehicles delivered.</p>
                ) : (
                  activeInBay.map((sr) => (
                    <Link
                      key={sr._id}
                      to={`/staff/job-cards/${sr._id}`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-2.5 transition hover:border-indigo-400 hover:bg-indigo-50/30 dark:border-slate-800 dark:bg-slate-900/80 dark:hover:border-indigo-500"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-11 w-16 shrink-0 items-center justify-center rounded-lg bg-white p-1 border border-slate-200 dark:bg-slate-800 dark:border-slate-700">
                          <VehicleIllustration vehicle={sr.vehicleId} className="h-9 w-14" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                            {sr.vehicleId?.make} {sr.vehicleId?.model}
                          </p>
                          <p className="font-mono text-[11px] text-slate-500">
                            {sr.vehicleId?.registrationNumber} &bull; {sr.jobCardNumber}
                          </p>
                        </div>
                      </div>
                      <Badge status={sr.serviceStatus} />
                      <span className="hidden sm:inline text-xs font-medium text-slate-600 dark:text-slate-300 truncate max-w-[100px]">
                        {sr.mechanicName}
                      </span>
                    </Link>
                  ))
                )}
              </div>
            </div>

            <div className="lg:col-span-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0F172A]">
              <h3 className="mb-2 text-base font-bold text-slate-900 dark:text-white">
                Jobs by Status
              </h3>
              <div className="relative h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={jobStatus}
                      dataKey="count"
                      nameKey="status"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={80}
                      paddingAngle={3}
                    >
                      {jobStatus.map((_, idx) => (
                        <Cell key={idx} fill={DONUT_COLORS[idx % DONUT_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-2xl font-extrabold text-slate-900 dark:text-white">
                    {totalJobCount}
                  </span>
                  <span className="text-[11px] text-slate-400">Total Jobs</span>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap justify-center gap-2 text-[11px]">
                {jobStatus.slice(0, 5).map((item, idx) => (
                  <span key={item.status} className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length] }}
                    />
                    {item.status} ({item.count})
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Spare Parts & Low Stock Quick Table */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0F172A]">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Spare Parts Watchlist
                </h3>
                {kpis.lowStockCount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-600 dark:bg-rose-950/50 dark:text-rose-300">
                    <AlertTriangle className="h-3 w-3" /> {kpis.lowStockCount} Low Stock
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    value={partsSearch}
                    onChange={(e) => setPartsSearch(e.target.value)}
                    placeholder="Filter parts..."
                    className="rounded-full border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <Link to="/staff/inventory">
                  <Button size="sm" variant="secondary">
                    View All
                  </Button>
                </Link>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-slate-400 uppercase border-b border-slate-100 dark:border-slate-800">
                  <tr>
                    <th className="py-2.5">Part Code</th>
                    <th className="py-2.5">Part Name</th>
                    <th className="py-2.5">Supplier</th>
                    <th className="py-2.5 text-right">Sell Price</th>
                    <th className="py-2.5 text-center">Stock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredParts.map((sp) => {
                    const isLow = sp.availableQuantity <= sp.minimumStockLevel;
                    return (
                      <tr key={sp._id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-3 font-mono font-bold text-indigo-600 dark:text-indigo-400">
                          {sp.partCode}
                        </td>
                        <td className="py-3 font-medium text-slate-900 dark:text-white">
                          {sp.partName}
                        </td>
                        <td className="py-3 text-slate-500">{sp.supplierName || '—'}</td>
                        <td className="py-3 text-right font-semibold">{formatINR(sp.sellingPrice)}</td>
                        <td className="py-3 text-center">
                          <span
                            className={`rounded-full px-2.5 py-0.5 font-bold ${
                              isLow
                                ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-300'
                                : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                            }`}
                          >
                            {sp.availableQuantity} / {sp.minimumStockLevel}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* RIGHT 4 COLUMNS */}
        <div className="xl:col-span-4 space-y-6">
          {/* Upcoming Appointments Calendar Card */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0F172A]">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Upcoming Appointments
                </h3>
                <p className="text-xs text-slate-400">
                  Today: {kpis.todaysAppointments || 0} scheduled
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setBaseDate((d) => d.subtract(1, 'day'))}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setBaseDate((d) => d.add(1, 'day'))}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* 5-Day Date Strip */}
            <div className="mb-5 grid grid-cols-5 gap-1.5">
              {weekDays.map((day) => {
                const key = day.format('YYYY-MM-DD');
                const active = key === selectedDay;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedDay(key)}
                    className={`flex flex-col items-center rounded-xl py-2 text-center transition ${
                      active
                        ? 'bg-[#EA580C] text-white shadow-sm'
                        : 'bg-slate-50 text-slate-600 hover:bg-slate-100 dark:bg-slate-800/60 dark:text-slate-300'
                    }`}
                  >
                    <span className="text-sm font-bold">{day.format('D')}</span>
                    <span className={`text-[10px] ${active ? 'text-orange-100' : 'text-slate-400'}`}>
                      {day.format('ddd')}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-3">
              {dayAppointments.isFallback && (
                <p className="text-[11px] font-medium text-slate-400">
                  No bookings on {dayjs(selectedDay).format('DD MMM')} — showing upcoming queue:
                </p>
              )}
              {dayAppointments.items.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-500">No upcoming appointments.</p>
              ) : (
                dayAppointments.items.map((apt) => (
                  <div
                    key={apt._id}
                    onClick={() => navigate('/staff/appointments')}
                    className="flex cursor-pointer items-center gap-3 rounded-xl bg-slate-50/90 p-3 transition hover:bg-indigo-50/50 dark:bg-slate-800/50 dark:hover:bg-slate-800"
                  >
                    <div className="w-16 shrink-0 text-[11px] font-semibold text-slate-400">
                      <p className="text-slate-700 dark:text-slate-200">{apt.preferredTime}</p>
                      <p>{formatDate(apt.preferredDate, 'DD MMM')}</p>
                    </div>
                    <div className="h-8 w-0.5 rounded-full bg-indigo-500/40" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                        {apt.customerId?.name}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">
                        {apt.vehicleId?.make} {apt.vehicleId?.model} &bull;{' '}
                        <span className="font-mono font-semibold">{apt.vehicleId?.registrationNumber}</span>
                      </p>
                    </div>
                    <Badge status={apt.status} />
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Accounts Receivable Card */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0F172A]">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Accounts Receivable
                </h3>
                <p className="mt-0.5 text-xl font-extrabold text-slate-900 dark:text-white">
                  {formatINR(kpis.pendingPayments)}
                </p>
              </div>
              <div className="flex items-center gap-1 rounded-full bg-slate-100 p-0.5 text-[11px] dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setReceivableSort('latest')}
                  className={`rounded-full px-2.5 py-1 font-medium ${
                    receivableSort === 'latest'
                      ? 'bg-[#6D28D9] text-white'
                      : 'text-slate-500 dark:text-slate-300'
                  }`}
                >
                  Latest
                </button>
                <button
                  type="button"
                  onClick={() => setReceivableSort('largest')}
                  className={`rounded-full px-2.5 py-1 font-medium ${
                    receivableSort === 'largest'
                      ? 'bg-[#6D28D9] text-white'
                      : 'text-slate-500 dark:text-slate-300'
                  }`}
                >
                  Largest
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {sortedReceivables.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-500">
                  All generated invoices are settled!
                </p>
              ) : (
                sortedReceivables.map((sr) => (
                  <Link
                    key={sr._id}
                    to={`/staff/job-cards/${sr._id}`}
                    className="flex items-center justify-between rounded-xl bg-slate-50 p-3 transition hover:bg-indigo-50/40 dark:bg-slate-800/50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                        {sr.customerId?.name}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {sr.vehicleId?.make} &bull; {sr.vehicleId?.registrationNumber}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-[10px] text-slate-400">
                        {sr.invoice?.invoiceNumber}
                      </p>
                      <p className="text-sm font-bold text-rose-600 dark:text-rose-400">
                        {formatINR(sr.invoice?.balanceAmount)}
                      </p>
                    </div>
                  </Link>
                ))
              )}
            </div>
          </div>

          {/* Active Mechanics Card */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0F172A]">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Active Mechanics
              </h3>
              <span className="text-sm font-bold text-slate-900 dark:text-white">
                {mechanics.length}
              </span>
            </div>
            <div className="space-y-3">
              {mechanics.map((m) => (
                <div
                  key={m.mechanicName}
                  className="flex items-center justify-between gap-3 rounded-xl bg-slate-50/80 p-2.5 dark:bg-slate-800/40"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                      <Wrench className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                        {m.mechanicName}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {m.completedJobs} completed / {m.totalJobs} jobs
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] text-slate-400">Billed</p>
                    <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                      {formatINR(m.totalRevenue)}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
              <Link
                to="/staff/customers"
                className="flex items-center gap-1.5 text-slate-600 hover:text-indigo-600 dark:text-slate-300"
              >
                <Users className="h-3.5 w-3.5" /> {kpis.totalCustomers} Customers
              </Link>
              <Link
                to="/staff/vehicles"
                className="flex items-center gap-1.5 text-slate-600 hover:text-indigo-600 dark:text-slate-300"
              >
                <Car className="h-3.5 w-3.5" /> {kpis.totalVehicles} Vehicles
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
