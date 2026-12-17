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
  Check,
  RotateCcw,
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
import VehicleIllustration from '../components/VehicleIllustration';
import { Skeleton } from '../components/ui/Skeleton';
import ErrorState from '../components/ErrorState';

const DONUT_COLORS = ['#38BDF8', '#6D28D9', '#818CF8', '#10B981', '#F59E0B', '#F43F5E', '#64748B'];

function RingMetricCard({ label, percent, amount, color = '#EA580C' }) {
  const clamped = Math.min(100, Math.max(0, Math.round(percent || 0)));
  const r = 19;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;

  return (
    <div className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white px-3.5 py-3.5 shadow-[0_1px_3px_rgba(16,24,40,0.04)] dark:border-[#1E2942] dark:bg-[#13192B]">
      <div className="relative flex h-12 w-12 shrink-0 items-center justify-center">
        <svg className="h-12 w-12 -rotate-90" viewBox="0 0 46 46">
          <circle
            cx="23"
            cy="23"
            r={r}
            fill="none"
            stroke="currentColor"
            strokeWidth="4"
            className="text-slate-100 dark:text-slate-800"
          />
          <circle
            cx="23"
            cy="23"
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="4"
            strokeDasharray={c}
            strokeDashoffset={offset}
            strokeLinecap="round"
          />
        </svg>
        <span className="absolute text-[10px] font-bold text-slate-800 dark:text-slate-100">
          {clamped}%
        </span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{label}</p>
        <p className="mt-0.5 text-sm font-extrabold text-slate-900 dark:text-white whitespace-nowrap">
          {amount}
        </p>
      </div>
    </div>
  );
}

const JOB_LEGEND = [
  { status: 'Booked', label: 'Booked', dot: 'bg-sky-500', pill: 'bg-sky-100 text-sky-700' },
  { status: 'Inspection', label: 'Inspection', dot: 'bg-blue-500', pill: 'bg-blue-100 text-blue-700' },
  { status: 'In Progress', label: 'In Progress', dot: 'bg-amber-500', pill: 'bg-amber-100 text-amber-700' },
  { status: 'Waiting for Parts', label: 'Waiting', dot: 'bg-violet-500', pill: 'bg-violet-100 text-violet-700' },
  { status: 'Completed', label: 'Completed', dot: 'bg-emerald-500', pill: 'bg-emerald-100 text-emerald-700' },
];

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

  const [chartMetric, setChartMetric] = useState('billedRevenue');
  const [jobFilter, setJobFilter] = useState('All');
  const [receivableSort, setReceivableSort] = useState('latest');
  const [partsSearch, setPartsSearch] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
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
        api.get('/spareparts', { params: { limit: 15 } }),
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
    if (exact.length > 0) return { items: exact.slice(0, 4), isFallback: false };
    const upcoming = appointments
      .filter((a) => !['Rejected', 'Cancelled'].includes(a.status))
      .slice(0, 4);
    return { items: upcoming, isFallback: true };
  }, [appointments, selectedDay]);

  const sortedReceivables = useMemo(() => {
    const list = [...unpaidInvoices];
    if (receivableSort === 'largest') {
      list.sort((a, b) => (b.invoice?.balanceAmount || 0) - (a.invoice?.balanceAmount || 0));
    }
    return list.slice(0, 3);
  }, [unpaidInvoices, receivableSort]);

  const statusCountsMap = useMemo(() => {
    const map = {};
    jobStatus.forEach((s) => {
      map[s.status] = s.count;
    });
    return map;
  }, [jobStatus]);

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
    return spareParts
      .filter((p) => {
        if (lowStockOnly && p.availableQuantity > p.minimumStockLevel) return false;
        if (!q) return true;
        return (
          p.partName.toLowerCase().includes(q) ||
          p.partCode.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
        );
      })
      .slice(0, 5);
  }, [spareParts, partsSearch, lowStockOnly]);

  if (loading) {
    return (
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8 space-y-5">
          <div className="grid grid-cols-3 gap-4">
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
          </div>
          <Skeleton className="h-64" />
          <Skeleton className="h-44" />
        </div>
        <div className="xl:col-span-4 space-y-5">
          <Skeleton className="h-80" />
          <Skeleton className="h-56" />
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
  const collectionPct =
    kpis.totalRevenue > 0 ? Math.round((kpis.totalCollected / kpis.totalRevenue) * 100) : 0;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
      {/* LEFT 8 COLUMNS */}
      <div className="xl:col-span-8 space-y-5">
        {/* Top 3 Compact KPI Cards (Image 1 Proportions) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-[0_1px_3px_rgba(16,24,40,0.04)] dark:border-[#1E2942] dark:bg-[#13192B]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Total Revenue</span>
              <ArrowUpRight className="h-4 w-4 text-indigo-600" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                {formatINR(kpis.totalRevenue)}
              </span>
              <span className="text-xs font-semibold text-emerald-600">{collectionPct}%</span>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-[0_1px_3px_rgba(16,24,40,0.04)] dark:border-[#1E2942] dark:bg-[#13192B]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Collected</span>
              <ArrowUpRight className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                {formatINR(kpis.totalCollected)}
              </span>
              <span className="text-xs font-semibold text-emerald-600">
                {kpis.completedThisMonth} jobs
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-[0_1px_3px_rgba(16,24,40,0.04)] dark:border-[#1E2942] dark:bg-[#13192B]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Pending Balance</span>
              <ArrowDownRight className="h-4 w-4 text-rose-500" />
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

        {/* Smooth Spline Revenue Chart (Image 1 & 3) */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(16,24,40,0.04)] dark:border-[#1E2942] dark:bg-[#13192B]">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-5 text-xs sm:text-sm">
              {[
                { id: 'billedRevenue', label: 'Total Revenue' },
                { id: 'labourRevenue', label: 'Labour' },
                { id: 'partsRevenue', label: 'Parts' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setChartMetric(tab.id)}
                  className={`pb-1.5 font-semibold transition border-b-2 ${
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
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-[#273352] dark:text-slate-300"
            >
              <RefreshCw className="h-3 w-3" /> All Months
            </button>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyRev.monthly || []}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6D28D9" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#6D28D9" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" strokeOpacity={0.5} vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(val) => formatINR(val)} />
                <Area
                  type="monotone"
                  dataKey={chartMetric}
                  stroke="#6D28D9"
                  strokeWidth={2.5}
                  fill="url(#revGrad)"
                  dot={{ r: 3.5, fill: '#FFFFFF', stroke: '#6D28D9', strokeWidth: 2.5 }}
                  activeDot={{ r: 6 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 4 Ring Metric Cards (No text truncation!) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <RingMetricCard
            label="Parts"
            percent={(totalPartsRev / denomRev) * 100}
            amount={formatINR(totalPartsRev)}
            color="#EA580C"
          />
          <RingMetricCard
            label="Labour"
            percent={(totalLabourRev / denomRev) * 100}
            amount={formatINR(totalLabourRev)}
            color="#6D28D9"
          />
          <RingMetricCard
            label="Active Bays"
            percent={totalJobCount > 0 ? (kpis.activeJobCards / totalJobCount) * 100 : 0}
            amount={`${formatNumber(kpis.activeJobCards)} / ${totalJobCount}`}
            color="#2563EB"
          />
          <RingMetricCard
            label="Registered"
            percent={100}
            amount={`${formatNumber(kpis.totalVehicles)} Vehicles`}
            color="#10B981"
          />
        </div>

        {/* Recent Job Cards (Image 1 Exact Layout: Left Status Checklist + Right Dark Navy Cards) */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(16,24,40,0.04)] dark:border-[#1E2942] dark:bg-[#13192B]">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left Status Column */}
            <div className="lg:col-span-3 flex flex-col justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500">Recent Job Cards</p>
                <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
                  {totalJobCount}
                </p>
              </div>
              <div className="mt-4 space-y-2">
                <button
                  type="button"
                  onClick={() => setJobFilter('All')}
                  className={`flex w-full items-center gap-2 rounded-lg px-2 py-1 text-left text-xs font-semibold transition ${
                    jobFilter === 'All'
                      ? 'bg-slate-900 text-white dark:bg-indigo-600'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-indigo-500 text-white">
                    <Check className="h-2.5 w-2.5" />
                  </span>
                  All Stages
                </button>
                {JOB_LEGEND.map((item) => {
                  const active = jobFilter === item.status;
                  return (
                    <button
                      key={item.status}
                      type="button"
                      onClick={() => setJobFilter(active ? 'All' : item.status)}
                      className={`flex w-full items-center gap-2 rounded-lg px-2 py-1 text-left text-xs transition ${
                        active
                          ? 'bg-slate-100 font-bold dark:bg-slate-800'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-white ${item.dot}`}>
                        <Check className="h-2.5 w-2.5" />
                      </span>
                      <span className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${item.pill}`}>
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right Status Counts + Dark Navy Job Cards */}
            <div className="lg:col-span-9 space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-b border-slate-100 pb-3 dark:border-[#1E2942]">
                {[
                  { label: 'Booked', count: statusCountsMap['Booked'] || 0, color: 'text-sky-600' },
                  { label: 'In Progress', count: statusCountsMap['In Progress'] || 0, color: 'text-amber-600' },
                  { label: 'Waiting', count: statusCountsMap['Waiting for Parts'] || 0, color: 'text-rose-500' },
                  { label: 'Completed', count: (statusCountsMap['Completed'] || 0) + (statusCountsMap['Delivered'] || 0), color: 'text-emerald-600' },
                ].map((stat) => (
                  <div key={stat.label} className="flex items-baseline justify-between pr-3 sm:border-r last:border-r-0 border-slate-100 dark:border-[#1E2942]">
                    <span className="text-xs text-slate-500">{stat.label}</span>
                    <span className={`text-sm font-extrabold ${stat.color}`}>{stat.count}</span>
                  </div>
                ))}
              </div>

              {filteredJobCards.length === 0 ? (
                <div className="rounded-xl bg-slate-50 py-10 text-center text-xs text-slate-500 dark:bg-slate-900">
                  No job cards matching &ldquo;{jobFilter}&rdquo;.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                  {filteredJobCards.map((sr) => {
                    const totalTasks = sr.tasks?.length || 0;
                    const doneTasks = (sr.tasks || []).filter((t) => t.taskStatus === 'Done').length;
                    const pct = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 30;
                    return (
                      <Link
                        key={sr._id}
                        to={`/staff/job-cards/${sr._id}`}
                        className="group flex flex-col justify-between rounded-2xl bg-[#141A33] p-3.5 text-white shadow-sm transition hover:-translate-y-0.5 hover:ring-2 hover:ring-indigo-400"
                      >
                        <div>
                          <span className="inline-block rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold text-indigo-200">
                            {sr.serviceStatus}
                          </span>
                          <p className="mt-2.5 text-[11px] text-slate-300 truncate">
                            {sr.vehicleId?.make} {sr.vehicleId?.model} &bull;{' '}
                            <span className="font-mono">{sr.vehicleId?.registrationNumber}</span>
                          </p>
                          <p className="mt-1 text-xs font-bold text-white line-clamp-2 group-hover:text-indigo-300">
                            {sr.serviceCategory}
                          </p>
                        </div>

                        <div className="mt-4 space-y-2.5">
                          <div className="h-1 w-full overflow-hidden rounded-full bg-white/15">
                            <div
                              className="h-full rounded-full bg-sky-400"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <div className="flex items-center justify-between text-[10px] text-slate-300">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-500 text-[9px] font-bold text-white">
                                {sr.mechanicName?.charAt(0) || 'M'}
                              </span>
                              <span className="truncate">{sr.mechanicName?.split(' ')[0]}</span>
                            </div>
                            <span className="font-mono text-slate-400">{sr.jobCardNumber}</span>
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Vehicles In Progress + Center-Labeled Donut (Image 3 Section) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(16,24,40,0.04)] dark:border-[#1E2942] dark:bg-[#13192B]">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Vehicles In Progress
              </h3>
              <Link to="/staff/job-cards" className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
                View all &rarr;
              </Link>
            </div>
            <div className="space-y-2.5">
              {activeInBay.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">All vehicles delivered.</p>
              ) : (
                activeInBay.map((sr, idx) => (
                  <Link
                    key={sr._id}
                    to={`/staff/job-cards/${sr._id}`}
                    className={`flex items-center justify-between gap-3 rounded-xl border p-2.5 transition ${
                      idx === 0
                        ? 'border-indigo-400/70 bg-indigo-50/40 dark:border-indigo-500/70 dark:bg-[#1A213A]'
                        : 'border-slate-200/70 bg-slate-50/60 hover:border-indigo-300 dark:border-[#1E2942] dark:bg-[#161D31]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-11 w-16 shrink-0 items-center justify-center rounded-lg bg-white p-1 border border-slate-200/80 dark:bg-[#0F1526] dark:border-[#273352]">
                        <VehicleIllustration vehicle={sr.vehicleId} className="h-9 w-14" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                          {sr.vehicleId?.make} {sr.vehicleId?.model}
                        </p>
                        <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {sr.vehicleId?.registrationNumber} &bull; {sr.jobCardNumber}
                        </p>
                      </div>
                    </div>
                    <Badge status={sr.serviceStatus} />
                    <div className="hidden sm:flex items-center gap-2 shrink-0">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-[10px] font-bold text-white">
                        {sr.mechanicName?.charAt(0) || 'M'}
                      </span>
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                        {sr.mechanicName}
                      </span>
                    </div>
                  </Link>
                ))
              )}
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(16,24,40,0.04)] dark:border-[#1E2942] dark:bg-[#13192B]">
            <h3 className="mb-1 text-sm font-bold text-slate-900 dark:text-white">Jobs by Status</h3>
            <div className="relative h-52">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={jobStatus}
                    dataKey="count"
                    nameKey="status"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={78}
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
                <span className="text-[11px] text-slate-400">Jobs Type</span>
              </div>
            </div>
            <div className="mt-1 flex flex-wrap justify-center gap-x-3 gap-y-1 text-[11px]">
              {jobStatus.slice(0, 5).map((item, idx) => (
                <span key={item.status} className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length] }}
                  />
                  {item.status}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Inventory & Watchlist Table (Image 1 Style) */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(16,24,40,0.04)] dark:border-[#1E2942] dark:bg-[#13192B]">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Spare Parts Inventory
              </h3>
              <span className="text-xs font-bold text-slate-400">{spareParts.length}</span>
              {kpis.lowStockCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-600 dark:bg-rose-950/50 dark:text-rose-300">
                  <AlertTriangle className="h-3 w-3" /> {kpis.lowStockCount} Low Stock
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  value={partsSearch}
                  onChange={(e) => setPartsSearch(e.target.value)}
                  placeholder="Search part..."
                  className="w-40 sm:w-52 rounded-full border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs dark:border-[#273352] dark:bg-[#0B0F19] dark:text-white"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  setPartsSearch('');
                  setLowStockOnly(false);
                }}
                className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-[#273352] dark:text-slate-300"
              >
                <RotateCcw className="h-3 w-3" /> Reset
              </button>
              <button
                type="button"
                onClick={() => setLowStockOnly((v) => !v)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  lowStockOnly
                    ? 'bg-rose-600 text-white'
                    : 'border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-[#273352] dark:text-slate-300'
                }`}
              >
                Low Stock
              </button>
              <Link
                to="/staff/inventory"
                className="rounded-full border border-[#6D28D9] px-3.5 py-1.5 text-xs font-semibold text-[#6D28D9] hover:bg-violet-50 dark:text-indigo-300 dark:border-indigo-400"
              >
                View All
              </Link>
            </div>
          </div>

          <div className="space-y-2">
            <div className="grid grid-cols-12 px-4 py-1 text-[11px] font-semibold uppercase text-slate-400">
              <div className="col-span-3">Part Code</div>
              <div className="col-span-4">Part Name</div>
              <div className="col-span-2 hidden sm:block">Supplier</div>
              <div className="col-span-2 text-right">Selling Price</div>
              <div className="col-span-3 sm:col-span-1 text-right">Stock</div>
            </div>
            {filteredParts.map((sp) => {
              const isLow = sp.availableQuantity <= sp.minimumStockLevel;
              return (
                <div
                  key={sp._id}
                  className="grid grid-cols-12 items-center rounded-xl bg-slate-50/80 px-4 py-3 text-xs dark:bg-[#161D31]"
                >
                  <div className="col-span-3 font-mono font-bold text-indigo-600 dark:text-indigo-400 truncate">
                    {sp.partCode}
                  </div>
                  <div className="col-span-4 font-semibold text-slate-900 dark:text-white truncate pr-2">
                    {sp.partName}
                  </div>
                  <div className="col-span-2 hidden sm:block text-slate-500 truncate">
                    {sp.supplierName || 'OEM'}
                  </div>
                  <div className="col-span-2 text-right font-bold text-slate-800 dark:text-slate-200">
                    {formatINR(sp.sellingPrice)}
                  </div>
                  <div className="col-span-3 sm:col-span-1 text-right">
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        isLow
                          ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                          : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                      }`}
                    >
                      {sp.availableQuantity}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* RIGHT 4 COLUMNS RAIL (Image 1 Exact Match) */}
      <div className="xl:col-span-4 space-y-5">
        {/* Upcoming Appointments Timeline */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(16,24,40,0.04)] dark:border-[#1E2942] dark:bg-[#13192B]">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Upcoming Appointments
              </h3>
              <p className="text-lg font-extrabold text-slate-900 dark:text-white">
                {appointments.length}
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

          <div className="mb-5 grid grid-cols-5 gap-1.5">
            {weekDays.map((day) => {
              const key = day.format('YYYY-MM-DD');
              const active = key === selectedDay;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelectedDay(key)}
                  className={`flex flex-col items-center rounded-xl py-2 transition ${
                    active
                      ? 'bg-[#EA580C] text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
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
              <p className="text-[11px] text-slate-400">
                Upcoming workshop queue:
              </p>
            )}
            {dayAppointments.items.map((apt) => (
              <div
                key={apt._id}
                onClick={() => navigate('/staff/appointments')}
                className="flex cursor-pointer items-center gap-3 rounded-xl bg-slate-50/90 p-3 transition hover:bg-indigo-50/50 dark:bg-[#161D31] dark:hover:bg-[#1D2540]"
              >
                <div className="w-16 shrink-0 text-[11px] font-semibold text-slate-400">
                  <p className="text-slate-700 dark:text-slate-200">{apt.preferredTime}</p>
                  <p>{formatDate(apt.preferredDate, 'DD MMM')}</p>
                </div>
                <div className="h-9 w-0.5 shrink-0 rounded-full bg-slate-200 dark:bg-slate-700" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                    {apt.customerId?.name}
                  </p>
                  <p className="truncate text-[11px] text-slate-500">
                    {apt.vehicleId?.make} {apt.vehicleId?.model} &bull;{' '}
                    <span className="font-mono font-semibold">{apt.vehicleId?.registrationNumber}</span>
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Accounts Receivable Card */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(16,24,40,0.04)] dark:border-[#1E2942] dark:bg-[#13192B]">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Accounts Receivable
            </h3>
            <Link
              to="/staff/invoices"
              className="flex h-6 w-6 items-center justify-center rounded-full border border-indigo-200 text-indigo-600 hover:bg-indigo-50 dark:border-indigo-800 dark:text-indigo-400"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="mb-4 flex items-center justify-between">
            <span className="text-xl font-extrabold text-slate-900 dark:text-white">
              {formatINR(kpis.pendingPayments)}
            </span>
            <div className="flex items-center gap-1 rounded-full bg-slate-100 p-0.5 text-[11px] dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setReceivableSort('latest')}
                className={`rounded-full px-2.5 py-0.5 font-semibold ${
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
                className={`rounded-full px-2.5 py-0.5 font-semibold ${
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
              <p className="py-4 text-center text-xs text-slate-500">All invoices settled!</p>
            ) : (
              sortedReceivables.map((sr) => (
                <Link
                  key={sr._id}
                  to={`/staff/job-cards/${sr._id}`}
                  className="flex items-center justify-between rounded-xl bg-slate-50 p-3 transition hover:bg-indigo-50/40 dark:bg-[#161D31]"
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
                      #{sr.invoice?.invoiceNumber}
                    </p>
                    <p className="text-sm font-extrabold text-rose-500">
                      {formatINR(sr.invoice?.balanceAmount)}
                    </p>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>

        {/* Active Mechanics Card */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(16,24,40,0.04)] dark:border-[#1E2942] dark:bg-[#13192B]">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Active Mechanics</h3>
            <span className="text-sm font-extrabold text-slate-900 dark:text-white">
              {mechanics.length}
            </span>
          </div>
          <div className="space-y-2.5">
            {mechanics.map((m, idx) => {
              const initials = m.mechanicName
                .split(' ')
                .map((n) => n[0])
                .join('')
                .slice(0, 2)
                .toUpperCase();
              const avatarColors = [
                'bg-indigo-600',
                'bg-emerald-600',
                'bg-amber-600',
                'bg-sky-600',
              ];
              return (
                <div
                  key={m.mechanicName}
                  className="flex items-center justify-between gap-3 rounded-xl bg-slate-50/80 p-2.5 dark:bg-[#161D31]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${
                        avatarColors[idx % avatarColors.length]
                      }`}
                    >
                      {initials}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                        {m.mechanicName}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {m.completedJobs} completed &bull; {m.totalTasks} tasks
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[10px] text-slate-400">Billed</p>
                    <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                      {formatINR(m.totalRevenue)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
