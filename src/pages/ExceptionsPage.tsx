import React, { useMemo, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { useFinOps } from '../store/finopsStore';
import { ExceptionSeverity, ExceptionStatus } from '../types/finops';
import { cn, formatDateTime, formatINR } from '../utils/format';
import { SearchInput, SortDirection, SortableHeader } from '../components/ui/DataTableControls';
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

  return (
    <div className="space-y-4">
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
            className="h-8 rounded border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-blue-600 focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="open">Open Exception</option>
            <option value="investigating">Investigating</option>
            <option value="pending_approval">Pending Approval</option>
            <option value="resolved">Verified & Resolved</option>
            <option value="rejected">Rejected</option>
          </select>

          <select
            aria-label="Filter by severity"
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value as 'all' | ExceptionSeverity)}
            className="h-8 rounded border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-blue-600 focus:outline-none"
          >
            <option value="all">All Severities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>

        <div className="text-xs text-slate-500">
          Showing <span className="font-mono font-semibold text-slate-800">{filtered.length}</span>{' '}
          exceptions
        </div>
      </div>

      <div className="overflow-hidden rounded border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50">
              <tr>
                <th className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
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
                <th className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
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
                <th className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Status
                </th>
                <th className="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Investigate
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((exc) => (
                <tr
                  key={exc.id}
                  onClick={() => navigate('investigations', { exceptionId: exc.id })}
                  className="cursor-pointer hover:bg-slate-50/90 transition-colors"
                >
                  <td className="px-4 py-3">
                    <div className="font-mono font-semibold text-blue-700">{exc.id}</div>
                    <div className="font-mono text-[10px] text-slate-400">
                      {formatDateTime(exc.detectedAt)}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{exc.supplierName}</div>
                    <div className="mt-0.5 text-[11px] text-slate-500 truncate max-w-[260px]">
                      {exc.title}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                      {exc.category}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <ExceptionSeverityBadge severity={exc.severity} />
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                    {formatINR(exc.discrepancyAmount)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">
                    <span
                      className={cn(
                        'font-semibold',
                        exc.agentConfidence >= 95
                          ? 'text-emerald-700'
                          : exc.agentConfidence >= 90
                          ? 'text-blue-700'
                          : 'text-amber-700'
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
                      className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <span>Open Dossier</span>
                      <ArrowUpRight className="h-3 w-3" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
