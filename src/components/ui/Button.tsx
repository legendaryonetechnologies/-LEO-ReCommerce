import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '../../utils/format';

type Variant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'lilac';
type Size = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  children: ReactNode;
}

const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-coral-500 text-white hover:bg-coral-600 focus-visible:ring-coral-400 shadow-sm disabled:bg-coral-300',
  secondary:
    'bg-charcoal-900 text-white hover:bg-charcoal-800 dark:bg-charcoal-100 dark:text-charcoal-900 dark:hover:bg-white focus-visible:ring-charcoal-400',
  lilac:
    'bg-lilac-100 text-lilac-900 hover:bg-lilac-200 dark:bg-lilac-500/20 dark:text-lilac-200 dark:hover:bg-lilac-500/30 border border-lilac-200 dark:border-lilac-500/30',
  outline:
    'bg-white text-charcoal-800 border border-charcoal-200 hover:bg-charcoal-50 dark:bg-charcoal-900 dark:text-charcoal-100 dark:border-charcoal-700 dark:hover:bg-charcoal-800',
  ghost:
    'bg-transparent text-charcoal-700 hover:bg-charcoal-100 dark:text-charcoal-300 dark:hover:bg-charcoal-800',
  danger:
    'bg-rose-600 text-white hover:bg-rose-700 focus-visible:ring-rose-400 shadow-sm',
};

const SIZES: Record<Size, string> = {
  sm: 'h-8 px-2.5 text-xs gap-1.5',
  md: 'h-9 px-3.5 text-sm gap-2',
  lg: 'h-10 px-4 text-sm gap-2',
};

export function Button({
  variant = 'outline',
  size = 'md',
  className,
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center whitespace-nowrap rounded-lg font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60',
        VARIANTS[variant],
        SIZES[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
