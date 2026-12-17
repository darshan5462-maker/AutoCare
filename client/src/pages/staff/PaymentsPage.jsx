import { useEffect, useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import { CreditCard, Search, RotateCcw, Receipt, Printer } from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { formatDateTime, formatINR, PAYMENT_METHODS } from '../../utils/format';
import PageHeader from '../../components/ui/PageHeader';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import Pagination from '../../components/ui/Pagination';
import EmptyState from '../../components/ui/EmptyState';
import { TableSkeleton } from '../../components/ui/Skeleton';

export default function PaymentsPage() {
  const [payments, setPayments] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [method, setMethod] = useState('');
  const [page, setPage] = useState(1);

  const [receipt, setReceipt] = useState(null);
  const [refundTarget, setRefundTarget] = useState(null);
  const [refundReason, setRefundReason] = useState('');
  const [refunding, setRefunding] = useState(false);

  const fetchPayments = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/payments', {
        params: { search, paymentMethod: method, page, limit: 15 },
      });
      setPayments(data.data);
      setPagination(data.pagination);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, method, page]);

  useEffect(() => {
    const t = setTimeout(fetchPayments, 200);
    return () => clearTimeout(t);
  }, [fetchPayments]);

  const handleRefund = async (e) => {
    e.preventDefault();
    if (!refundTarget) return;
    setRefunding(true);
    try {
      await api.post(`/payments/${refundTarget._id}/refund`, {
        reason: refundReason,
      });
      toast.success('Refund processed & audit log recorded');
      setRefundTarget(null);
      setRefundReason('');
      fetchPayments();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setRefunding(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payments & Receipts"
        description="View transaction ledger, payment receipts, partial settlements, and authorized refunds."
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
              placeholder="Search payment ID, invoice #, reference, customer..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <select
            value={method}
            onChange={(e) => {
              setMethod(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <option value="">All Payment Methods</option>
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <TableSkeleton rows={6} cols={6} />
        ) : payments.length === 0 ? (
          <div className="p-6">
            <EmptyState icon={CreditCard} title="No payment transactions found" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-semibold">Payment ID</th>
                  <th className="px-4 py-3 font-semibold">Customer &amp; Invoice</th>
                  <th className="px-4 py-3 font-semibold">Method &amp; Ref</th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold text-right">Amount</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {payments.map((p) => (
                  <tr key={p._id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <p className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                        {p.paymentId}
                      </p>
                      <p className="text-xs text-slate-500">{p.type}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900 dark:text-white">{p.customerId?.name}</p>
                      <p className="font-mono text-xs text-slate-500">{p.invoiceNumber}</p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="font-semibold text-slate-900 dark:text-white">{p.paymentMethod}</p>
                      <p className="font-mono text-slate-500">{p.transactionReference || '—'}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(p.paymentDate)}</td>
                    <td className="px-4 py-3 text-right font-bold text-slate-900 dark:text-white">
                      {p.type === 'Refund' ? `- ${formatINR(p.amount)}` : formatINR(p.amount)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge status={p.paymentStatus} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setReceipt(p)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800"
                          title="View Receipt"
                        >
                          <Receipt className="h-4 w-4" />
                        </button>
                        {p.type === 'Payment' && p.paymentStatus === 'Completed' && (
                          <button
                            type="button"
                            onClick={() => {
                              setRefundTarget(p);
                              setRefundReason('');
                            }}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/30"
                            title="Issue Refund"
                          >
                            <RotateCcw className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination pagination={pagination} onPageChange={setPage} />
      </Card>

      {/* Receipt Modal */}
      <Modal
        isOpen={Boolean(receipt)}
        onClose={() => setReceipt(null)}
        title={`Payment Receipt — ${receipt?.paymentId}`}
        size="sm"
      >
        {receipt && (
          <div className="space-y-4 text-sm">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 dark:border-slate-800 dark:bg-slate-800/50">
              <div className="flex justify-between">
                <span className="text-slate-500">Customer</span>
                <span className="font-semibold">{receipt.customerId?.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Invoice Number</span>
                <span className="font-mono font-semibold">{receipt.invoiceNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Payment Method</span>
                <span>{receipt.paymentMethod}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Reference</span>
                <span className="font-mono text-xs">{receipt.transactionReference || 'Cash'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Date</span>
                <span>{formatDateTime(receipt.paymentDate)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold dark:border-slate-700">
                <span>Amount</span>
                <span className="text-emerald-600">{formatINR(receipt.amount)}</span>
              </div>
            </div>
            <div className="no-print flex justify-end">
              <Button variant="secondary" onClick={() => window.print()}>
                <Printer className="h-4 w-4" /> Print Receipt
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Refund Modal */}
      <Modal
        isOpen={Boolean(refundTarget)}
        onClose={() => setRefundTarget(null)}
        title={`Process Refund — ${refundTarget?.paymentId}`}
        subtitle={`Full refund of ${formatINR(refundTarget?.amount)} against ${refundTarget?.invoiceNumber}`}
        size="sm"
      >
        <form onSubmit={handleRefund} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Refund Reason (Required for Audit Log) *
            </label>
            <textarea
              rows={3}
              required
              minLength={3}
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
              placeholder="Explain why this payment is being refunded..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRefundTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={refunding}>
              Confirm Refund
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
