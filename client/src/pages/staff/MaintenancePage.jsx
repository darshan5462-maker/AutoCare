import { useEffect, useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import { BellRing, CheckCircle2, RefreshCw } from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { formatDate, formatNumber } from '../../utils/format';
import PageHeader from '../../components/ui/PageHeader';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';
import { TableSkeleton } from '../../components/ui/Skeleton';

export default function MaintenancePage() {
  const { user } = useAuth();
  const isStaff = user?.role === 'staff';

  const [tab, setTab] = useState('upcoming');
  const [reminders, setReminders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      let res;
      if (tab === 'upcoming') {
        res = await api.get('/maintenance/upcoming');
      } else if (tab === 'overdue') {
        res = await api.get('/maintenance/overdue');
      } else {
        res = await api.get('/maintenance', { params: { status: 'Completed' } });
      }
      setReminders(res.data.data || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    load();
  }, [load]);

  const handleScan = async () => {
    setScanning(true);
    try {
      const { data } = await api.post('/maintenance/scan');
      toast.success(data.message);
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setScanning(false);
    }
  };

  const markCompleted = async (id) => {
    try {
      await api.patch(`/maintenance/${id}/complete`);
      toast.success('Reminder marked as completed');
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Maintenance Reminders"
        description="Automated date-based (<= 15 days), odometer-based (<= 500 km), and insurance expiry alerts."
        actions={
          isStaff && (
            <Button onClick={handleScan} loading={scanning}>
              <RefreshCw className="h-4 w-4" /> Run MongoDB Reminder Scan
            </Button>
          )
        }
      />

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'upcoming', label: 'Upcoming Alerts' },
          { id: 'overdue', label: 'Overdue Alerts' },
          { id: 'completed', label: 'Completed History' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
              tab === item.id
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <Card padding="p-0">
        {loading ? (
          <TableSkeleton rows={5} cols={5} />
        ) : reminders.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={BellRing}
              title={`No ${tab} maintenance alerts`}
              description="All vehicles in this view are currently within safe maintenance thresholds."
            />
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {reminders.map((rem) => (
              <div
                key={rem._id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-indigo-600 dark:text-indigo-400">
                      {rem.vehicleId?.registrationNumber}
                    </span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {rem.vehicleId?.make} {rem.vehicleId?.model}
                    </span>
                    <Badge status={rem.reminderType} />
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-300">{rem.message}</p>
                  <p className="text-xs text-slate-400">
                    {isStaff && rem.customerId ? `Owner: ${rem.customerId.name} (${rem.customerId.phone}) • ` : ''}
                    Current Odometer: {formatNumber(rem.vehicleId?.currentOdometer)} km
                    {rem.dueDate ? ` • Due Date: ${formatDate(rem.dueDate)}` : ''}
                  </p>
                </div>

                {rem.status === 'Active' ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => markCompleted(rem._id)}
                    className="shrink-0"
                  >
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Mark Completed
                  </Button>
                ) : (
                  <Badge status="Completed" />
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
