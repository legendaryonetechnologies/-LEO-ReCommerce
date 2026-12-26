import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { cn } from '../../utils/format';

export function Card({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'rounded-xl border border-[#E5E3EE] bg-white shadow-card dark:border-[#2C2F3D] dark:bg-[#1B1D26] print-card',
        className
      )}
    >
      {children}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
  badge,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  badge?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-xl font-bold tracking-tight text-charcoal-900 dark:text-white sm:text-2xl">
            {title}
          </h1>
          {badge}
        </div>
        {subtitle && (
          <p className="mt-0.5 text-sm text-charcoal-500 dark:text-charcoal-300">{subtitle}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 no-print">{actions}</div>}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-2xl',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal-950/60 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className={cn(
          'max-h-[90vh] w-full overflow-hidden rounded-2xl border border-[#E5E3EE] bg-white shadow-2xl dark:border-[#2C2F3D] dark:bg-[#1B1D26] flex flex-col',
          maxWidth
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-[#E5E3EE] px-5 py-4 dark:border-[#2C2F3D]">
          <div>
            <h2 className="text-base font-bold text-charcoal-900 dark:text-white">{title}</h2>
            {subtitle && (
              <p className="mt-0.5 text-xs text-charcoal-500 dark:text-charcoal-300">{subtitle}</p>
            )}
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-charcoal-400 transition-colors hover:bg-charcoal-100 hover:text-charcoal-700 dark:hover:bg-charcoal-800 dark:hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto p-5 scrollbar-thin">{children}</div>
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#D5D1E4] bg-lilac-50/40 px-6 py-12 text-center dark:border-[#35394A] dark:bg-[#181A22]/50">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-white text-lilac-600 shadow-sm dark:bg-charcoal-800 dark:text-lilac-300">
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-charcoal-900 dark:text-white">{title}</h3>
      <p className="mt-1 max-w-sm text-xs text-charcoal-500 dark:text-charcoal-400">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
