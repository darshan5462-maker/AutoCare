import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import dayjs from 'dayjs';
import toast from 'react-hot-toast';
import {
  CalendarClock,
  Search,
  CheckCircle,
  XCircle,
  Wrench,
  Calendar as CalendarIcon,
  List,
  Plus,
} from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { formatDate, formatNumber, SERVICE_CATEGORIES, TIME_SLOTS } from '../../utils/format';
import PageHeader from '../../components/ui/PageHeader';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import Pagination from '../../components/ui/Pagination';
import EmptyState from '../../components/ui/EmptyState';
import { TableSkeleton } from '../../components/ui/Skeleton';

const STATUS_TABS = ['', 'Pending', 'Approved', 'Checked In', 'Converted to Job Card', 'Rejected', 'Cancelled'];

export default function AppointmentsPage() {
  const navigate = useNavigate();
  const [appointments, setAppointments] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);

  const [viewMode, setViewMode] = useState('table');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [convertTarget, setConvertTarget] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [processing, setProcessing] = useState(false);

  const { register, handleSubmit, reset, formState: { isSubmitting } } = useForm();
  const {
    register: regConvert,
    handleSubmit: handleConvertSubmit,
    reset: resetConvert,
    formState: { isSubmitting: converting },
  } = useForm();

  const fetchAppointments = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/appointments', {
        params: {
          search,
          status: statusFilter,
          date: dateFilter,
          page: viewMode === 'calendar' ? 1 : page,
          limit: viewMode === 'calendar' ? 50 : 10,
        },
      });
      setAppointments(data.data);
      setPagination(data.pagination);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, dateFilter, page, viewMode]);

  useEffect(() => {
    const t = setTimeout(fetchAppointments, 200);
    return () => clearTimeout(t);
  }, [fetchAppointments]);

  useEffect(() => {
    Promise.all([
      api.get('/auth/staff-list').then((r) => setStaffList(r.data.data || [])),
      api.get('/vehicles', { params: { limit: 100 } }).then((r) => setVehicles(r.data.data || [])),
    ]).catch(() => {});
  }, []);

  const handleStatusChange = async (apt, status, assignedStaff = undefined, reason = '') => {
    setProcessing(true);
    try {
      await api.patch(`/appointments/${apt._id}/status`, {
        status,
        ...(assignedStaff !== undefined ? { assignedStaff } : {}),
        ...(reason ? { rejectionReason: reason } : {}),
      });
      toast.success(`Appointment ${apt.appointmentNumber} marked as ${status}`);
      setRejectTarget(null);
      setRejectReason('');
      fetchAppointments();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setProcessing(false);
    }
  };

  const handleAssignStaff = async (apt, staffId) => {
    try {
      await api.put(`/appointments/${apt._id}`, { assignedStaff: staffId || null });
      toast.success('Staff advisor assigned');
      fetchAppointments();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const openConvert = (apt) => {
    setConvertTarget(apt);
    resetConvert({
      mechanicName: 'Ramesh Pawar',
      assignedStaff: apt.assignedStaff?._id || staffList[0]?._id || '',
      estimatedDeliveryDate: dayjs().add(1, 'day').format('YYYY-MM-DD'),
      inspectionNotes: apt.additionalNotes || '',
    });
  };

  const onConvertSubmit = async (values) => {
    if (!convertTarget) return;
    try {
      const { data } = await api.post(`/appointments/${convertTarget._id}/convert`, values);
      toast.success(`Job Card ${data.data.jobCardNumber} created!`);
      setConvertTarget(null);
      navigate(`/staff/job-cards/${data.data._id}`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const onCreateSubmit = async (values) => {
    try {
      await api.post('/appointments', values);
      toast.success('Appointment booked');
      setCreateOpen(false);
      fetchAppointments();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  // Group by date for calendar view
  const groupedByDate = appointments.reduce((acc, apt) => {
    const key = dayjs(apt.preferredDate).format('YYYY-MM-DD');
    if (!acc[key]) acc[key] = [];
    acc[key].push(apt);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <PageHeader
        title="Appointment Management"
        description="Approve service slots, assign advisors, enforce bay capacity, and convert bookings into job cards."
        actions={
          <>
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium ${
                  viewMode === 'table'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <List className="h-3.5 w-3.5" /> List
              </button>
              <button
                type="button"
                onClick={() => setViewMode('calendar')}
                className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium ${
                  viewMode === 'calendar'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <CalendarIcon className="h-3.5 w-3.5" /> Schedule View
              </button>
            </div>
            <Button
              onClick={() => {
                const firstV = vehicles[0];
                reset({
                  vehicleId: firstV?._id || '',
                  preferredDate: dayjs().add(1, 'day').format('YYYY-MM-DD'),
                  preferredTime: TIME_SLOTS[0],
                  serviceCategory: SERVICE_CATEGORIES[0],
                  currentOdometer: firstV?.currentOdometer || 0,
                  complaintDescription: '',
                  additionalNotes: '',
                });
                setCreateOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> Book Appointment
            </Button>
          </>
        }
      />

      <Card padding="p-0">
        <div className="flex flex-col lg:flex-row gap-3 border-b border-slate-200 p-4 dark:border-slate-800">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search appointment #, customer, vehicle reg..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            {STATUS_TABS.map((s) => (
              <option key={s || 'all'} value={s}>
                {s || 'All Statuses'}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => {
              setDateFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          {dateFilter && (
            <Button variant="ghost" size="sm" onClick={() => setDateFilter('')}>
              Clear Date
            </Button>
          )}
        </div>

        {loading ? (
          <TableSkeleton rows={6} cols={6} />
        ) : appointments.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={CalendarClock}
              title="No appointments found"
              description="No bookings match your selected filters."
            />
          </div>
        ) : viewMode === 'calendar' ? (
          <div className="p-5 space-y-5">
            {Object.keys(groupedByDate)
              .sort((a, b) => b.localeCompare(a))
              .map((dateKey) => (
                <div key={dateKey} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                  <h4 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
                    {dayjs(dateKey).format('dddd, DD MMM YYYY')} ({groupedByDate[dateKey].length})
                  </h4>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {groupedByDate[dateKey].map((apt) => (
                      <div
                        key={apt._id}
                        className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/40"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-indigo-600">{apt.preferredTime}</span>
                          <Badge status={apt.status} />
                        </div>
                        <p className="mt-1.5 font-semibold text-slate-900 dark:text-white">
                          {apt.vehicleId?.registrationNumber} &bull; {apt.serviceCategory}
                        </p>
                        <p className="text-slate-500">{apt.customerId?.name}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-semibold">Appointment</th>
                  <th className="px-4 py-3 font-semibold">Customer &amp; Vehicle</th>
                  <th className="px-4 py-3 font-semibold">Slot &amp; Category</th>
                  <th className="px-4 py-3 font-semibold">Assigned Staff</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {appointments.map((apt) => (
                  <tr key={apt._id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <p className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                        {apt.appointmentNumber}
                      </p>
                      <p className="text-xs text-slate-500 line-clamp-1">{apt.complaintDescription}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900 dark:text-white">
                        {apt.customerId?.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        <span className="font-mono font-semibold">{apt.vehicleId?.registrationNumber}</span> &bull;{' '}
                        {formatNumber(apt.currentOdometer)} km
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {formatDate(apt.preferredDate)} &bull; {apt.preferredTime}
                      </p>
                      <p className="text-slate-500">{apt.serviceCategory}</p>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={apt.assignedStaff?._id || ''}
                        disabled={apt.status === 'Converted to Job Card'}
                        onChange={(e) => handleAssignStaff(apt, e.target.value)}
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      >
                        <option value="">Unassigned</option>
                        {staffList.map((s) => (
                          <option key={s._id} value={s._id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <Badge status={apt.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        {apt.status === 'Pending' && (
                          <>
                            <Button
                              size="sm"
                              variant="success"
                              onClick={() => handleStatusChange(apt, 'Approved')}
                              disabled={processing}
                            >
                              <CheckCircle className="h-3.5 w-3.5" /> Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              onClick={() => setRejectTarget(apt)}
                              disabled={processing}
                            >
                              <XCircle className="h-3.5 w-3.5" /> Reject
                            </Button>
                          </>
                        )}
                        {apt.status === 'Approved' && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => handleStatusChange(apt, 'Checked In')}
                            disabled={processing}
                          >
                            Check In
                          </Button>
                        )}
                        {['Approved', 'Checked In'].includes(apt.status) && (
                          <Button size="sm" onClick={() => openConvert(apt)}>
                            <Wrench className="h-3.5 w-3.5" /> Convert
                          </Button>
                        )}
                        {apt.status === 'Converted to Job Card' && apt.convertedJobCardId && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => navigate(`/staff/job-cards/${apt.convertedJobCardId}`)}
                          >
                            Open Job Card
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {viewMode === 'table' && <Pagination pagination={pagination} onPageChange={setPage} />}
      </Card>

      {/* Book Appointment Modal */}
      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Schedule Workshop Appointment"
      >
        <form onSubmit={handleSubmit(onCreateSubmit)} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Select Vehicle *
            </label>
            <select
              {...register('vehicleId', { required: true })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {vehicles.map((v) => (
                <option key={v._id} value={v._id}>
                  {v.registrationNumber} — {v.make} {v.model} ({v.customerId?.name})
                </option>
              ))}
            </select>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Preferred Date *
              </label>
              <input
                type="date"
                {...register('preferredDate', { required: true })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Time Slot *
              </label>
              <select
                {...register('preferredTime', { required: true })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {TIME_SLOTS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Service Category *
              </label>
              <select
                {...register('serviceCategory', { required: true })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {SERVICE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Current Odometer (km) *
              </label>
              <input
                type="number"
                {...register('currentOdometer', { required: true, min: 0 })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Complaint / Service Request *
            </label>
            <textarea
              rows={3}
              {...register('complaintDescription', { required: true })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={isSubmitting}>
              Create Booking
            </Button>
          </div>
        </form>
      </Modal>

      {/* Reject Modal */}
      <Modal
        isOpen={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={`Reject ${rejectTarget?.appointmentNumber}`}
        size="sm"
      >
        <div className="space-y-4">
          <textarea
            rows={3}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Reason for rejecting this slot..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRejectTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={processing}
              onClick={() => handleStatusChange(rejectTarget, 'Rejected', undefined, rejectReason)}
            >
              Confirm Rejection
            </Button>
          </div>
        </div>
      </Modal>

      {/* Convert to Job Card Modal */}
      <Modal
        isOpen={Boolean(convertTarget)}
        onClose={() => setConvertTarget(null)}
        title={`Convert ${convertTarget?.appointmentNumber} to Job Card`}
        subtitle="Creates a service record atomically and prevents duplicate conversions."
      >
        <form onSubmit={handleConvertSubmit(onConvertSubmit)} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Assigned Mechanic *
            </label>
            <input
              {...regConvert('mechanicName', { required: true })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Service Advisor
              </label>
              <select
                {...regConvert('assignedStaff')}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {staffList.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Estimated Delivery Date
              </label>
              <input
                type="date"
                {...regConvert('estimatedDeliveryDate')}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Initial Inspection Notes
            </label>
            <textarea
              rows={2}
              {...regConvert('inspectionNotes')}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConvertTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={converting}>
              Create Job Card
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
