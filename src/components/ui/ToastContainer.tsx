import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

export function ToastContainer() {
  const { toasts, dismissToast } = useAppStore();
  if (!toasts.length) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[60] flex max-w-sm flex-col gap-2 no-print">
      {toasts.map((t) => {
        const icon =
          t.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          ) : t.type === 'error' ? (
            <XCircle className="h-4 w-4 text-rose-500" />
          ) : t.type === 'warning' ? (
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          ) : (
            <Info className="h-4 w-4 text-lilac-500" />
          );
        return (
          <div
            key={t.id}
            className="flex items-start gap-2.5 rounded-xl border border-[#E5E3EE] bg-white px-3.5 py-3 shadow-panel dark:border-[#2C2F3D] dark:bg-[#1B1D26]"
          >
            <div className="mt-0.5 shrink-0">{icon}</div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-charcoal-900 dark:text-white">{t.title}</div>
              {t.message && (
                <div className="mt-0.5 text-xs text-charcoal-500 dark:text-charcoal-300">{t.message}</div>
              )}
            </div>
            <button
              onClick={() => dismissToast(t.id)}
              className="rounded p-0.5 text-charcoal-400 hover:bg-charcoal-100 hover:text-charcoal-700 dark:hover:bg-charcoal-800"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
