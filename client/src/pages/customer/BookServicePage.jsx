import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import dayjs from 'dayjs';
import toast from 'react-hot-toast';
import { CalendarPlus, Car } from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { SERVICE_CATEGORIES, TIME_SLOTS } from '../../utils/format';
import PageHeader from '../../components/ui/PageHeader';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';

export default function BookServicePage() {
  const navigate = useNavigate();
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { isSubmitting },
  } = useForm();

  useEffect(() => {
    api
      .get('/vehicles', { params: { limit: 50 } })
      .then((res) => {
        const list = res.data.data || [];
        setVehicles(list);
        if (list.length > 0) {
          reset({
            vehicleId: list[0]._id,
            preferredDate: dayjs().add(1, 'day').format('YYYY-MM-DD'),
            preferredTime: TIME_SLOTS[0],
            serviceCategory: SERVICE_CATEGORIES[0],
            currentOdometer: list[0].currentOdometer,
            complaintDescription: '',
            additionalNotes: '',
          });
        }
      })
      .catch((err) => toast.error(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [reset]);

  const onVehicleChange = (e) => {
    const v = vehicles.find((item) => item._id === e.target.value);
    if (v) setValue('currentOdometer', v.currentOdometer);
  };

  const onSubmit = async (values) => {
    try {
      const { data } = await api.post('/appointments', values);
      toast.success(`Appointment ${data.data.appointmentNumber} booked successfully!`);
      navigate('/customer/appointments');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Book a Service Appointment"
        description="Reserve a workshop bay for your vehicle with instant slot capacity verification."
      />

      {!loading && vehicles.length === 0 ? (
        <Card>
          <EmptyState
            icon={Car}
            title="Register a vehicle first"
            description="You need at least one registered vehicle before booking a service appointment."
            action={
              <Button onClick={() => navigate('/customer/vehicles')}>Go to My Vehicles</Button>
            }
          />
        </Card>
      ) : (
        <Card className="max-w-2xl">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Select Vehicle *
              </label>
              <select
                {...register('vehicleId', { required: true, onChange: onVehicleChange })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {vehicles.map((v) => (
                  <option key={v._id} value={v._id}>
                    {v.registrationNumber} — {v.make} {v.model} ({v.currentOdometer} km)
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
                  min={dayjs().format('YYYY-MM-DD')}
                  {...register('preferredDate', { required: true })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Preferred Time Slot *
                </label>
                <select
                  {...register('preferredTime', { required: true })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  {TIME_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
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
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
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
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Complaint / Service Description *
              </label>
              <textarea
                rows={3}
                {...register('complaintDescription', { required: true })}
                placeholder="Describe any symptoms, noises, or periodic service requirements..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Additional Notes
              </label>
              <textarea
                rows={2}
                {...register('additionalNotes')}
                placeholder="Pick-up preference, specific requests, etc."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div className="pt-2">
              <Button type="submit" loading={isSubmitting}>
                <CalendarPlus className="h-4 w-4" /> Confirm Appointment Request
              </Button>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}
