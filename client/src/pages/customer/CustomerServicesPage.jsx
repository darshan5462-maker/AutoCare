import { useEffect, useState } from 'react';
import { Wrench } from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { formatDate, formatINR, formatNumber } from '../../utils/format';
import PageHeader from '../../components/ui/PageHeader';
import Card from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import ServiceStepper from '../../components/ServiceStepper';
import EmptyState from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import ErrorState from '../../components/ErrorState';

export default function CustomerServicesPage() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/service-records', { params: { limit: 30 } });
      const active = (data.data || []).filter(
        (r) => !['Delivered'].includes(r.serviceStatus)
      );
      setRecords(active);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) return <Skeleton className="h-96" />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Live Service Tracking"
        description="Track active repairs, completed vs pending tasks, assigned mechanics, and estimated delivery."
      />

      {records.length === 0 ? (
        <Card>
          <EmptyState
            icon={Wrench}
            title="No active job cards"
            description="None of your vehicles are currently inside the workshop."
          />
        </Card>
      ) : (
        <div className="space-y-6">
          {records.map((sr) => {
            const labourTotal = (sr.tasks || []).reduce((s, t) => s + Number(t.labourCost || 0), 0);
            const partsTotal = (sr.partsUsed || []).reduce((s, p) => s + Number(p.totalPrice || 0), 0);

            return (
              <Card key={sr._id} className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-base font-bold text-indigo-600 dark:text-indigo-400">
                        {sr.jobCardNumber}
                      </span>
                      <Badge status={sr.serviceStatus} />
                    </div>
                    <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                      {sr.vehicleId?.make} {sr.vehicleId?.model} ({sr.vehicleId?.registrationNumber}) &bull;{' '}
                      {formatNumber(sr.odometerAtService)} km
                    </p>
                    <p className="text-xs text-slate-500">
                      Complaint: {sr.complaintDescription}
                    </p>
                  </div>
                  <div className="text-right text-xs text-slate-500 space-y-1">
                    <p>
                      Mechanic: <strong className="text-slate-900 dark:text-white">{sr.mechanicName}</strong>
                    </p>
                    <p>Est. Delivery: {formatDate(sr.estimatedDeliveryDate)}</p>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      Running Charges: {formatINR(sr.invoice?.isGenerated ? sr.invoice.grandTotal : labourTotal + partsTotal)}
                    </p>
                  </div>
                </div>

                <ServiceStepper currentStatus={sr.serviceStatus} />

                <div className="grid md:grid-cols-2 gap-4 pt-2">
                  <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                    <h4 className="mb-2 text-xs font-semibold uppercase text-slate-500">
                      Repair Tasks ({sr.tasks?.length || 0})
                    </h4>
                    {sr.tasks?.length === 0 ? (
                      <p className="text-xs text-slate-400">Pending task assignment.</p>
                    ) : (
                      <div className="space-y-2">
                        {sr.tasks.map((t) => (
                          <div key={t._id} className="flex items-center justify-between text-xs">
                            <span className="text-slate-800 dark:text-slate-200">{t.taskName}</span>
                            <div className="flex items-center gap-2">
                              <span className="font-medium">{formatINR(t.labourCost)}</span>
                              <Badge status={t.taskStatus} />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                    <h4 className="mb-2 text-xs font-semibold uppercase text-slate-500">
                      Spare Parts Replaced ({sr.partsUsed?.length || 0})
                    </h4>
                    {sr.partsUsed?.length === 0 ? (
                      <p className="text-xs text-slate-400">No spare parts issued yet.</p>
                    ) : (
                      <div className="space-y-2">
                        {sr.partsUsed.map((p) => (
                          <div key={p._id} className="flex items-center justify-between text-xs">
                            <span className="text-slate-800 dark:text-slate-200">
                              {p.partName} &times; {p.quantity}
                            </span>
                            <span className="font-semibold">{formatINR(p.totalPrice)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
