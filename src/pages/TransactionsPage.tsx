import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { useFinOps } from '../store/finopsStore';
import { MatchStatus } from '../types/finops';
import { formatDateShort, formatINR } from '../utils/format';
import {
  SearchInput,
  SortDirection,
  SortableHeader,
  downloadCsv,
} from '../components/ui/DataTableControls';
import { Badge, MatchStatusBadge } from '../components/ui/StatusBadge';
import { InspectedRecord, RecordDrawer } from '../components/ui/RecordDrawer';

type UnifiedRow = {
  key: string;
  type: 'Bank Txn' | 'Invoice' | 'Purchase Order';
  refId: string;
  secondaryRef: string;
  date: string;
  supplier: string;
  amount: number;
  status: MatchStatus;
  exceptionId?: string;
  raw: InspectedRecord;
};

export const TransactionsPage: React.FC = () => {
  const { bankTransactions, invoices, purchaseOrders, period, navigate } = useFinOps();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | UnifiedRow['type']>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | MatchStatus>('all');
  const [sortField, setSortField] = useState<string>('date');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [inspected, setInspected] = useState<InspectedRecord>(null);

  const matchesPeriod = (p: string) =>
    period === 'all' || period === 'Q3-FY27' || p === period;

  const rows = useMemo<UnifiedRow[]>(() => {
    const bankRows: UnifiedRow[] = bankTransactions
      .filter((t) => matchesPeriod(t.period))
      .map((t) => ({
        key: `bank-${t.id}`,
        type: 'Bank Txn',
        refId: t.utr,
        secondaryRef: `${t.id} · ${t.channel} · ${t.bankAccount}`,
        date: t.date,
        supplier: t.supplierName,
        amount: t.amount,
        status: t.status,
        exceptionId: t.exceptionId,
        raw: { kind: 'bank', record: t },
      }));

    const invRows: UnifiedRow[] = invoices
      .filter((i) => matchesPeriod(i.period))
      .map((i) => ({
        key: `inv-${i.id}`,
        type: 'Invoice',
        refId: i.invoiceNumber,
        secondaryRef: `GSTIN ${i.supplierGstin} · PO ${i.poNumber || '—'}`,
        date: i.date,
        supplier: i.supplierName,
        amount: i.totalAmount,
        status: i.status,
        exceptionId: i.exceptionId,
        raw: { kind: 'invoice', record: i },
      }));

    const poRows: UnifiedRow[] = purchaseOrders
      .filter((p) => matchesPeriod(p.period))
      .map((p) => ({
        key: `po-${p.id}`,
        type: 'Purchase Order',
        refId: p.poNumber,
        secondaryRef: `${p.grnNumber} · ${p.category}`,
        date: p.date,
        supplier: p.supplierName,
        amount: p.totalAmount,
        status: p.status,
        raw: { kind: 'po', record: p },
      }));

    return [...bankRows, ...invRows, ...poRows];
  }, [bankTransactions, invoices, purchaseOrders, period]);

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
    return rows
      .filter((r) => (typeFilter === 'all' ? true : r.type === typeFilter))
      .filter((r) => (statusFilter === 'all' ? true : r.status === statusFilter))
      .filter(
        (r) =>
          !q ||
          r.refId.toLowerCase().includes(q) ||
          r.secondaryRef.toLowerCase().includes(q) ||
          r.supplier.toLowerCase().includes(q)
      )
      .sort((a, b) => {
        const dir = sortDir === 'asc' ? 1 : -1;
        if (sortField === 'amount') return (a.amount - b.amount) * dir;
        if (sortField === 'supplier') return a.supplier.localeCompare(b.supplier) * dir;
        if (sortField === 'type') return a.type.localeCompare(b.type) * dir;
        return a.date.localeCompare(b.date) * dir;
      });
  }, [rows, typeFilter, statusFilter, search, sortField, sortDir]);

  const handleExport = () => {
    downloadCsv(
      `finops-ledger-${period}.csv`,
      ['Type', 'Reference', 'Metadata', 'Date', 'Supplier', 'Amount INR', 'Status'],
      filtered.map((r) => [
        r.type,
        r.refId,
        r.secondaryRef,
        r.date,
        r.supplier,
        r.amount,
        r.status,
      ])
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search UTR, invoice, PO, GSTIN, supplier…"
            className="w-full sm:w-72"
          />
          <select
            aria-label="Filter by record type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | UnifiedRow['type'])}
            className="h-8 rounded border border-slate-200 bg-white px-2.5 text-xs text-slate-700"
          >
            <option value="all">All Record Types</option>
            <option value="Bank Txn">Bank Transactions</option>
            <option value="Invoice">Supplier Invoices</option>
            <option value="Purchase Order">Purchase Orders</option>
          </select>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | MatchStatus)}
            className="h-8 rounded border border-slate-200 bg-white px-2.5 text-xs text-slate-700"
          >
            <option value="all">All Statuses</option>
            <option value="matched">Matched</option>
            <option value="partial">Partial Match</option>
            <option value="unmatched">Unmatched</option>
            <option value="duplicate">Potential Duplicate</option>
          </select>
        </div>

        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-1.5 rounded border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <Download className="h-3.5 w-3.5 text-slate-500" />
          <span>Export Ledger CSV</span>
        </button>
      </div>

      <div className="overflow-hidden rounded border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50">
              <tr>
                <th className="px-4 py-2.5">
                  <SortableHeader
                    label="Date"
                    field="date"
                    currentField={sortField}
                    direction={sortDir}
                    onSort={handleSort}
                  />
                </th>
                <th className="px-4 py-2.5">
                  <SortableHeader
                    label="Type"
                    field="type"
                    currentField={sortField}
                    direction={sortDir}
                    onSort={handleSort}
                  />
                </th>
                <th className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Reference ID
                </th>
                <th className="px-4 py-2.5">
                  <SortableHeader
                    label="Counterparty"
                    field="supplier"
                    currentField={sortField}
                    direction={sortDir}
                    onSort={handleSort}
                  />
                </th>
                <th className="px-4 py-2.5 text-right">
                  <SortableHeader
                    label="Amount"
                    field="amount"
                    currentField={sortField}
                    direction={sortDir}
                    onSort={handleSort}
                    align="right"
                  />
                </th>
                <th className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((row) => (
                <tr
                  key={row.key}
                  onClick={() => setInspected(row.raw)}
                  className="cursor-pointer hover:bg-slate-50/90 transition-colors"
                >
                  <td className="px-4 py-2.5 whitespace-nowrap font-mono text-[11px] text-slate-600">
                    {formatDateShort(row.date)}
                  </td>
                  <td className="px-4 py-2.5">
                    <Badge
                      variant={
                        row.type === 'Bank Txn'
                          ? 'blue'
                          : row.type === 'Invoice'
                          ? 'slate'
                          : 'slate'
                      }
                    >
                      {row.type}
                    </Badge>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="font-mono font-medium text-slate-900">{row.refId}</div>
                    <div className="text-[11px] text-slate-500 truncate max-w-[260px]">
                      {row.secondaryRef}
                    </div>
                  </td>
                  <td className="px-4 py-2.5 font-medium text-slate-900">{row.supplier}</td>
                  <td className="px-4 py-2.5 text-right font-mono font-medium text-slate-900 tabular-nums">
                    {formatINR(row.amount)}
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <MatchStatusBadge status={row.status} />
                      {row.exceptionId && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate('investigations', { exceptionId: row.exceptionId });
                          }}
                          className="font-mono text-[10px] font-semibold text-blue-700 hover:underline"
                        >
                          {row.exceptionId}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <RecordDrawer inspected={inspected} onClose={() => setInspected(null)} />
    </div>
  );
};
