import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Car, ClipboardList, CreditCard, Phone, Mail, MapPin } from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { formatINR, formatDate, formatNumber } from '../../utils/format';
import PageHeader from '../../components/ui/PageHeader';
import Card from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import StatCard from '../../components/ui/StatCard';
import { Skeleton } from '../../components/ui/Skeleton';
import ErrorState from '../../components/ErrorState';

export default function CustomerDetailPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/customers/${id}`);
      setData(res.data.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  if (loading) return <Skeleton className="h-96" />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const { customer, vehicles = [], serviceRecords = [], payments = [], summary = {} } = data;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-sm">
        <Link to="/staff/customers" className="inline-flex items-center gap-1 text-indigo-600 hover:underline">
          <ArrowLeft className="h-4 w-4" /> Back to Customers
        </Link>
      </div>

      <PageHeader
        title={customer.name}
        description={`Customer since ${formatDate(customer.createdAt)}`}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Registered Vehicles" value={vehicles.length} icon={Car} accent="indigo" />
        <StatCard title="Total Services" value={serviceRecords.length} icon={ClipboardList} accent="blue" />
        <StatCard title="Total Expenditure" value={formatINR(summary.totalBilled)} icon={CreditCard} accent="emerald" />
        <StatCard
          title="Outstanding Balance"
          value={formatINR(summary.outstandingBalance)}
          icon={CreditCard}
          accent={summary.outstandingBalance > 0 ? 'rose' : 'emerald'}
        />
      </div>

      <Card>
        <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">Contact Information</h3>
        <div className="grid sm:grid-cols-3 gap-4 text-sm text-slate-600 dark:text-slate-300">
          <div className="flex items-center gap-2">
            <Phone className="h-4 w-4 text-slate-400" /> {customer.phone}
          </div>
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-slate-400" /> {customer.email}
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-slate-400" />
            {[customer.address, customer.city, customer.state, customer.pinCode].filter(Boolean).join(', ') || 'No address provided'}
          </div>
        </div>
      </Card>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">
            Linked Vehicles ({vehicles.length})
          </h3>
          {vehicles.length === 0 ? (
            <p className="text-sm text-slate-500">No vehicles registered for this customer.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {vehicles.map((v) => (
                <div key={v._id} className="py-3 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {v.make} {v.model} ({v.manufacturingYear})
                    </p>
                    <p className="text-xs text-slate-500">
                      <span className="font-mono font-medium">{v.registrationNumber}</span> &bull; {v.fuelType} &bull;{' '}
                      {formatNumber(v.currentOdometer)} km
                    </p>
                  </div>
                  <Badge>{v.vehicleType}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">
            Payment History ({payments.length})
          </h3>
          {payments.length === 0 ? (
            <p className="text-sm text-slate-500">No payments recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {payments.map((p) => (
                <div key={p._id} className="py-3 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-medium text-slate-900 dark:text-white">
                      {p.paymentId} &bull; {p.invoiceNumber}
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatDate(p.paymentDate)} &bull; {p.paymentMethod}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-emerald-600">{formatINR(p.amount)}</p>
                    <Badge status={p.paymentStatus} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card>
        <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">
          Service History ({serviceRecords.length})
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800/60">
              <tr>
                <th className="px-4 py-2.5">Job Card</th>
                <th className="px-4 py-2.5">Vehicle</th>
                <th className="px-4 py-2.5">Check-In</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Invoice Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {serviceRecords.map((sr) => (
                <tr key={sr._id}>
                  <td className="px-4 py-3 font-mono font-semibold text-indigo-600">
                    <Link to={`/staff/job-cards/${sr._id}`} className="hover:underline">
                      {sr.jobCardNumber}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    {sr.vehicleId?.registrationNumber} ({sr.vehicleId?.make} {sr.vehicleId?.model})
                  </td>
                  <td className="px-4 py-3 text-slate-500">{formatDate(sr.checkInDate)}</td>
                  <td className="px-4 py-3">
                    <Badge status={sr.serviceStatus} />
                  </td>
                  <td className="px-4 py-3 text-right font-medium">
                    {sr.invoice?.isGenerated ? formatINR(sr.invoice.grandTotal) : 'Pending Billing'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
