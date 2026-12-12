import React, { useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Search } from 'lucide-react';
import { cn } from '../../utils/format';

export type SortDirection = 'asc' | 'desc';

interface SortHeaderProps {
  label: string;
  field: string;
  currentField: string;
  direction: SortDirection;
  onSort: (field: string) => void;
  align?: 'left' | 'right';
}

export const SortableHeader: React.FC<SortHeaderProps> = ({
  label,
  field,
  currentField,
  direction,
  onSort,
  align = 'left',
}) => {
  const isActive = currentField === field;
  return (
    <button
      type="button"
      onClick={() => onSort(field)}
      className={cn(
        'inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-ink transition-colors',
        align === 'right' && 'flex-row-reverse'
      )}
    >
      <span>{label}</span>
      {isActive ? (
        direction === 'asc' ? (
          <ArrowUp className="h-3 w-3 text-action" />
        ) : (
          <ArrowDown className="h-3 w-3 text-action" />
        )
      ) : (
        <ArrowUpDown className="h-3 w-3 text-muted" />
      )}
    </button>
  );
};

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

export const SearchInput: React.FC<SearchInputProps> = ({
  value,
  onChange,
  placeholder = 'Search by ID, supplier, UTR, PO…',
  className,
}) => (
  <div className={cn('relative', className)}>
    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="h-8 w-full rounded-xs border border-hairline bg-white pl-8 pr-3 text-sm text-ink placeholder:text-muted focus:border-action/30 focus:outline-none focus:ring-1 focus:ring-action"
    />
  </div>
);

export function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const escape = (cell: string | number) => {
    const raw = String(cell ?? '');
    // Neutralize CSV formula injection (CWE-1236) when opened in spreadsheets
    const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    if (safe.includes(',') || safe.includes('"') || safe.includes('\n')) {
      return `"${safe.replace(/"/g, '""')}"`;
    }
    return safe;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/** Client-side paging. A change in `resetKey` (filters, sort, period) returns to page 1. */
export function usePagination<T>(rows: T[], resetKey = '', size = 10) {
  const [state, setState] = useState({ page: 0, key: resetKey });
  if (state.key !== resetKey) setState({ page: 0, key: resetKey });

  const last = Math.max(0, Math.ceil(rows.length / size) - 1);
  const page = state.key === resetKey ? Math.min(state.page, last) : 0;
  const start = page * size;
  const button = 'h-10 rounded-full border border-hairline px-4 hover:bg-stone/50 disabled:opacity-40 disabled:hover:bg-transparent';

  return {
    pageRows: rows.slice(start, start + size),
    pager: (
      <nav aria-label="Table pages" className="flex items-center justify-between gap-3 border-t border-line py-3 text-sm">
        <span aria-live="polite" className="text-muted tabular-nums">
          {rows.length ? start + 1 : 0} to {Math.min(start + size, rows.length)} of {rows.length}
        </span>
        <span className="flex gap-2">
          <button type="button" className={button} disabled={page === 0} onClick={() => setState({ page: page - 1, key: resetKey })}>
            Previous
          </button>
          <button type="button" className={button} disabled={page === last} onClick={() => setState({ page: page + 1, key: resetKey })}>
            Next
          </button>
        </span>
      </nav>
    ),
  };
}
