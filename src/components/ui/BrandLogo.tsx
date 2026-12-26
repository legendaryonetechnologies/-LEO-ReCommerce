import { useState } from 'react';
import { cn } from '../../utils/format';

interface BrandLogoProps {
  collapsed?: boolean;
  darkBg?: boolean;
  className?: string;
}

export function BrandLogo({ collapsed = false, darkBg = true, className }: BrandLogoProps) {
  const [imgError, setImgError] = useState(false);

  return (
    <div className={cn('flex items-center gap-2.5 select-none', className)}>
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white/95 p-1 shadow-sm ring-1 ring-black/5">
        {!imgError ? (
          <img
            src="/logo.png"
            alt="Legendary One logo"
            className="h-full w-full object-contain"
            onError={() => setImgError(true)}
          />
        ) : (
          <span className="text-xs font-extrabold tracking-tight text-charcoal-900">LO</span>
        )}
      </div>
      {!collapsed && (
        <div className="min-w-0 leading-tight">
          <div
            className={cn(
              'truncate text-sm font-bold tracking-tight',
              darkBg ? 'text-white' : 'text-charcoal-900 dark:text-white'
            )}
          >
            LEO ReCommerce
          </div>
          <div
            className={cn(
              'truncate text-[10px] font-medium tracking-wide uppercase',
              darkBg ? 'text-lilac-300/80' : 'text-charcoal-500 dark:text-charcoal-300'
            )}
          >
            Returns &amp; RMA Ops
          </div>
        </div>
      )}
    </div>
  );
}
