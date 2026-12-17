import { useEffect, useState, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import {
  Plus,
  Search,
  Package,
  AlertTriangle,
  IndianRupee,
  ArrowUpDown,
  Pencil,
  Trash2,
} from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { formatINR, formatNumber, formatDateTime, PART_CATEGORIES } from '../../utils/format';
import PageHeader from '../../components/ui/PageHeader';
import StatCard from '../../components/ui/StatCard';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import Pagination from '../../components/ui/Pagination';
import EmptyState from '../../components/ui/EmptyState';
import { TableSkeleton } from '../../components/ui/Skeleton';

export default function InventoryPage() {
  const [tab, setTab] = useState('parts');
  const [parts, setParts] = useState([]);
  const [summary, setSummary] = useState({});
  const [pagination, setPagination] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [txPagination, setTxPagination] = useState(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [txPage, setTxPage] = useState(1);

  const [partModal, setPartModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [stockTarget, setStockTarget] = useState(null);
  const [stockForm, setStockForm] = useState({ transactionType: 'Stock In', quantity: 10, notes: '' });
  const [adjusting, setAdjusting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const { register, handleSubmit, reset, formState: { isSubmitting } } = useForm();

  const fetchParts = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/spareparts', {
        params: {
          search,
          category,
          lowStock: lowStockOnly ? 'true' : '',
          page,
          limit: 12,
        },
      });
      setParts(data.data);
      setSummary(data.summary || {});
      setPagination(data.pagination);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, category, lowStockOnly, page]);

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/spareparts/transactions', {
        params: { page: txPage, limit: 15 },
      });
      setTransactions(data.data);
      setTxPagination(data.pagination);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [txPage]);

  useEffect(() => {
    const t = setTimeout(() => {
      if (tab === 'parts') fetchParts();
      else fetchTransactions();
    }, 200);
    return () => clearTimeout(t);
  }, [tab, fetchParts, fetchTransactions]);

  const openCreate = () => {
    setEditing(null);
    reset({
      partName: '',
      partCode: '',
      category: PART_CATEGORIES[0],
      manufacturer: '',
      description: '',
      purchasePrice: '',
      sellingPrice: '',
      availableQuantity: 10,
      minimumStockLevel: 5,
      supplierName: '',
      supplierContact: '',
    });
    setPartModal(true);
  };

  const openEdit = (part) => {
    setEditing(part);
    reset(part);
    setPartModal(true);
  };

  const onSubmitPart = async (values) => {
    try {
      const payload = {
        ...values,
        purchasePrice: Number(values.purchasePrice),
        sellingPrice: Number(values.sellingPrice),
        availableQuantity: Number(values.availableQuantity),
        minimumStockLevel: Number(values.minimumStockLevel),
      };
      if (editing) {
        await api.put(`/spareparts/${editing._id}`, payload);
        toast.success('Spare part updated');
      } else {
        await api.post('/spareparts', payload);
        toast.success('Spare part added to inventory');
      }
      setPartModal(false);
      fetchParts();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const submitStockAdjust = async (e) => {
    e.preventDefault();
    if (!stockTarget) return;
    setAdjusting(true);
    try {
      await api.patch(`/spareparts/${stockTarget._id}/stock`, {
        transactionType: stockForm.transactionType,
        quantity: Number(stockForm.quantity),
        notes: stockForm.notes,
      });
      toast.success('Stock updated & transaction logged');
      setStockTarget(null);
      fetchParts();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setAdjusting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/spareparts/${deleteTarget._id}`);
      toast.success('Spare part deleted');
      setDeleteTarget(null);
      fetchParts();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Spare Parts & Inventory"
        description="Track SKUs, stock valuation, low-stock alerts, and atomic stock movements."
        actions={
          <>
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setTab('parts')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                  tab === 'parts' ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Catalog ({summary.totalSkus || 0})
              </button>
              <button
                type="button"
                onClick={() => setTab('transactions')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                  tab === 'transactions'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Stock Movements
              </button>
            </div>
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" /> Add Spare Part
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total SKUs" value={formatNumber(summary.totalSkus)} icon={Package} accent="indigo" />
        <StatCard title="Total Units On Hand" value={formatNumber(summary.totalUnits)} icon={Package} accent="blue" />
        <StatCard
          title="Inventory Valuation"
          value={formatINR(summary.totalPurchaseValue)}
          subtitle={`Retail: ${formatINR(summary.totalRetailValue)}`}
          icon={IndianRupee}
          accent="emerald"
        />
        <StatCard
          title="Low Stock Alerts"
          value={formatNumber(summary.lowStockCount)}
          icon={AlertTriangle}
          accent={summary.lowStockCount > 0 ? 'rose' : 'emerald'}
        />
      </div>

      {tab === 'parts' ? (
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
                placeholder="Search part name, code, manufacturer..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="">All Categories</option>
              {PART_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <label className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 cursor-pointer dark:border-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={lowStockOnly}
                onChange={(e) => {
                  setLowStockOnly(e.target.checked);
                  setPage(1);
                }}
                className="rounded text-indigo-600"
              />
              Low Stock Only
            </label>
          </div>

          {loading ? (
            <TableSkeleton rows={6} cols={6} />
          ) : parts.length === 0 ? (
            <div className="p-6">
              <EmptyState icon={Package} title="No spare parts found" description="Adjust filters or add a new SKU." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Part &amp; Code</th>
                    <th className="px-4 py-3 font-semibold">Category / Brand</th>
                    <th className="px-4 py-3 font-semibold text-right">Purchase / Sell</th>
                    <th className="px-4 py-3 font-semibold text-center">Stock</th>
                    <th className="px-4 py-3 font-semibold">Supplier</th>
                    <th className="px-4 py-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {parts.map((p) => {
                    const isLow = p.availableQuantity <= p.minimumStockLevel;
                    return (
                      <tr key={p._id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900 dark:text-white">{p.partName}</p>
                          <p className="font-mono text-xs text-indigo-600 dark:text-indigo-400">{p.partCode}</p>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <p className="font-medium text-slate-800 dark:text-slate-200">{p.category}</p>
                          <p className="text-slate-500">{p.manufacturer}</p>
                        </td>
                        <td className="px-4 py-3 text-right text-xs">
                          <p className="text-slate-500">Buy: {formatINR(p.purchasePrice)}</p>
                          <p className="font-semibold text-slate-900 dark:text-white">
                            Sell: {formatINR(p.sellingPrice)}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                              isLow
                                ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                                : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                            }`}
                          >
                            {p.availableQuantity} (Min {p.minimumStockLevel})
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                          <p>{p.supplierName || '—'}</p>
                          <p>{p.supplierContact}</p>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setStockTarget(p);
                                setStockForm({ transactionType: 'Stock In', quantity: 10, notes: '' });
                              }}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-emerald-600 dark:hover:bg-slate-800"
                              title="Record Stock In / Adjustment"
                            >
                              <ArrowUpDown className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEdit(p)}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600 dark:hover:bg-slate-800"
                              title="Edit Part"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(p)}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/30"
                              title="Delete Part"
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
      ) : (
        <Card padding="p-0">
          {loading ? (
            <TableSkeleton rows={6} cols={6} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800/60">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Part</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3 text-center">Qty</th>
                    <th className="px-4 py-3 text-center">Balance</th>
                    <th className="px-4 py-3">Job Card / Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {transactions.map((tx) => (
                    <tr key={tx._id}>
                      <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(tx.createdAt)}</td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900 dark:text-white">{tx.partName}</p>
                        <p className="font-mono text-xs text-slate-500">{tx.partCode}</p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge status={tx.transactionType} />
                      </td>
                      <td className="px-4 py-3 text-center font-semibold">{tx.quantity}</td>
                      <td className="px-4 py-3 text-center text-xs text-slate-600 dark:text-slate-300">
                        {tx.previousQuantity} &rarr; <span className="font-bold">{tx.newQuantity}</span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                        {tx.jobCardNumber && (
                          <span className="mr-1.5 font-mono font-semibold text-indigo-600">
                            {tx.jobCardNumber}
                          </span>
                        )}
                        {tx.notes}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pagination pagination={txPagination} onPageChange={setTxPage} />
        </Card>
      )}

      {/* Create / Edit Part Modal */}
      <Modal
        isOpen={partModal}
        onClose={() => setPartModal(false)}
        title={editing ? `Edit ${editing.partCode}` : 'Add Spare Part'}
        size="lg"
      >
        <form onSubmit={handleSubmit(onSubmitPart)} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Part Name *
              </label>
              <input
                {...register('partName', { required: true })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Part Code *
              </label>
              <input
                {...register('partCode', { required: true })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm uppercase dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Category *
              </label>
              <select
                {...register('category')}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {PART_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Manufacturer
              </label>
              <input
                {...register('manufacturer')}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-4 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Purchase Price *
              </label>
              <input
                type="number"
                step="0.01"
                {...register('purchasePrice', { required: true, min: 0 })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Selling Price *
              </label>
              <input
                type="number"
                step="0.01"
                {...register('sellingPrice', { required: true, min: 0 })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Available Qty *
              </label>
              <input
                type="number"
                {...register('availableQuantity', { required: true, min: 0 })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Min Stock Level *
              </label>
              <input
                type="number"
                {...register('minimumStockLevel', { required: true, min: 0 })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Supplier Name
              </label>
              <input
                {...register('supplierName')}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Supplier Contact
              </label>
              <input
                {...register('supplierContact')}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setPartModal(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={isSubmitting}>
              {editing ? 'Save Changes' : 'Add Spare Part'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Stock Movement Modal */}
      <Modal
        isOpen={Boolean(stockTarget)}
        onClose={() => setStockTarget(null)}
        title={`Adjust Stock — ${stockTarget?.partCode}`}
        subtitle={`Current quantity on hand: ${stockTarget?.availableQuantity}`}
        size="sm"
      >
        <form onSubmit={submitStockAdjust} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Transaction Type
            </label>
            <select
              value={stockForm.transactionType}
              onChange={(e) => setStockForm({ ...stockForm, transactionType: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="Stock In">Stock In (Purchase / Restock)</option>
              <option value="Return">Return</option>
              <option value="Adjustment">Adjustment (Deduct)</option>
              <option value="Stock Out">Stock Out</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Quantity
            </label>
            <input
              type="number"
              min="1"
              required
              value={stockForm.quantity}
              onChange={(e) => setStockForm({ ...stockForm, quantity: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Notes
            </label>
            <input
              value={stockForm.notes}
              onChange={(e) => setStockForm({ ...stockForm, notes: e.target.value })}
              placeholder="Purchase order or audit reference"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setStockTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={adjusting}>
              Confirm Update
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Spare Part"
        message={`Delete ${deleteTarget?.partName} (${deleteTarget?.partCode})? Parts referenced in job cards cannot be deleted.`}
        confirmLabel="Delete"
      />
    </div>
  );
}
