import { Check } from 'lucide-react';
import { JOB_CARD_STATUSES } from '../utils/format';

export default function ServiceStepper({ currentStatus }) {
  const currentIndex = JOB_CARD_STATUSES.indexOf(currentStatus);

  return (
    <div className="w-full overflow-x-auto pb-2">
      <div className="flex min-w-[640px] items-center justify-between">
        {JOB_CARD_STATUSES.map((step, idx) => {
          const isCompleted = idx < currentIndex || currentStatus === 'Delivered';
          const isCurrent = idx === currentIndex && currentStatus !== 'Delivered';
          const isWaiting = step === 'Waiting for Parts' && isCurrent;

          return (
            <div key={step} className="flex flex-1 items-center last:flex-none">
              <div className="flex flex-col items-center text-center">
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-semibold transition-colors ${
                    isCompleted
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : isWaiting
                      ? 'border-violet-600 bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300'
                      : isCurrent
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-300 bg-white text-slate-400 dark:border-slate-700 dark:bg-slate-900'
                  }`}
                >
                  {isCompleted ? <Check className="h-4 w-4" /> : idx + 1}
                </div>
                <span
                  className={`mt-1.5 text-[11px] font-medium whitespace-nowrap ${
                    isCompleted
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : isCurrent
                      ? 'text-slate-900 font-semibold dark:text-white'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {step}
                </span>
              </div>
              {idx < JOB_CARD_STATUSES.length - 1 && (
                <div
                  className={`mx-2 h-0.5 flex-1 rounded ${
                    idx < currentIndex ? 'bg-emerald-500' : 'bg-slate-200 dark:bg-slate-700'
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
