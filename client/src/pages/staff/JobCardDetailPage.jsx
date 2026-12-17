import { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  Plus,
  Pencil,
  Trash2,
  FileText,
  Download,
  CreditCard,
  Wrench,
  Package,
  CheckCircle2,
} from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import {
  formatDate,
  formatINR,
  formatNumber,
  JOB_CARD_STATUSES,
  PAYMENT_METHODS,
} from '../../utils/format';
import PageHeader from '../../components/ui/PageHeader';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import ServiceStepper from '../../components/ServiceStepper';
import { Skeleton } from '../../components/ui/Skeleton';
import ErrorState from '../../components/ErrorState';

export default function JobCardDetailPage() {
  const { id } = useParams();
  const [record, setRecord] = useState(null);
  const [payments, setPayments] = useState([]);
  const [spareParts, setSpareParts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Status & notes
  const [statusValue, setStatusValue] = useState('');
  const [inspectionNotes, setInspectionNotes] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);

  // Task Modal
  const [taskModal, setTaskModal] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [taskForm, setTaskForm] = useState({
    taskName: '',
    description: '',
    technicianName: 'Ramesh Pawar',
    labourCost: '',
    taskStatus: 'Pending',
    notes: '',
  });
  const [savingTask, setSavingTask] = useState(false);

  // Part Modal
  const [partModal, setPartModal] = useState(false);
  const [selectedPartId, setSelectedPartId] = useState('');
  const [partQty, setPartQty] = useState(1);
  const [savingPart, setSavingPart] = useState(false);

  // Invoice Modal
  const [invModal, setInvModal] = useState(false);
  const [invForm, setInvForm] = useState({ additionalCharges: 0, discount: 0, gstRate: 18, notes: '' });
  const [savingInv, setSavingInv] = useState(false);

  // Payment Modal
  const [payModal, setPayModal] = useState(false);
  const [payForm, setPayForm] = useState({
    amount: '',
    paymentMethod: 'UPI',
    transactionReference: '',
    notes: '',
  });
  const [savingPay, setSavingPay] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [srRes, spRes] = await Promise.all([
        api.get(`/service-records/${id}`),
        api.get('/spareparts', { params: { limit: 100 } }),
      ]);
      const rec = srRes.data.data.record;
      setRecord(rec);
      setPayments(srRes.data.data.payments || []);
      setStatusValue(rec.serviceStatus);
      setInspectionNotes(rec.inspectionNotes || '');
      const parts = spRes.data.data || [];
      setSpareParts(parts);
      if (parts.length && !selectedPartId) {
        setSelectedPartId(parts[0]._id);
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleStatusUpdate = async () => {
    setSavingStatus(true);
    try {
      const { data } = await api.patch(`/service-records/${id}/status`, {
        serviceStatus: statusValue,
        inspectionNotes,
      });
      setRecord(data.data);
      toast.success(`Job card updated to ${statusValue}`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingStatus(false);
    }
  };

  // Nested Task CRUD ($push, $, $pull)
  const openAddTask = () => {
    setEditingTask(null);
    setTaskForm({
      taskName: '',
      description: '',
      technicianName: record?.mechanicName || 'Ramesh Pawar',
      labourCost: '',
      taskStatus: 'Pending',
      notes: '',
    });
    setTaskModal(true);
  };

  const openEditTask = (t) => {
    setEditingTask(t);
    setTaskForm({
      taskName: t.taskName,
      description: t.description || '',
      technicianName: t.technicianName || '',
      labourCost: t.labourCost,
      taskStatus: t.taskStatus,
      notes: t.notes || '',
    });
    setTaskModal(true);
  };

  const saveTask = async (e) => {
    e.preventDefault();
    setSavingTask(true);
    try {
      const payload = { ...taskForm, labourCost: Number(taskForm.labourCost || 0) };
      if (editingTask) {
        await api.put(`/service-records/${id}/tasks/${editingTask._id}`, payload);
        toast.success('Task updated via positional $ operator');
      } else {
        await api.post(`/service-records/${id}/tasks`, payload);
        toast.success('Task added via $push operator');
      }
      setTaskModal(false);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingTask(false);
    }
  };

  const quickToggleTaskStatus = async (task) => {
    const next =
      task.taskStatus === 'Pending'
        ? 'In Progress'
        : task.taskStatus === 'In Progress'
        ? 'Done'
        : 'Pending';
    try {
      await api.put(`/service-records/${id}/tasks/${task._id}`, { taskStatus: next });
      toast.success(`Task marked ${next}`);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const deleteTask = async (taskId) => {
    try {
      await api.delete(`/service-records/${id}/tasks/${taskId}`);
      toast.success('Task removed via $pull');
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  // Nested Spare Parts CRUD
  const addPart = async (e) => {
    e.preventDefault();
    setSavingPart(true);
    try {
      await api.post(`/service-records/${id}/parts`, {
        sparePartId: selectedPartId,
        quantity: Number(partQty),
      });
      toast.success('Part issued and inventory deducted atomically');
      setPartModal(false);
      setPartQty(1);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingPart(false);
    }
  };

  const adjustPartQty = async (part, delta) => {
    const nextQty = part.quantity + delta;
    if (nextQty < 1) return;
    try {
      await api.put(`/service-records/${id}/parts/${part._id}`, { quantity: nextQty });
      toast.success('Part quantity & stock updated');
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const removePart = async (partId) => {
    try {
      await api.delete(`/service-records/${id}/parts/${partId}`);
      toast.success('Part removed & stock restored');
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  // Invoice & Payment
  const openInvoiceModal = () => {
    const inv = record?.invoice || {};
    setInvForm({
      additionalCharges: inv.additionalCharges || 0,
      discount: inv.discount || 0,
      gstRate: inv.gstRate ?? 18,
      notes: inv.notes || '',
    });
    setInvModal(true);
  };

  const saveInvoice = async (e) => {
    e.preventDefault();
    setSavingInv(true);
    try {
      await api.post('/invoices', {
        serviceRecordId: id,
        additionalCharges: Number(invForm.additionalCharges || 0),
        discount: Number(invForm.discount || 0),
        gstRate: Number(invForm.gstRate ?? 18),
        notes: invForm.notes,
      });
      toast.success('Invoice generated & calculated on server');
      setInvModal(false);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingInv(false);
    }
  };

  const downloadPdf = async () => {
    try {
      const response = await api.get(`/invoices/${id}/pdf`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${record.invoice?.invoiceNumber || record.jobCardNumber}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const openPaymentModal = () => {
    setPayForm({
      amount: record?.invoice?.balanceAmount || '',
      paymentMethod: 'UPI',
      transactionReference: '',
      notes: '',
    });
    setPayModal(true);
  };

  const submitPayment = async (e) => {
    e.preventDefault();
    setSavingPay(true);
    try {
      await api.post('/payments', {
        serviceRecordId: id,
        amount: Number(payForm.amount),
        paymentMethod: payForm.paymentMethod,
        transactionReference: payForm.transactionReference || null,
        notes: payForm.notes,
      });
      toast.success('Payment recorded successfully');
      setPayModal(false);
      loadData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingPay(false);
    }
  };

  if (loading) return <Skeleton className="h-[520px]" />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;
  if (!record) return null;

  const labourSum = (record.tasks || []).reduce((s, t) => s + Number(t.labourCost || 0), 0);
  const partsSum = (record.partsUsed || []).reduce((s, p) => s + Number(p.totalPrice || 0), 0);
  const inv = record.invoice || {};
  const isFinalized = ['Completed', 'Delivered'].includes(record.serviceStatus);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-sm">
        <Link to="/staff/job-cards" className="inline-flex items-center gap-1 text-indigo-600 hover:underline">
          <ArrowLeft className="h-4 w-4" /> Back to Job Cards
        </Link>
      </div>

      <PageHeader
        title={`${record.jobCardNumber} — ${record.vehicleId?.registrationNumber}`}
        description={`${record.vehicleId?.make} ${record.vehicleId?.model} • Owner: ${record.customerId?.name} (${record.customerId?.phone})`}
        actions={
          <>
            <Button variant="secondary" onClick={openInvoiceModal}>
              <FileText className="h-4 w-4" />
              {inv.isGenerated ? 'Update / Recalculate Invoice' : 'Generate Invoice'}
            </Button>
            {inv.isGenerated && (
              <Button variant="secondary" onClick={downloadPdf}>
                <Download className="h-4 w-4" /> PDF Invoice
              </Button>
            )}
            {inv.isGenerated && inv.balanceAmount > 0 && (
              <Button variant="success" onClick={openPaymentModal}>
                <CreditCard className="h-4 w-4" /> Record Payment
              </Button>
            )}
          </>
        }
      />

      {/* Visual Stepper + Status Control */}
      <Card>
        <div className="mb-5">
          <ServiceStepper currentStatus={record.serviceStatus} />
        </div>
        <div className="grid md:grid-cols-3 gap-4 border-t border-slate-100 pt-4 dark:border-slate-800">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">Workflow Stage</label>
            <select
              value={statusValue}
              onChange={(e) => setStatusValue(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {JOB_CARD_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">Inspection Notes</label>
            <input
              value={inspectionNotes}
              onChange={(e) => setInspectionNotes(e.target.value)}
              placeholder="Technician inspection findings..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div className="flex items-end">
            <Button onClick={handleStatusUpdate} loading={savingStatus} className="w-full md:w-auto">
              Update Stage &amp; Notes
            </Button>
          </div>
        </div>
      </Card>

      {/* Info Summary Row */}
      <div className="grid md:grid-cols-3 gap-4">
        <Card>
          <p className="text-xs font-semibold uppercase text-slate-400">Check-In &amp; Mechanic</p>
          <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white">
            {record.mechanicName} ({record.serviceCategory})
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Checked In: {formatDate(record.checkInDate)} &bull; {formatNumber(record.odometerAtService)} km
          </p>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase text-slate-400">Reported Complaint</p>
          <p className="mt-1.5 text-sm text-slate-800 dark:text-slate-200">{record.complaintDescription}</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase text-slate-400">Live Cost Summary</p>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-xs text-slate-500">Labour + Parts</span>
            <span className="text-lg font-bold text-slate-900 dark:text-white">
              {formatINR(labourSum + partsSum)}
            </span>
          </div>
          {inv.isGenerated && (
            <div className="mt-1 flex items-center justify-between text-xs">
              <span className="text-slate-500">{inv.invoiceNumber} (incl. GST)</span>
              <span className="font-semibold text-indigo-600">{formatINR(inv.grandTotal)}</span>
            </div>
          )}
        </Card>
      </div>

      {/* Embedded Service Tasks */}
      <Card>
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Wrench className="h-5 w-5 text-indigo-600" />
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Embedded Service Tasks ({record.tasks?.length || 0})
              </h3>
              <p className="text-xs text-slate-500">
                Stored directly inside the serviceRecords document ($push / $ / $pull)
              </p>
            </div>
          </div>
          <Button size="sm" onClick={openAddTask}>
            <Plus className="h-4 w-4" /> Add Task
          </Button>
        </div>

        {record.tasks?.length === 0 ? (
          <p className="py-4 text-sm text-slate-500">No tasks added yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800/60">
                <tr>
                  <th className="px-3 py-2.5">Task</th>
                  <th className="px-3 py-2.5">Technician</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5 text-right">Labour (INR)</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {record.tasks.map((t) => (
                  <tr key={t._id}>
                    <td className="px-3 py-2.5">
                      <p className="font-medium text-slate-900 dark:text-white">{t.taskName}</p>
                      {t.description && <p className="text-xs text-slate-500">{t.description}</p>}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-600 dark:text-slate-300">
                      {t.technicianName}
                    </td>
                    <td className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => quickToggleTaskStatus(t)}
                        title="Click to cycle task status"
                      >
                        <Badge status={t.taskStatus} />
                      </button>
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold">{formatINR(t.labourCost)}</td>
                    <td className="px-3 py-2.5 text-right">
                      <div className="inline-flex gap-1">
                        <button
                          type="button"
                          onClick={() => openEditTask(t)}
                          className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-blue-600"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteTask(t._id)}
                          className="rounded p-1 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200 font-semibold dark:border-slate-700">
                  <td colSpan={3} className="px-3 py-2.5 text-right text-xs uppercase text-slate-500">
                    Total Labour
                  </td>
                  <td className="px-3 py-2.5 text-right">{formatINR(labourSum)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Card>

      {/* Embedded Spare Parts */}
      <Card>
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Package className="h-5 w-5 text-indigo-600" />
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Embedded Spare Parts Used ({record.partsUsed?.length || 0})
              </h3>
              <p className="text-xs text-slate-500">
                Atomically deducts stock &amp; logs inventory transactions inside MongoDB transactions
              </p>
            </div>
          </div>
          <Button size="sm" onClick={() => setPartModal(true)} disabled={isFinalized}>
            <Plus className="h-4 w-4" /> Issue Part
          </Button>
        </div>

        {record.partsUsed?.length === 0 ? (
          <p className="py-4 text-sm text-slate-500">No spare parts issued to this job card.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800/60">
                <tr>
                  <th className="px-3 py-2.5">Part</th>
                  <th className="px-3 py-2.5">Code</th>
                  <th className="px-3 py-2.5 text-center">Qty</th>
                  <th className="px-3 py-2.5 text-right">Unit Price</th>
                  <th className="px-3 py-2.5 text-right">Total</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {record.partsUsed.map((p) => (
                  <tr key={p._id}>
                    <td className="px-3 py-2.5 font-medium text-slate-900 dark:text-white">{p.partName}</td>
                    <td className="px-3 py-2.5 font-mono text-xs text-slate-500">{p.partCode}</td>
                    <td className="px-3 py-2.5 text-center">
                      <div className="inline-flex items-center gap-2">
                        {!isFinalized && (
                          <button
                            type="button"
                            onClick={() => adjustPartQty(p, -1)}
                            disabled={p.quantity <= 1}
                            className="h-6 w-6 rounded border border-slate-300 text-xs font-bold disabled:opacity-40"
                          >
                            -
                          </button>
                        )}
                        <span className="font-semibold">{p.quantity}</span>
                        {!isFinalized && (
                          <button
                            type="button"
                            onClick={() => adjustPartQty(p, 1)}
                            className="h-6 w-6 rounded border border-slate-300 text-xs font-bold"
                          >
                            +
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right">{formatINR(p.unitPrice)}</td>
                    <td className="px-3 py-2.5 text-right font-semibold">{formatINR(p.totalPrice)}</td>
                    <td className="px-3 py-2.5 text-right">
                      {!isFinalized && (
                        <button
                          type="button"
                          onClick={() => removePart(p._id)}
                          className="rounded p-1 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                          title="Remove & Restore Stock"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200 font-semibold dark:border-slate-700">
                  <td colSpan={4} className="px-3 py-2.5 text-right text-xs uppercase text-slate-500">
                    Total Parts
                  </td>
                  <td className="px-3 py-2.5 text-right">{formatINR(partsSum)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Card>

      {/* Embedded Invoice Snapshot & Payments */}
      {inv.isGenerated && (
        <div className="grid lg:grid-cols-2 gap-6">
          <Card>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Invoice {inv.invoiceNumber}
              </h3>
              <Badge status={inv.paymentStatus} />
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Labour Total</span>
                <span>{formatINR(inv.labourTotal)}</span>
              </div>
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Parts Total</span>
                <span>{formatINR(inv.partsTotal)}</span>
              </div>
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Additional Charges</span>
                <span>{formatINR(inv.additionalCharges)}</span>
              </div>
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Discount</span>
                <span>- {formatINR(inv.discount)}</span>
              </div>
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>GST ({inv.gstRate}%)</span>
                <span>{formatINR(inv.gstAmount)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900 dark:border-slate-700 dark:text-white">
                <span>Grand Total</span>
                <span>{formatINR(inv.grandTotal)}</span>
              </div>
              <div className="flex justify-between text-emerald-600 font-medium">
                <span>Amount Paid</span>
                <span>{formatINR(inv.amountPaid)}</span>
              </div>
              <div className="flex justify-between text-rose-600 font-bold">
                <span>Balance Due</span>
                <span>{formatINR(inv.balanceAmount)}</span>
              </div>
            </div>
          </Card>

          <Card>
            <h3 className="mb-3 text-base font-semibold text-slate-900 dark:text-white">
              Recorded Payments ({payments.length})
            </h3>
            {payments.length === 0 ? (
              <p className="text-sm text-slate-500">No payments recorded for this invoice yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {payments.map((pay) => (
                  <div key={pay._id} className="py-2.5 flex items-center justify-between text-sm">
                    <div>
                      <p className="font-mono font-semibold text-slate-900 dark:text-white">
                        {pay.paymentId} &bull; {pay.paymentMethod}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatDate(pay.paymentDate)} {pay.transactionReference ? `• Ref: ${pay.transactionReference}` : ''}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-emerald-600">{formatINR(pay.amount)}</p>
                      <Badge status={pay.paymentStatus} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Task Modal */}
      <Modal
        isOpen={taskModal}
        onClose={() => setTaskModal(false)}
        title={editingTask ? 'Edit Service Task' : 'Add Service Task'}
      >
        <form onSubmit={saveTask} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Task Name *
            </label>
            <input
              required
              value={taskForm.taskName}
              onChange={(e) => setTaskForm({ ...taskForm, taskName: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Technician
              </label>
              <input
                value={taskForm.technicianName}
                onChange={(e) => setTaskForm({ ...taskForm, technicianName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Labour Cost (INR) *
              </label>
              <input
                type="number"
                required
                min="0"
                step="0.01"
                value={taskForm.labourCost}
                onChange={(e) => setTaskForm({ ...taskForm, labourCost: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Status
              </label>
              <select
                value={taskForm.taskStatus}
                onChange={(e) => setTaskForm({ ...taskForm, taskStatus: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {['Pending', 'In Progress', 'Done'].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Description / Notes
            </label>
            <textarea
              rows={2}
              value={taskForm.description}
              onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setTaskModal(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingTask}>
              <CheckCircle2 className="h-4 w-4" /> Save Task
            </Button>
          </div>
        </form>
      </Modal>

      {/* Issue Part Modal */}
      <Modal
        isOpen={partModal}
        onClose={() => setPartModal(false)}
        title="Issue Spare Part to Job Card"
        subtitle="Validates stock availability and records a Stock Out transaction."
      >
        <form onSubmit={addPart} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Select Spare Part *
            </label>
            <select
              value={selectedPartId}
              onChange={(e) => setSelectedPartId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {spareParts.map((sp) => (
                <option key={sp._id} value={sp._id} disabled={sp.availableQuantity <= 0}>
                  {sp.partCode} — {sp.partName} (Avail: {sp.availableQuantity} | {formatINR(sp.sellingPrice)})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Quantity *
            </label>
            <input
              type="number"
              min="1"
              required
              value={partQty}
              onChange={(e) => setPartQty(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setPartModal(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingPart}>
              Issue Part
            </Button>
          </div>
        </form>
      </Modal>

      {/* Generate / Update Invoice Modal */}
      <Modal
        isOpen={invModal}
        onClose={() => setInvModal(false)}
        title="Generate / Update Tax Invoice"
        subtitle="All totals (Labour, Parts, Taxable Amount, GST, Grand Total) are computed server-side."
      >
        <form onSubmit={saveInvoice} className="space-y-4">
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Additional Charges (INR)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={invForm.additionalCharges}
                onChange={(e) => setInvForm({ ...invForm, additionalCharges: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Discount (INR)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={invForm.discount}
                onChange={(e) => setInvForm({ ...invForm, discount: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                GST Rate (%)
              </label>
              <input
                type="number"
                min="0"
                max="50"
                step="0.5"
                value={invForm.gstRate}
                onChange={(e) => setInvForm({ ...invForm, gstRate: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Invoice Notes
            </label>
            <textarea
              rows={2}
              value={invForm.notes}
              onChange={(e) => setInvForm({ ...invForm, notes: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setInvModal(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingInv}>
              Save Invoice
            </Button>
          </div>
        </form>
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        isOpen={payModal}
        onClose={() => setPayModal(false)}
        title={`Record Payment — ${inv.invoiceNumber}`}
        subtitle={`Outstanding balance: ${formatINR(inv.balanceAmount)}`}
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
                max={inv.balanceAmount}
                step="0.01"
                value={payForm.amount}
                onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Payment Method *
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
              Transaction Reference (optional, prevents duplicates)
            </label>
            <input
              value={payForm.transactionReference}
              onChange={(e) => setPayForm({ ...payForm, transactionReference: e.target.value })}
              placeholder="e.g. UPI-8829104512"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Notes
            </label>
            <input
              value={payForm.notes}
              onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setPayModal(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="success" loading={savingPay}>
              Confirm Payment
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
