import { useEffect, useState, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { Plus, Search, Gauge, Pencil, Trash2, History, Car, AlertTriangle } from 'lucide-react';
import api, { API_ORIGIN, getErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { formatDate, formatNumber, formatINR } from '../../utils/format';
import PageHeader from '../../components/ui/PageHeader';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import Pagination from '../../components/ui/Pagination';
import EmptyState from '../../components/ui/EmptyState';
import { TableSkeleton } from '../../components/ui/Skeleton';

export default function VehiclesPage() {
  const { user } = useAuth();
  const isStaff = user?.role === 'staff';

  const [vehicles, setVehicles] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [fuelType, setFuelType] = useState('');
  const [makeFilter, setMakeFilter] = useState('');
  const [yearFilter, setYearFilter] = useState('');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [imageFile, setImageFile] = useState(null);

  const [odoTarget, setOdoTarget] = useState(null);
  const [newOdometer, setNewOdometer] = useState('');
  const [savingOdo, setSavingOdo] = useState(false);

  const [historyModal, setHistoryModal] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { isSubmitting },
  } = useForm();

  const fetchVehicles = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/vehicles', {
        params: {
          search,
          fuelType,
          make: makeFilter,
          year: yearFilter,
          page,
          limit: 10,
        },
      });
      setVehicles(data.data);
      setPagination(data.pagination);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, fuelType, makeFilter, yearFilter, page]);

  useEffect(() => {
    const t = setTimeout(fetchVehicles, 200);
    return () => clearTimeout(t);
  }, [fetchVehicles]);

  useEffect(() => {
    if (isStaff) {
      api
        .get('/customers', { params: { limit: 100 } })
        .then((res) => setCustomers(res.data.data || []))
        .catch(() => {});
    }
  }, [isStaff]);

  const openCreate = () => {
    setEditing(null);
    setImageFile(null);
    reset({
      customerId: customers[0]?._id || '',
      registrationNumber: '',
      make: '',
      model: '',
      manufacturingYear: new Date().getFullYear(),
      vehicleType: 'Hatchback',
      fuelType: 'Petrol',
      colour: '',
      vinNumber: '',
      engineNumber: '',
      currentOdometer: 0,
      nextServiceDueDate: '',
      nextServiceDueOdometer: 10000,
      insuranceExpiryDate: '',
    });
    setFormOpen(true);
  };

  const openEdit = (v) => {
    setEditing(v);
    setImageFile(null);
    reset({
      customerId: v.customerId?._id || v.customerId,
      registrationNumber: v.registrationNumber,
      make: v.make,
      model: v.model,
      manufacturingYear: v.manufacturingYear,
      vehicleType: v.vehicleType,
      fuelType: v.fuelType,
      colour: v.colour || '',
      vinNumber: v.vinNumber || '',
      engineNumber: v.engineNumber || '',
      currentOdometer: v.currentOdometer,
      nextServiceDueDate: v.nextServiceDueDate ? v.nextServiceDueDate.slice(0, 10) : '',
      nextServiceDueOdometer: v.nextServiceDueOdometer || '',
      insuranceExpiryDate: v.insuranceExpiryDate ? v.insuranceExpiryDate.slice(0, 10) : '',
    });
    setFormOpen(true);
  };

  const onSubmit = async (values) => {
    try {
      const formData = new FormData();
      Object.entries(values).forEach(([k, val]) => {
        if (val !== undefined && val !== null && val !== '') {
          formData.append(k, val);
        }
      });
      if (imageFile) {
        formData.append('image', imageFile);
      }

      if (editing) {
        await api.put(`/vehicles/${editing._id}`, formData);
        toast.success('Vehicle updated successfully');
      } else {
        await api.post('/vehicles', formData);
        toast.success('Vehicle registered successfully');
      }
      setFormOpen(false);
      fetchVehicles();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleOdometerSubmit = async (e) => {
    e.preventDefault();
    if (!odoTarget) return;
    setSavingOdo(true);
    try {
      const { data } = await api.patch(`/vehicles/${odoTarget._id}/odometer`, {
        currentOdometer: Number(newOdometer),
      });
      toast.success(
        data.triggeredReminders?.length
          ? `Odometer updated! ${data.triggeredReminders.length} maintenance alert(s) triggered.`
          : 'Odometer reading updated'
      );
      setOdoTarget(null);
      fetchVehicles();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingOdo(false);
    }
  };

  const openHistory = async (vehicle) => {
    try {
      const { data } = await api.get(`/vehicles/${vehicle._id}`);
      setHistoryModal(data.data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/vehicles/${deleteTarget._id}`);
      toast.success('Vehicle removed');
      setDeleteTarget(null);
      fetchVehicles();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const isMaintenanceDue = (v) => {
    const now = Date.now();
    const fifteenDays = now + 15 * 86400000;
    const dateDue = v.nextServiceDueDate && new Date(v.nextServiceDueDate).getTime() <= fifteenDays;
    const odoDue =
      v.nextServiceDueOdometer && v.nextServiceDueOdometer - v.currentOdometer <= 500;
    return dateDue || odoDue;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={isStaff ? 'Vehicle Registry' : 'My Vehicles'}
        description="Manage registered vehicles, odometer readings, and preventive maintenance schedules."
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" /> Add Vehicle
          </Button>
        }
      />

      <Card padding="p-0">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 border-b border-slate-200 p-4 dark:border-slate-800">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search reg no, make, model..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <input
            type="text"
            value={makeFilter}
            onChange={(e) => {
              setMakeFilter(e.target.value);
              setPage(1);
            }}
            placeholder="Filter by make (e.g. Honda)..."
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          <select
            value={fuelType}
            onChange={(e) => {
              setFuelType(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <option value="">All Fuel Types</option>
            {['Petrol', 'Diesel', 'CNG', 'Electric', 'Hybrid'].map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
          <input
            type="number"
            value={yearFilter}
            onChange={(e) => {
              setYearFilter(e.target.value);
              setPage(1);
            }}
            placeholder="Filter by year (e.g. 2023)..."
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>

        {loading ? (
          <TableSkeleton rows={6} cols={6} />
        ) : vehicles.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Car}
              title="No vehicles found"
              description="Register a vehicle to schedule services and track maintenance alerts."
              action={<Button onClick={openCreate}>Register Vehicle</Button>}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-semibold">Vehicle &amp; Reg No</th>
                  {isStaff && <th className="px-4 py-3 font-semibold">Owner</th>}
                  <th className="px-4 py-3 font-semibold">Specs</th>
                  <th className="px-4 py-3 font-semibold">Odometer</th>
                  <th className="px-4 py-3 font-semibold">Next Service Due</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {vehicles.map((v) => {
                  const due = isMaintenanceDue(v);
                  return (
                    <tr key={v._id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {v.vehicleImage ? (
                            <img
                              src={
                                v.vehicleImage.startsWith('http')
                                  ? v.vehicleImage
                                  : `${API_ORIGIN}${v.vehicleImage}`
                              }
                              alt={v.registrationNumber}
                              className="h-10 w-12 rounded-lg object-cover border border-slate-200"
                            />
                          ) : (
                            <div className="flex h-10 w-12 items-center justify-center rounded-lg bg-slate-100 text-slate-500 dark:bg-slate-800">
                              <Car className="h-5 w-5" />
                            </div>
                          )}
                          <div>
                            <p className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                              {v.registrationNumber}
                            </p>
                            <p className="font-medium text-slate-900 dark:text-white">
                              {v.make} {v.model} ({v.manufacturingYear})
                            </p>
                          </div>
                        </div>
                      </td>
                      {isStaff && (
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-900 dark:text-white">
                            {v.customerId?.name || '—'}
                          </p>
                          <p className="text-xs text-slate-500">{v.customerId?.phone}</p>
                        </td>
                      )}
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                        <span className="font-medium">{v.vehicleType}</span> &bull; {v.fuelType}
                        <p className="text-slate-400">{v.colour}</p>
                      </td>
                      <td className="px-4 py-3 font-mono font-semibold text-slate-900 dark:text-white">
                        {formatNumber(v.currentOdometer)} km
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="flex items-center gap-1.5">
                          {due && <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />}
                          <div>
                            <p className="font-medium text-slate-900 dark:text-white">
                              {formatDate(v.nextServiceDueDate)}
                            </p>
                            <p className="text-slate-500">
                              or {formatNumber(v.nextServiceDueOdometer)} km
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setOdoTarget(v);
                              setNewOdometer(String(v.currentOdometer));
                            }}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800"
                            title="Update Odometer"
                          >
                            <Gauge className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openHistory(v)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-emerald-600 dark:hover:bg-slate-800"
                            title="Service History & Schedule"
                          >
                            <History className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(v)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600 dark:hover:bg-slate-800"
                            title="Edit Vehicle"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(v)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/30"
                            title="Delete Vehicle"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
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

      {/* Add / Edit Vehicle Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit ${editing.registrationNumber}` : 'Register New Vehicle'}
        size="lg"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {isStaff && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Owner (Customer) *
              </label>
              <select
                {...register('customerId', { required: true })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {customers.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name} ({c.phone})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Registration Number *
              </label>
              <input
                {...register('registrationNumber', { required: true })}
                placeholder="MH12AB1234"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm uppercase dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Make *
              </label>
              <input
                {...register('make', { required: true })}
                placeholder="Maruti Suzuki"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Model *
              </label>
              <input
                {...register('model', { required: true })}
                placeholder="Swift ZXi+"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-4 gap-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Year *
              </label>
              <input
                type="number"
                {...register('manufacturingYear', { required: true })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Vehicle Type
              </label>
              <select
                {...register('vehicleType')}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {['Hatchback', 'Sedan', 'SUV', 'Motorcycle', 'Commercial', 'Other'].map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Fuel Type
              </label>
              <select
                {...register('fuelType')}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {['Petrol', 'Diesel', 'CNG', 'Electric', 'Hybrid'].map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Colour
              </label>
              <input
                {...register('colour')}
                placeholder="White"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                VIN / Chassis No
              </label>
              <input
                {...register('vinNumber')}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm uppercase dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Engine Number
              </label>
              <input
                {...register('engineNumber')}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm uppercase dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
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

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Next Service Due Date
              </label>
              <input
                type="date"
                {...register('nextServiceDueDate')}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Next Service Odometer (km)
              </label>
              <input
                type="number"
                {...register('nextServiceDueOdometer')}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Insurance Expiry Date
              </label>
              <input
                type="date"
                {...register('insuranceExpiryDate')}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Vehicle Image (Optional JPEG/PNG/WebP, max 5MB)
            </label>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setImageFile(e.target.files?.[0] || null)}
              className="w-full text-xs text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:font-medium file:text-indigo-700 hover:file:bg-indigo-100"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={isSubmitting}>
              {editing ? 'Update Vehicle' : 'Register Vehicle'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Odometer Update Modal */}
      <Modal
        isOpen={Boolean(odoTarget)}
        onClose={() => setOdoTarget(null)}
        title={`Update Odometer — ${odoTarget?.registrationNumber}`}
        subtitle={`Current recorded reading: ${formatNumber(odoTarget?.currentOdometer)} km`}
        size="sm"
      >
        <form onSubmit={handleOdometerSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              New Odometer Reading (km)
            </label>
            <input
              type="number"
              required
              min={odoTarget?.currentOdometer || 0}
              value={newOdometer}
              onChange={(e) => setNewOdometer(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <p className="mt-1 text-xs text-slate-500">
              Odometer readings cannot decrease and immediately trigger threshold checks.
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOdoTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingOdo}>
              Save Reading
            </Button>
          </div>
        </form>
      </Modal>

      {/* History & Maintenance Schedule Modal */}
      <Modal
        isOpen={Boolean(historyModal)}
        onClose={() => setHistoryModal(null)}
        title={
          historyModal
            ? `${historyModal.vehicle.make} ${historyModal.vehicle.model} (${historyModal.vehicle.registrationNumber})`
            : ''
        }
        subtitle="Maintenance schedule & complete service history"
        size="lg"
      >
        {historyModal && (
          <div className="space-y-5">
            <div className="grid sm:grid-cols-3 gap-3 rounded-xl bg-slate-50 p-4 text-xs dark:bg-slate-800/60">
              <div>
                <p className="text-slate-500">Last Service</p>
                <p className="font-semibold text-slate-900 dark:text-white">
                  {formatDate(historyModal.vehicle.lastServiceDate)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Next Due</p>
                <p className="font-semibold text-slate-900 dark:text-white">
                  {formatDate(historyModal.vehicle.nextServiceDueDate)} /{' '}
                  {formatNumber(historyModal.vehicle.nextServiceDueOdometer)} km
                </p>
              </div>
              <div>
                <p className="text-slate-500">Insurance Expiry</p>
                <p className="font-semibold text-slate-900 dark:text-white">
                  {formatDate(historyModal.vehicle.insuranceExpiryDate)}
                </p>
              </div>
            </div>

            {historyModal.reminders?.length > 0 && (
              <div>
                <h4 className="mb-2 text-xs font-semibold uppercase text-slate-500">
                  Active Maintenance Alerts
                </h4>
                <div className="space-y-2">
                  {historyModal.reminders.map((r) => (
                    <div
                      key={r._id}
                      className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs dark:border-amber-900/50 dark:bg-amber-950/20"
                    >
                      <span>{r.message}</span>
                      <Badge status={r.reminderType} />
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase text-slate-500">
                Service Records ({historyModal.serviceHistory?.length || 0})
              </h4>
              {historyModal.serviceHistory?.length === 0 ? (
                <p className="text-sm text-slate-500">No service records yet.</p>
              ) : (
                <div className="space-y-2">
                  {historyModal.serviceHistory.map((sr) => (
                    <div
                      key={sr._id}
                      className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-xs dark:border-slate-800"
                    >
                      <div>
                        <p className="font-mono font-semibold text-indigo-600">
                          {sr.jobCardNumber} &bull; {sr.serviceCategory}
                        </p>
                        <p className="text-slate-500">
                          {formatDate(sr.checkInDate)} &bull; {formatNumber(sr.odometerAtService)} km &bull;{' '}
                          {sr.complaintDescription}
                        </p>
                      </div>
                      <div className="text-right space-y-1">
                        <Badge status={sr.serviceStatus} />
                        {sr.invoice?.isGenerated && (
                          <p className="font-semibold text-slate-900 dark:text-white">
                            {formatINR(sr.invoice.grandTotal)}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Vehicle"
        message={`Delete ${deleteTarget?.registrationNumber}? Vehicles with appointments or service records cannot be deleted.`}
        confirmLabel="Delete"
      />
    </div>
  );
}
