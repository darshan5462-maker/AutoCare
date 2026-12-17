import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import dayjs from 'dayjs';
import toast from 'react-hot-toast';
import { Plus, Search, ClipboardList, ArrowUpRight } from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import {
  formatDate,
  formatINR,
  formatNumber,
  JOB_CARD_STATUSES,
  SERVICE_CATEGORIES,
} from '../../utils/format';
import PageHeader from '../../components/ui/PageHeader';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import Pagination from '../../components/ui/Pagination';
import EmptyState from '../../components/ui/EmptyState';
import { TableSkeleton } from '../../components/ui/Skeleton';

export default function JobCardsPage() {
  const navigate = useNavigate();
  const [records, setRecords] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const { register, handleSubmit, reset, setValue, formState: { isSubmitting } } = useForm();

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/service-records', {
        params: { search, status, page, limit: 10 },
      });
      setRecords(data.data);
      setPagination(data.pagination);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, status, page]);

  useEffect(() => {
    const t = setTimeout(fetchRecords, 200);
    return () => clearTimeout(t);
  }, [fetchRecords]);

  useEffect(() => {
    api
      .get('/vehicles', { params: { limit: 100 } })
      .then((res) => setVehicles(res.data.data || []))
      .catch(() => {});
  }, []);

  const openCreate = () => {
    const v = vehicles[0];
    reset({
      vehicleId: v?._id || '',
      customerId: v?.customerId?._id || v?.customerId || '',
      serviceCategory: SERVICE_CATEGORIES[0],
      mechanicName: 'Ramesh Pawar',
      odometerAtService: v?.currentOdometer || 0,
      complaintDescription: '',
      inspectionNotes: '',
      estimatedDeliveryDate: dayjs().add(1, 'day').format('YYYY-MM-DD'),
    });
    setCreateOpen(true);
  };

  const handleVehicleChange = (e) => {
    const v = vehicles.find((item) => item._id === e.target.value);
    if (v) {
      setValue('customerId', v.customerId?._id || v.customerId);
      setValue('odometerAtService', v.currentOdometer);
    }
  };

  const onSubmit = async (values) => {
    try {
      const { data } = await api.post('/service-records', values);
      toast.success(`Job Card ${data.data.jobCardNumber} created`);
      setCreateOpen(false);
      navigate(`/staff/job-cards/${data.data._id}`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Service Job Cards"
        description="Manage workshop bays, repair tasks, spare parts consumption, and billing."
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" /> New Job Card
          </Button>
        }
      />

      <Card padding="p-0">
        <div className="flex flex-col sm:flex-row gap-3 border-b border-slate-200 p-4 dark:border-slate-800">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search job card #, mechanic, reg no, customer..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <option value="">All Job Statuses</option>
            {JOB_CARD_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <TableSkeleton rows={6} cols={6} />
        ) : records.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={ClipboardList}
              title="No job cards found"
              description="Open a new job card directly or convert an approved appointment."
              action={<Button onClick={openCreate}>Create Job Card</Button>}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-semibold">Job Card</th>
                  <th className="px-4 py-3 font-semibold">Vehicle &amp; Owner</th>
                  <th className="px-4 py-3 font-semibold">Mechanic</th>
                  <th className="px-4 py-3 font-semibold">Tasks / Parts</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Billing</th>
                  <th className="px-4 py-3 font-semibold text-right">Workspace</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {records.map((sr) => (
                  <tr key={sr._id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <Link
                        to={`/staff/job-cards/${sr._id}`}
                        className="font-mono font-bold text-indigo-600 hover:underline dark:text-indigo-400"
                      >
                        {sr.jobCardNumber}
                      </Link>
                      <p className="text-xs text-slate-500">{formatDate(sr.checkInDate)}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900 dark:text-white">
                        <span className="font-mono">{sr.vehicleId?.registrationNumber}</span> &bull;{' '}
                        {sr.vehicleId?.make} {sr.vehicleId?.model}
                      </p>
                      <p className="text-xs text-slate-500">
                        {sr.customerId?.name} &bull; {formatNumber(sr.odometerAtService)} km
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="font-medium text-slate-900 dark:text-white">{sr.mechanicName}</p>
                      <p className="text-slate-500">{sr.serviceCategory}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                      {sr.tasks?.length || 0} tasks &bull; {sr.partsUsed?.length || 0} parts
                    </td>
                    <td className="px-4 py-3">
                      <Badge status={sr.serviceStatus} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      {sr.invoice?.isGenerated ? (
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-white">
                            {formatINR(sr.invoice.grandTotal)}
                          </p>
                          <Badge status={sr.invoice.paymentStatus} />
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Not billed</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link to={`/staff/job-cards/${sr._id}`}>
                        <Button size="sm" variant="secondary">
                          Manage <ArrowUpRight className="h-3.5 w-3.5" />
                        </Button>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination pagination={pagination} onPageChange={setPage} />
      </Card>

      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Open New Job Card">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Select Vehicle *
            </label>
            <select
              {...register('vehicleId', { required: true, onChange: handleVehicleChange })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {vehicles.map((v) => (
                <option key={v._id} value={v._id}>
                  {v.registrationNumber} — {v.make} {v.model} ({v.customerId?.name})
                </option>
              ))}
            </select>
            <input type="hidden" {...register('customerId')} />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Service Category
              </label>
              <select
                {...register('serviceCategory')}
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
                Assigned Mechanic *
              </label>
              <input
                {...register('mechanicName', { required: true })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Odometer at Check-In (km) *
              </label>
              <input
                type="number"
                {...register('odometerAtService', { required: true, min: 0 })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Estimated Delivery Date
              </label>
              <input
                type="date"
                {...register('estimatedDeliveryDate')}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Customer Complaint / Work Scope *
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
              Create Job Card
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
