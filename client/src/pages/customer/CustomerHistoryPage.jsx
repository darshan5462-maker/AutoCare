import { useEffect, useState } from 'react';
import { History, ChevronDown, ChevronUp } from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { formatDate, formatINR, formatNumber } from '../../utils/format';
import PageHeader from '../../components/ui/PageHeader';
import Card from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import EmptyState from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import ErrorState from '../../components/ErrorState';

export default function CustomerHistoryPage() {
  const [records, setRecords] = useState([]);
  const [expandedId, setExpandedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/service-records', { params: { limit: 50 } });
      setRecords(data.data || []);
      if (data.data?.length) setExpandedId(data.data[0]._id);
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
        title="Complete Service History"
        description="Chronological record of every workshop visit, repair task, replaced part, and invoice."
      />

      {records.length === 0 ? (
        <Card>
          <EmptyState
            icon={History}
            title="No service history yet"
            description="Completed and active job cards for your vehicles will appear here."
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {records.map((sr) => {
            const open = expandedId === sr._id;
            const labourTotal = (sr.tasks || []).reduce((s, t) => s + Number(t.labourCost || 0), 0);
            const partsTotal = (sr.partsUsed || []).reduce((s, p) => s + Number(p.totalPrice || 0), 0);

            return (
              <Card key={sr._id} padding="p-0">
                <button
                  type="button"
                  onClick={() => setExpandedId(open ? null : sr._id)}
                  className="flex w-full items-center justify-between gap-4 p-4 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-indigo-600 dark:text-indigo-400">
                        {sr.jobCardNumber}
                      </span>
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        {sr.vehicleId?.registrationNumber} — {sr.vehicleId?.make} {sr.vehicleId?.model}
                      </span>
                      <Badge status={sr.serviceStatus} />
                      {sr.invoice?.isGenerated && <Badge status={sr.invoice.paymentStatus} />}
                    </div>
                    <p className="text-xs text-slate-500">
                      {formatDate(sr.checkInDate)} &bull; {formatNumber(sr.odometerAtService)} km &bull;{' '}
                      {sr.serviceCategory}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {formatINR(sr.invoice?.isGenerated ? sr.invoice.grandTotal : labourTotal + partsTotal)}
                    </span>
                    {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </div>
                </button>

                {open && (
                  <div className="border-t border-slate-100 p-4 space-y-4 text-xs dark:border-slate-800">
                    <p className="text-slate-600 dark:text-slate-300">
                      <strong>Complaint:</strong> {sr.complaintDescription}
                      {sr.inspectionNotes ? ` • Inspection: ${sr.inspectionNotes}` : ''}
                    </p>

                    <div className="grid md:grid-cols-2 gap-4">
                      <div>
                        <p className="mb-1.5 font-semibold uppercase text-slate-500">
                          Tasks Performed (Labour: {formatINR(labourTotal)})
                        </p>
                        <div className="space-y-1.5 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/50">
                          {sr.tasks?.map((t) => (
                            <div key={t._id} className="flex justify-between">
                              <span>{t.taskName}</span>
                              <span className="font-semibold">{formatINR(t.labourCost)}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div>
                        <p className="mb-1.5 font-semibold uppercase text-slate-500">
                          Parts Replaced (Parts: {formatINR(partsTotal)})
                        </p>
                        <div className="space-y-1.5 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/50">
                          {sr.partsUsed?.length === 0 ? (
                            <p className="text-slate-400">No spare parts replaced.</p>
                          ) : (
                            sr.partsUsed.map((p) => (
                              <div key={p._id} className="flex justify-between">
                                <span>
                                  {p.partName} &times; {p.quantity}
                                </span>
                                <span className="font-semibold">{formatINR(p.totalPrice)}</span>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>

                    {sr.invoice?.isGenerated && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900">
                        <span>
                          Invoice <strong className="font-mono">{sr.invoice.invoiceNumber}</strong> &bull;
                          GST ({sr.invoice.gstRate}%): {formatINR(sr.invoice.gstAmount)} &bull; Paid:{' '}
                          {formatINR(sr.invoice.amountPaid)}
                        </span>
                        <span className="font-bold text-slate-900 dark:text-white">
                          Grand Total: {formatINR(sr.invoice.grandTotal)}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
