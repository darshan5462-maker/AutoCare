import { useEffect, useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import { FileText, Search, Download, Printer, Eye, CreditCard } from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { formatDate, formatINR, PAYMENT_METHODS } from '../../utils/format';
import PageHeader from '../../components/ui/PageHeader';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import Pagination from '../../components/ui/Pagination';
import EmptyState from '../../components/ui/EmptyState';
import { TableSkeleton } from '../../components/ui/Skeleton';

export default function InvoicesPage() {
  const { user } = useAuth();
  const isStaff = user?.role === 'staff';

  const [invoices, setInvoices] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [page, setPage] = useState(1);

  const [selected, setSelected] = useState(null);
  const [payTarget, setPayTarget] = useState(null);
  const [payForm, setPayForm] = useState({ amount: '', paymentMethod: 'UPI', transactionReference: '', notes: '' });
  const [paying, setPaying] = useState(false);

  const fetchInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/invoices', {
        params: { search, paymentStatus, page, limit: 10 },
      });
      setInvoices(data.data);
      setPagination(data.pagination);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, paymentStatus, page]);

  useEffect(() => {
    const t = setTimeout(fetchInvoices, 200);
    return () => clearTimeout(t);
  }, [fetchInvoices]);

  const openInvoiceDetail = async (sr) => {
    try {
      const { data } = await api.get(`/invoices/${sr._id}`);
      setSelected(data.data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const downloadPdf = async (sr) => {
    try {
      const response = await api.get(`/invoices/${sr._id}/pdf`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${sr.invoice?.invoiceNumber || sr.jobCardNumber}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const submitPayment = async (e) => {
    e.preventDefault();
    if (!payTarget) return;
    setPaying(true);
    try {
      await api.post('/payments', {
        serviceRecordId: payTarget._id,
        amount: Number(payForm.amount),
        paymentMethod: payForm.paymentMethod,
        transactionReference: payForm.transactionReference || null,
        notes: payForm.notes,
      });
      toast.success('Payment recorded');
      setPayTarget(null);
      fetchInvoices();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setPaying(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={isStaff ? 'Invoices & Billing' : 'My Invoices & Receipts'}
        description="View itemized GST tax invoices, print copies, download PDFs, and track balances."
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
              placeholder="Search invoice #, job card #, vehicle, customer..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <select
            value={paymentStatus}
            onChange={(e) => {
              setPaymentStatus(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <option value="">All Payment Statuses</option>
            {['Unpaid', 'Partial', 'Paid', 'Refunded'].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <TableSkeleton rows={6} cols={6} />
        ) : invoices.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={FileText}
              title="No invoices found"
              description="Invoices generated from job cards will appear here."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-semibold">Invoice &amp; Job Card</th>
                  {isStaff && <th className="px-4 py-3 font-semibold">Customer</th>}
                  <th className="px-4 py-3 font-semibold">Vehicle</th>
                  <th className="px-4 py-3 font-semibold text-right">Grand Total</th>
                  <th className="px-4 py-3 font-semibold text-right">Balance</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {invoices.map((sr) => {
                  const inv = sr.invoice || {};
                  return (
                    <tr key={sr._id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3">
                        <p className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                          {inv.invoiceNumber}
                        </p>
                        <p className="text-xs text-slate-500">
                          {sr.jobCardNumber} &bull; {formatDate(inv.invoiceDate)}
                        </p>
                      </td>
                      {isStaff && (
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-900 dark:text-white">{sr.customerId?.name}</p>
                          <p className="text-xs text-slate-500">{sr.customerId?.phone}</p>
                        </td>
                      )}
                      <td className="px-4 py-3 text-xs">
                        <p className="font-mono font-semibold text-slate-900 dark:text-white">
                          {sr.vehicleId?.registrationNumber}
                        </p>
                        <p className="text-slate-500">
                          {sr.vehicleId?.make} {sr.vehicleId?.model}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-900 dark:text-white">
                        {formatINR(inv.grandTotal)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-rose-600 dark:text-rose-400">
                        {formatINR(inv.balanceAmount)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge status={inv.paymentStatus} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openInvoiceDetail(sr)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800"
                            title="View & Print Invoice"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadPdf(sr)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600 dark:hover:bg-slate-800"
                            title="Download PDF"
                          >
                            <Download className="h-4 w-4" />
                          </button>
                          {isStaff && inv.balanceAmount > 0 && (
                            <Button
                              size="sm"
                              variant="success"
                              onClick={() => {
                                setPayTarget(sr);
                                setPayForm({
                                  amount: inv.balanceAmount,
                                  paymentMethod: 'UPI',
                                  transactionReference: '',
                                  notes: '',
                                });
                              }}
                            >
                              <CreditCard className="h-3.5 w-3.5" /> Pay
                            </Button>
                          )}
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

      {/* Invoice Print Preview Modal */}
      <Modal
        isOpen={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={`Invoice ${selected?.serviceRecord?.invoice?.invoiceNumber || ''}`}
        size="lg"
      >
        {selected && (
          <div className="space-y-5 text-sm">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
              <div>
                <h4 className="text-lg font-bold text-slate-900 dark:text-white">AUTOCARE SERVICE CENTRE</h4>
                <p className="text-xs text-slate-500">Smart Vehicle Care. Simplified Maintenance.</p>
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                  Billed To: <strong>{selected.serviceRecord.customerId?.name}</strong> (
                  {selected.serviceRecord.customerId?.phone})
                </p>
              </div>
              <div className="text-right text-xs">
                <p className="font-mono font-bold text-indigo-600 text-sm">
                  {selected.serviceRecord.invoice.invoiceNumber}
                </p>
                <p>Date: {formatDate(selected.serviceRecord.invoice.invoiceDate)}</p>
                <p>Job Card: {selected.serviceRecord.jobCardNumber}</p>
                <p>
                  Vehicle: {selected.serviceRecord.vehicleId?.registrationNumber} (
                  {selected.serviceRecord.vehicleId?.make} {selected.serviceRecord.vehicleId?.model})
                </p>
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold uppercase text-slate-500">Tasks &amp; Labour</p>
              <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {selected.serviceRecord.tasks.map((t) => (
                  <div key={t._id} className="flex justify-between px-3 py-2 text-xs">
                    <span>
                      {t.taskName} <span className="text-slate-400">({t.technicianName})</span>
                    </span>
                    <span className="font-semibold">{formatINR(t.labourCost)}</span>
                  </div>
                ))}
              </div>
            </div>

            {selected.serviceRecord.partsUsed?.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-semibold uppercase text-slate-500">Spare Parts</p>
                <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                  {selected.serviceRecord.partsUsed.map((p) => (
                    <div key={p._id} className="flex justify-between px-3 py-2 text-xs">
                      <span>
                        {p.partName} ({p.partCode}) &times; {p.quantity}
                      </span>
                      <span className="font-semibold">{formatINR(p.totalPrice)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-xl bg-slate-50 p-4 space-y-1.5 text-xs dark:bg-slate-800/50">
              <div className="flex justify-between">
                <span>Labour + Parts + Additional</span>
                <span>{formatINR(selected.serviceRecord.invoice.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>Discount</span>
                <span>- {formatINR(selected.serviceRecord.invoice.discount)}</span>
              </div>
              <div className="flex justify-between">
                <span>GST ({selected.serviceRecord.invoice.gstRate}%)</span>
                <span>{formatINR(selected.serviceRecord.invoice.gstAmount)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold dark:border-slate-700">
                <span>Grand Total</span>
                <span>{formatINR(selected.serviceRecord.invoice.grandTotal)}</span>
              </div>
              <div className="flex justify-between text-emerald-600 font-medium">
                <span>Paid</span>
                <span>{formatINR(selected.serviceRecord.invoice.amountPaid)}</span>
              </div>
              <div className="flex justify-between text-rose-600 font-bold">
                <span>Balance</span>
                <span>{formatINR(selected.serviceRecord.invoice.balanceAmount)}</span>
              </div>
            </div>

            <div className="no-print flex justify-end gap-2">
              <Button variant="secondary" onClick={() => window.print()}>
                <Printer className="h-4 w-4" /> Print
              </Button>
              <Button onClick={() => downloadPdf(selected.serviceRecord)}>
                <Download className="h-4 w-4" /> Download PDF
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        isOpen={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title={`Record Payment — ${payTarget?.invoice?.invoiceNumber}`}
        subtitle={`Balance due: ${formatINR(payTarget?.invoice?.balanceAmount)}`}
      >
        <form onSubmit={submitPayment} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Amount (INR) *
              </label>
              <input
                type="number"
                required
                min="0.01"
                max={payTarget?.invoice?.balanceAmount}
                step="0.01"
                value={payForm.amount}
                onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Method *
              </label>
              <select
                value={payForm.paymentMethod}
                onChange={(e) => setPayForm({ ...payForm, paymentMethod: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Transaction Reference
            </label>
            <input
              value={payForm.transactionReference}
              onChange={(e) => setPayForm({ ...payForm, transactionReference: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setPayTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="success" loading={paying}>
              Confirm Payment
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
