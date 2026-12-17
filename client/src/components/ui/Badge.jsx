import { getStatusColor } from '../../utils/format';

export default function Badge({ children, status, className = '' }) {
  const colorClass = status
    ? getStatusColor(status)
    : 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${colorClass} ${className}`}
    >
      {children || status}
    </span>
  );
}
