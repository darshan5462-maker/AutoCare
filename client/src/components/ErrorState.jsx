import { AlertCircle, RefreshCw } from 'lucide-react';
import Button from './ui/Button';

export default function ErrorState({ message = 'Failed to load data.', onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-rose-200 bg-rose-50/70 px-6 py-10 text-center dark:border-rose-900/60 dark:bg-rose-950/20">
      <AlertCircle className="h-9 w-9 text-rose-600 dark:text-rose-400" />
      <h4 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">Unable to Load Data</h4>
      <p className="mt-1 max-w-md text-sm text-rose-700 dark:text-rose-300">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} className="mt-4">
          <RefreshCw className="h-4 w-4" /> Retry
        </Button>
      )}
    </div>
  );
}
