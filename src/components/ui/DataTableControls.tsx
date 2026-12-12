import React from 'react';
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
        'inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 hover:text-slate-900 transition-colors',
        align === 'right' && 'flex-row-reverse'
      )}
    >
      <span>{label}</span>
      {isActive ? (
        direction === 'asc' ? (
          <ArrowUp className="h-3 w-3 text-blue-700" />
        ) : (
          <ArrowDown className="h-3 w-3 text-blue-700" />
        )
      ) : (
        <ArrowUpDown className="h-3 w-3 text-slate-400" />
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
    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="h-8 w-full rounded border border-slate-200 bg-white pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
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
