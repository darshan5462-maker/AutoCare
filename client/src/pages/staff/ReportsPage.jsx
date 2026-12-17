import { useEffect, useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import { BarChart3, Download, Filter } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import api, { getErrorMessage } from '../../services/api';
import { formatINR, formatNumber } from '../../utils/format';
import PageHeader from '../../components/ui/PageHeader';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import { Skeleton } from '../../components/ui/Skeleton';
import ErrorState from '../../components/ErrorState';

export default function ReportsPage() {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [revData, setRevData] = useState({ monthly: [], byCategory: [] });
  const [volData, setVolData] = useState({ monthly: [], daily: [] });
  const [topParts, setTopParts] = useState([]);
  const [mechanics, setMechanics] = useState([]);
  const [inventoryReport, setInventoryReport] = useState({ valuationByCategory: [], consumptionSummary: [] });
  const [paymentData, setPaymentData] = useState({ statuses: [], byMethod: [] });

  const fetchReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      const [r1, r2, r3, r4, r5, r6] = await Promise.all([
        api.get('/reports/monthly-revenue', { params }),
        api.get('/reports/service-volume', { params }),
        api.get('/reports/top-parts', { params }),
        api.get('/reports/mechanic-performance'),
        api.get('/reports/inventory'),
        api.get('/reports/payment-status'),
      ]);

      setRevData(r1.data.data);
      setVolData(r2.data.data);
      setTopParts(r3.data.data);
      setMechanics(r4.data.data);
      setInventoryReport(r5.data.data);
      setPaymentData(r6.data.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const exportCsv = () => {
    const rows = [
      ['Month', 'Billed Revenue (INR)', 'Collected Revenue (INR)', 'Labour Revenue', 'Parts Revenue', 'Jobs'],
      ...(revData.monthly || []).map((m) => [
        m.month,
        m.billedRevenue,
        m.collectedRevenue,
        m.labourRevenue,
        m.partsRevenue,
        m.jobCount,
      ]),
    ];
    const csvContent = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `autocare-revenue-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Report exported as CSV');
  };

  if (loading) return <Skeleton className="h-[520px]" />;
  if (error) return <ErrorState message={error} onRetry={fetchReports} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Business Reports & Analytics"
        description="Powered directly by MongoDB Aggregation Pipelines ($match, $lookup, $unwind, $group, $dateToString, $facet)."
        actions={
          <Button variant="secondary" onClick={exportCsv}>
            <Download className="h-4 w-4" /> Export Revenue CSV
          </Button>
        }
      />

      {/* Date Filter Bar */}
      <Card>
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">From Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">To Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <Button onClick={fetchReports} size="sm">
            <Filter className="h-4 w-4" /> Apply Date Filter
          </Button>
          {(startDate || endDate) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setStartDate('');
                setEndDate('');
              }}
            >
              Reset
            </Button>
          )}
        </div>
      </Card>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <h3 className="mb-4 text-sm font-semibold text-slate-900 dark:text-white">
            Monthly Revenue Breakdown (Labour vs Parts vs Total)
          </h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={revData.monthly || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(val) => formatINR(val)} />
                <Legend />
                <Bar dataKey="labourRevenue" name="Labour" fill="#4F46E5" radius={[4, 4, 0, 0]} />
                <Bar dataKey="partsRevenue" name="Parts" fill="#2563EB" radius={[4, 4, 0, 0]} />
                <Bar dataKey="collectedRevenue" name="Collected" fill="#10B981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h3 className="mb-4 text-sm font-semibold text-slate-900 dark:text-white">
            Daily Service Volume (Last 14 Active Days)
          </h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={volData.daily || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="count"
                  name="Jobs Checked In"
                  stroke="#4F46E5"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Mechanic Performance Table */}
      <Card>
        <div className="mb-4 flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-indigo-600" />
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Mechanic Performance Aggregation
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800/60">
              <tr>
                <th className="px-4 py-2.5">Mechanic</th>
                <th className="px-4 py-2.5 text-center">Total Jobs</th>
                <th className="px-4 py-2.5 text-center">Completed</th>
                <th className="px-4 py-2.5 text-center">Tasks Handled</th>
                <th className="px-4 py-2.5 text-right">Avg Labour / Job</th>
                <th className="px-4 py-2.5 text-right">Total Billed Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {mechanics.map((m) => (
                <tr key={m.mechanicName}>
                  <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                    {m.mechanicName}
                  </td>
                  <td className="px-4 py-3 text-center">{m.totalJobs}</td>
                  <td className="px-4 py-3 text-center font-medium text-emerald-600">
                    {m.completedJobs}
                  </td>
                  <td className="px-4 py-3 text-center">{m.totalTasks}</td>
                  <td className="px-4 py-3 text-right">{formatINR(m.avgLabourPerJob)}</td>
                  <td className="px-4 py-3 text-right font-bold">{formatINR(m.totalRevenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <h3 className="mb-3 text-base font-semibold text-slate-900 dark:text-white">
            Inventory Valuation by Category
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 uppercase text-slate-500 dark:bg-slate-800/60">
                <tr>
                  <th className="px-3 py-2">Category</th>
                  <th className="px-3 py-2 text-center">SKUs</th>
                  <th className="px-3 py-2 text-center">Units</th>
                  <th className="px-3 py-2 text-right">Purchase Value</th>
                  <th className="px-3 py-2 text-right">Retail Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(inventoryReport.valuationByCategory || []).map((cat) => (
                  <tr key={cat.category}>
                    <td className="px-3 py-2 font-medium text-slate-900 dark:text-white">{cat.category}</td>
                    <td className="px-3 py-2 text-center">{cat.skuCount}</td>
                    <td className="px-3 py-2 text-center">{formatNumber(cat.totalUnits)}</td>
                    <td className="px-3 py-2 text-right">{formatINR(cat.purchaseValue)}</td>
                    <td className="px-3 py-2 text-right font-semibold">{formatINR(cat.retailValue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card>
          <h3 className="mb-3 text-base font-semibold text-slate-900 dark:text-white">
            Payment Collection by Method
          </h3>
          <div className="space-y-3">
            {(paymentData.byMethod || []).map((pm) => (
              <div
                key={pm.method}
                className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-800"
              >
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">{pm.method}</p>
                  <p className="text-xs text-slate-500">{pm.count} transaction(s)</p>
                </div>
                <span className="font-bold text-emerald-600">{formatINR(pm.totalCollected)}</span>
              </div>
            ))}
          </div>

          <h4 className="mt-5 mb-2 text-xs font-semibold uppercase text-slate-500">
            Top Spare Parts Consumed
          </h4>
          <div className="space-y-2">
            {topParts.slice(0, 5).map((tp) => (
              <div key={tp.partCode} className="flex justify-between text-xs">
                <span className="text-slate-700 dark:text-slate-300">
                  <strong className="font-mono">{tp.partCode}</strong> — {tp.partName}
                </span>
                <span className="font-semibold">
                  {tp.totalQuantity} units ({formatINR(tp.totalRevenue)})
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
