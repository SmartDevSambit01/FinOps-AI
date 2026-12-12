import React, { useMemo, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { useFinOps } from '../store/finopsStore';
import { ExceptionSeverity, ExceptionStatus } from '../types/finops';
import { cn, formatDateTime, formatINR } from '../utils/format';
import { SearchInput, SortDirection, SortableHeader, usePagination } from '../components/ui/DataTableControls';
import {
  ExceptionSeverityBadge,
  ExceptionStatusBadge,
} from '../components/ui/StatusBadge';

export const ExceptionsPage: React.FC = () => {
  const { exceptions, period, navigate } = useFinOps();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ExceptionStatus>('all');
  const [severityFilter, setSeverityFilter] = useState<'all' | ExceptionSeverity>('all');
  const [sortField, setSortField] = useState<string>('detectedAt');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('desc');
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return exceptions
      .filter((e) => period === 'all' || period === 'Q3-FY27' || e.period === period)
      .filter((e) => (statusFilter === 'all' ? true : e.status === statusFilter))
      .filter((e) => (severityFilter === 'all' ? true : e.severity === severityFilter))
      .filter(
        (e) =>
          !q ||
          e.id.toLowerCase().includes(q) ||
          e.title.toLowerCase().includes(q) ||
          e.supplierName.toLowerCase().includes(q) ||
          (e.invoiceNumber || '').toLowerCase().includes(q) ||
          (e.poNumber || '').toLowerCase().includes(q)
      )
      .sort((a, b) => {
        const dir = sortDir === 'asc' ? 1 : -1;
        if (sortField === 'amount') return (a.discrepancyAmount - b.discrepancyAmount) * dir;
        if (sortField === 'confidence') return (a.agentConfidence - b.agentConfidence) * dir;
        if (sortField === 'supplier') return a.supplierName.localeCompare(b.supplierName) * dir;
        return a.detectedAt.localeCompare(b.detectedAt) * dir;
      });
  }, [exceptions, period, statusFilter, severityFilter, search, sortField, sortDir]);

  const exceptionPage = usePagination(filtered, [search, statusFilter, severityFilter, sortField, sortDir, period].join());
  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search EXC ID, supplier, invoice, PO…"
            className="w-full sm:w-72"
          />

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | ExceptionStatus)}
            className="h-8 rounded-xs border border-hairline bg-white px-2.5 text-sm text-soft focus:border-action/30 focus:outline-none"
          >
            <option value="all">All statuses</option>
            <option value="open">Open</option>
            <option value="investigating">Investigating</option>
            <option value="pending_approval">Waiting for approval</option>
            <option value="resolved">Verified & Resolved</option>
            <option value="rejected">Rejected</option>
          </select>

          <select
            aria-label="Filter by severity"
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value as 'all' | ExceptionSeverity)}
            className="h-8 rounded-xs border border-hairline bg-white px-2.5 text-sm text-soft focus:border-action/30 focus:outline-none"
          >
            <option value="all">All severities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>

        <div className="text-sm text-muted">
          Showing <span className="font-mono font-medium text-ink">{filtered.length}</span>{' '}
          exceptions
        </div>
      </div>

      <div className="border-t border-ink">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-hairline">
              <tr>
                <th className="px-4 py-2.5 text-xs font-medium text-muted">
                  Exception ID
                </th>
                <th className="px-4 py-2.5">
                  <SortableHeader
                    label="Supplier & Reference"
                    field="supplier"
                    currentField={sortField}
                    direction={sortDir}
                    onSort={handleSort}
                  />
                </th>
                <th className="px-4 py-2.5 text-xs font-medium text-muted">
                  Category
                </th>
                <th className="px-4 py-2.5">Severity</th>
                <th className="px-4 py-2.5 text-right">
                  <SortableHeader
                    label="Discrepancy"
                    field="amount"
                    currentField={sortField}
                    direction={sortDir}
                    onSort={handleSort}
                    align="right"
                  />
                </th>
                <th className="px-4 py-2.5 text-right">
                  <SortableHeader
                    label="Confidence"
                    field="confidence"
                    currentField={sortField}
                    direction={sortDir}
                    onSort={handleSort}
                    align="right"
                  />
                </th>
                <th className="px-4 py-2.5 text-xs font-medium text-muted">
                  Status
                </th>
                <th className="px-4 py-2.5 text-right text-xs font-medium text-muted">
                  Investigate
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {exceptionPage.pageRows.map((exc) => (
                <tr
                  key={exc.id}
                  onClick={() => navigate('investigations', { exceptionId: exc.id })}
                  className="cursor-pointer hover:bg-stone/40 transition-colors"
                >
                  <td className="px-4 py-3">
                    <div className="font-mono font-medium text-action">{exc.id}</div>
                    <div className="font-mono text-xs text-muted">
                      {formatDateTime(exc.detectedAt)}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-ink">{exc.supplierName}</div>
                    <div className="mt-0.5 text-xs text-muted truncate max-w-[260px]">
                      {exc.title}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full border border-coral px-2.5 py-0.5 text-xs text-ink">
                      {exc.category}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <ExceptionSeverityBadge severity={exc.severity} />
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-medium text-ink tabular-nums">
                    {formatINR(exc.discrepancyAmount)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">
                    <span
                      className={cn(
                        'font-medium',
                        exc.agentConfidence >= 95
                          ? 'text-good'
                          : exc.agentConfidence >= 90
                          ? 'text-action'
                          : 'text-warn'
                      )}
                    >
                      {exc.agentConfidence}%
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <ExceptionStatusBadge status={exc.status} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate('investigations', { exceptionId: exc.id });
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-hairline bg-white px-2.5 py-1 text-xs font-medium text-soft hover:bg-stone/40"
                    >
                      <span>View</span>
                      <ArrowUpRight className="h-3 w-3" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {exceptionPage.pager}
      </div>
    </div>
  );
};
