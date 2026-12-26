import type { ReactNode } from 'react';
import { cn } from '../../utils/format';

type BadgeTone =
  | 'default'
  | 'coral'
  | 'lilac'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'neutral';

const TONES: Record<BadgeTone, string> = {
  default: 'bg-charcoal-100 text-charcoal-700 border-charcoal-200 dark:bg-charcoal-800 dark:text-charcoal-200 dark:border-charcoal-700',
  neutral: 'bg-charcoal-50 text-charcoal-600 border-charcoal-200 dark:bg-charcoal-800/70 dark:text-charcoal-300 dark:border-charcoal-700',
  coral: 'bg-coral-50 text-coral-700 border-coral-200 dark:bg-coral-500/15 dark:text-coral-300 dark:border-coral-500/30',
  lilac: 'bg-lilac-100 text-lilac-800 border-lilac-200 dark:bg-lilac-500/15 dark:text-lilac-300 dark:border-lilac-500/30',
  success: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  warning: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  danger: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
  info: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
};

export function Badge({
  children,
  tone = 'default',
  className,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-tight',
        TONES[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function statusTone(status: string): BadgeTone {
  const s = status.toLowerCase();
  if (s.includes('exception') || s.includes('reject') || s.includes('expired') || s.includes('exceeded') || s.includes('blocked') || s.includes('void') || s.includes('f -') || s.includes('damage')) {
    return 'danger';
  }
  if (s.includes('discrepancy') || s.includes('quarantine') || s.includes('pending') || s.includes('partial') || s.includes('reversed') || s.includes('fee') || s.includes('c -') || s.includes('d -')) {
    return 'warning';
  }
  if (s.includes('approved') || s.includes('posted') || s.includes('completed') || s.includes('sellable') || s.includes('eligible') || s.includes('a -')) {
    return 'success';
  }
  if (s.includes('inspected') || s.includes('refurbish') || s.includes('b -')) {
    return 'lilac';
  }
  if (s.includes('received') || s.includes('transit') || s.includes('fulfilled')) {
    return 'info';
  }
  return 'neutral';
}
