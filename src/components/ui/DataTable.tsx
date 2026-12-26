import { useMemo, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { cn } from '../../utils/format';

export interface ColumnDef<T> {
  key: string;
  header: string;
  sortValue?: (row: T) => string | number;
  render: (row: T) => ReactNode;
  className?: string;
}

interface DataTableProps<T extends { id: string }> {
  rows: T[];
  columns: ColumnDef<T>[];
  searchPlaceholder?: string;
  searchFilter?: (row: T, query: string) => boolean;
  pageSize?: number;
  emptyState?: ReactNode;
  toolbarExtra?: ReactNode;
  onRowClick?: (row: T) => void;
}

export function DataTable<T extends { id: string }>({
  rows,
  columns,
  searchPlaceholder = 'Search records…',
  searchFilter,
  pageSize = 10,
  emptyState,
  toolbarExtra,
  onRowClick,
}: DataTableProps<T>) {
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || !searchFilter) return rows;
    return rows.filter((r) => searchFilter(r, q));
  }, [rows, query, searchFilter]);

  const sorted = useMemo(() => {
    if (!sortKey) return filtered;
    const col = columns.find((c) => c.key === sortKey);
    if (!col?.sortValue) return filtered;
    const valFn = col.sortValue;
    return [...filtered].sort((a, b) => {
      const va = valFn(a);
      const vb = valFn(b);
      if (typeof va === 'number' && typeof vb === 'number') {
        return sortDir === 'asc' ? va - vb : vb - va;
      }
      return sortDir === 'asc'
        ? String(va).localeCompare(String(vb))
        : String(vb).localeCompare(String(va));
    });
  }, [filtered, sortKey, sortDir, columns]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = sorted.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
    setPage(1);
  };

  return (
    <div className="overflow-hidden rounded-xl border border-[#E5E3EE] bg-white shadow-card dark:border-[#2C2F3D] dark:bg-[#1B1D26]">
      <div className="flex flex-col gap-3 border-b border-[#E5E3EE] p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-[#2C2F3D] no-print">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder={searchPlaceholder}
            className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-[#F8F7FC] pl-9 pr-3 text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:border-coral-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-coral-500/20 dark:border-[#2C2F3D] dark:bg-[#14151C] dark:text-white dark:focus:bg-[#181A22]"
          />
        </div>
        {toolbarExtra && <div className="flex flex-wrap items-center gap-2">{toolbarExtra}</div>}
      </div>

      {pageRows.length === 0 ? (
        <div className="p-6">
          {emptyState ?? (
            <div className="py-10 text-center text-sm text-charcoal-500 dark:text-charcoal-400">
              No matching records found.
            </div>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E5E3EE] bg-[#FAF9FD] dark:border-[#2C2F3D] dark:bg-[#151720]">
                {columns.map((col) => {
                  const sortable = Boolean(col.sortValue);
                  const isSorted = sortKey === col.key;
                  return (
                    <th
                      key={col.key}
                      className={cn(
                        'whitespace-nowrap px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-charcoal-500 dark:text-charcoal-400',
                        sortable && 'cursor-pointer select-none hover:text-charcoal-900 dark:hover:text-white',
                        col.className
                      )}
                      onClick={sortable ? () => toggleSort(col.key) : undefined}
                    >
                      <span className="inline-flex items-center gap-1">
                        {col.header}
                        {sortable && isSorted && (
                          sortDir === 'asc' ? <ArrowUp className="h-3 w-3 text-coral-500" /> : <ArrowDown className="h-3 w-3 text-coral-500" />
                        )}
                      </span>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEBF9] dark:divide-[#262836]">
              {pageRows.map((row) => (
                <tr
                  key={row.id}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={cn(
                    'transition-colors hover:bg-lilac-50/60 dark:hover:bg-charcoal-800/45',
                    onRowClick && 'cursor-pointer'
                  )}
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={cn('px-4 py-3 align-middle text-charcoal-800 dark:text-charcoal-100', col.className)}
                    >
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {sorted.length > pageSize && (
        <div className="flex items-center justify-between border-t border-[#E5E3EE] px-4 py-2.5 text-xs text-charcoal-500 dark:border-[#2C2F3D] dark:text-charcoal-400 no-print">
          <span>
            Showing {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, sorted.length)} of{' '}
            <strong className="font-semibold text-charcoal-800 dark:text-charcoal-100">{sorted.length}</strong>
          </span>
          <div className="flex items-center gap-1">
            <button
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#E5E3EE] hover:bg-charcoal-100 disabled:opacity-40 dark:border-[#2C2F3D] dark:hover:bg-charcoal-800"
              aria-label="Previous page"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="px-2 font-medium tabular-nums">
              {safePage} / {totalPages}
            </span>
            <button
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#E5E3EE] hover:bg-charcoal-100 disabled:opacity-40 dark:border-[#2C2F3D] dark:hover:bg-charcoal-800"
              aria-label="Next page"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
