import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import dayjs from 'dayjs';
import toast from 'react-hot-toast';
import { CalendarClock, CalendarPlus, RefreshCw, XCircle } from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { formatDate, formatNumber, TIME_SLOTS } from '../../utils/format';
import PageHeader from '../../components/ui/PageHeader';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import Pagination from '../../components/ui/Pagination';
import EmptyState from '../../components/ui/EmptyState';
import { TableSkeleton } from '../../components/ui/Skeleton';

export default function CustomerAppointmentsPage() {
  const [appointments, setAppointments] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [newDate, setNewDate] = useState('');
  const [newTime, setNewTime] = useState('');
  const [saving, setSaving] = useState(false);

  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/appointments', { params: { page, limit: 10 } });
      setAppointments(data.data);
      setPagination(data.pagination);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    load();
  }, [load]);

  const handleReschedule = async (e) => {
    e.preventDefault();
    if (!rescheduleTarget) return;
    setSaving(true);
    try {
      await api.put(`/appointments/${rescheduleTarget._id}`, {
        preferredDate: newDate,
        preferredTime: newTime,
      });
      toast.success('Appointment rescheduled');
      setRescheduleTarget(null);
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await api.patch(`/appointments/${cancelTarget._id}/status`, { status: 'Cancelled' });
      toast.success('Appointment cancelled');
      setCancelTarget(null);
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Appointments"
        description="Track booking approvals, reschedule slots, or cancel upcoming requests."
        actions={
          <Link to="/customer/book-service">
            <Button size="sm">
              <CalendarPlus className="h-4 w-4" /> Book Service
            </Button>
          </Link>
        }
      />

      <Card padding="p-0">
        {loading ? (
          <TableSkeleton rows={5} cols={5} />
        ) : appointments.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={CalendarClock}
              title="No appointments yet"
              description="Book your vehicle's next service slot online."
              action={
                <Link to="/customer/book-service">
                  <Button>Book Service</Button>
                </Link>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800/60">
                <tr>
                  <th className="px-4 py-3">Booking #</th>
                  <th className="px-4 py-3">Vehicle</th>
                  <th className="px-4 py-3">Date &amp; Slot</th>
                  <th className="px-4 py-3">Category &amp; Notes</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {appointments.map((apt) => {
                  const canModify = ['Pending', 'Approved'].includes(apt.status);
                  return (
                    <tr key={apt._id}>
                      <td className="px-4 py-3 font-mono font-bold text-indigo-600 dark:text-indigo-400">
                        {apt.appointmentNumber}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-mono font-semibold text-slate-900 dark:text-white">
                          {apt.vehicleId?.registrationNumber}
                        </p>
                        <p className="text-xs text-slate-500">
                          {apt.vehicleId?.make} {apt.vehicleId?.model} &bull;{' '}
                          {formatNumber(apt.currentOdometer)} km
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {formatDate(apt.preferredDate)}
                        </p>
                        <p className="text-slate-500">{apt.preferredTime}</p>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <p className="font-medium text-slate-800 dark:text-slate-200">
                          {apt.serviceCategory}
                        </p>
                        <p className="text-slate-500 line-clamp-1">{apt.complaintDescription}</p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge status={apt.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        {canModify && (
                          <div className="inline-flex gap-1.5">
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => {
                                setRescheduleTarget(apt);
                                setNewDate(dayjs(apt.preferredDate).format('YYYY-MM-DD'));
                                setNewTime(apt.preferredTime);
                              }}
                            >
                              <RefreshCw className="h-3.5 w-3.5" /> Reschedule
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              onClick={() => setCancelTarget(apt)}
                            >
                              <XCircle className="h-3.5 w-3.5" /> Cancel
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pagination pagination={pagination} onPageChange={setPage} />
      </Card>

      <Modal
        isOpen={Boolean(rescheduleTarget)}
        onClose={() => setRescheduleTarget(null)}
        title={`Reschedule ${rescheduleTarget?.appointmentNumber}`}
        size="sm"
      >
        <form onSubmit={handleReschedule} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              New Date
            </label>
            <input
              type="date"
              required
              min={dayjs().format('YYYY-MM-DD')}
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              New Time Slot
            </label>
            <select
              value={newTime}
              onChange={(e) => setNewTime(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {TIME_SLOTS.map((slot) => (
                <option key={slot} value={slot}>
                  {slot}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRescheduleTarget(null)}>
              Close
            </Button>
            <Button type="submit" loading={saving}>
              Save New Slot
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleCancel}
        loading={cancelling}
        title="Cancel Appointment"
        message={`Are you sure you want to cancel appointment ${cancelTarget?.appointmentNumber}?`}
        confirmLabel="Cancel Booking"
      />
    </div>
  );
}
