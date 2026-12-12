import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Download,
  FileText,
  Landmark,
  Play,
  ShoppingCart,
} from 'lucide-react';
import { useFinOps } from '../store/finopsStore';
import { MatchStatus } from '../types/finops';
import { cn, formatDateShort, formatINR } from '../utils/format';
import {
  SearchInput,
  SortDirection,
  SortableHeader,
  downloadCsv,
} from '../components/ui/DataTableControls';
import { MatchStatusBadge } from '../components/ui/StatusBadge';
import { InspectedRecord, RecordDrawer } from '../components/ui/RecordDrawer';

type ReconTab = 'bank' | 'invoices' | 'pos';

export const ReconciliationPage: React.FC = () => {
  const {
    period,
    bankTransactions,
    invoices,
    purchaseOrders,
    startReconciliation,
    isReconciling,
    navigate,
  } = useFinOps();

  const [activeTab, setActiveTab] = useState<ReconTab>('bank');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | MatchStatus>('all');
  const [sortField, setSortField] = useState<string>('date');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [inspected, setInspected] = useState<InspectedRecord>(null);

  const matchesPeriod = (p: string) =>
    period === 'all' || period === 'Q3-FY27' || p === period;

  const periodTxns = useMemo(
    () => bankTransactions.filter((t) => matchesPeriod(t.period)),
    [bankTransactions, period]
  );
  const periodInvoices = useMemo(
    () => invoices.filter((i) => matchesPeriod(i.period)),
    [invoices, period]
  );
  const periodPos = useMemo(
    () => purchaseOrders.filter((p) => matchesPeriod(p.period)),
    [purchaseOrders, period]
  );

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  };

  // Summary counts across active dataset
  const activeDatasetCounts = useMemo(() => {
    const list =
      activeTab === 'bank'
        ? periodTxns
        : activeTab === 'invoices'
        ? periodInvoices
        : periodPos;
    return {
      total: list.length,
      matched: list.filter((x) => x.status === 'matched').length,
      partial: list.filter((x) => x.status === 'partial').length,
      unmatched: list.filter((x) => x.status === 'unmatched').length,
      duplicate: list.filter((x) => x.status === 'duplicate').length,
    };
  }, [activeTab, periodTxns, periodInvoices, periodPos]);

  const filteredTxns = useMemo(() => {
    const q = search.trim().toLowerCase();
    return periodTxns
      .filter((t) => (statusFilter === 'all' ? true : t.status === statusFilter))
      .filter(
        (t) =>
          !q ||
          t.id.toLowerCase().includes(q) ||
          t.utr.toLowerCase().includes(q) ||
          t.supplierName.toLowerCase().includes(q) ||
          t.narration.toLowerCase().includes(q)
      )
      .sort((a, b) => {
        const dir = sortDir === 'asc' ? 1 : -1;
        if (sortField === 'amount') return (a.amount - b.amount) * dir;
        if (sortField === 'diff') {
          const dA = a.amount - a.matchedAmount;
          const dB = b.amount - b.matchedAmount;
          return (dA - dB) * dir;
        }
        if (sortField === 'supplier') return a.supplierName.localeCompare(b.supplierName) * dir;
        if (sortField === 'status') return a.status.localeCompare(b.status) * dir;
        return a.date.localeCompare(b.date) * dir;
      });
  }, [periodTxns, search, statusFilter, sortField, sortDir]);

  const filteredInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return periodInvoices
      .filter((i) => (statusFilter === 'all' ? true : i.status === statusFilter))
      .filter(
        (i) =>
          !q ||
          i.invoiceNumber.toLowerCase().includes(q) ||
          i.supplierName.toLowerCase().includes(q) ||
          (i.poNumber || '').toLowerCase().includes(q) ||
          i.supplierGstin.toLowerCase().includes(q)
      )
      .sort((a, b) => {
        const dir = sortDir === 'asc' ? 1 : -1;
        if (sortField === 'amount') return (a.totalAmount - b.totalAmount) * dir;
        if (sortField === 'supplier') return a.supplierName.localeCompare(b.supplierName) * dir;
        if (sortField === 'status') return a.status.localeCompare(b.status) * dir;
        return a.date.localeCompare(b.date) * dir;
      });
  }, [periodInvoices, search, statusFilter, sortField, sortDir]);

  const filteredPos = useMemo(() => {
    const q = search.trim().toLowerCase();
    return periodPos
      .filter((p) => (statusFilter === 'all' ? true : p.status === statusFilter))
      .filter(
        (p) =>
          !q ||
          p.poNumber.toLowerCase().includes(q) ||
          p.supplierName.toLowerCase().includes(q) ||
          p.grnNumber.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
      )
      .sort((a, b) => {
        const dir = sortDir === 'asc' ? 1 : -1;
        if (sortField === 'amount') return (a.totalAmount - b.totalAmount) * dir;
        if (sortField === 'supplier') return a.supplierName.localeCompare(b.supplierName) * dir;
        if (sortField === 'status') return a.status.localeCompare(b.status) * dir;
        return a.date.localeCompare(b.date) * dir;
      });
  }, [periodPos, search, statusFilter, sortField, sortDir]);

  const handleExport = () => {
    if (activeTab === 'bank') {
      downloadCsv(
        `finops-bank-reconciliation-${period}.csv`,
        ['Txn ID', 'UTR', 'Date', 'Supplier', 'Channel', 'Amount INR', 'Matched INR', 'Status'],
        filteredTxns.map((t) => [
          t.id,
          t.utr,
          t.date,
          t.supplierName,
          t.channel,
          t.amount,
          t.matchedAmount,
          t.status,
        ])
      );
    } else if (activeTab === 'invoices') {
      downloadCsv(
        `finops-invoices-reconciliation-${period}.csv`,
        ['Invoice No', 'Date', 'Supplier', 'GSTIN', 'PO No', 'Total INR', 'TDS INR', 'Status'],
        filteredInvoices.map((i) => [
          i.invoiceNumber,
          i.date,
          i.supplierName,
          i.supplierGstin,
          i.poNumber || '',
          i.totalAmount,
          i.tdsApplicable,
          i.status,
        ])
      );
    } else {
      downloadCsv(
        `finops-po-reconciliation-${period}.csv`,
        ['PO No', 'Date', 'Supplier', 'GRN', 'Ordered Qty', 'Received Qty', 'Total INR', 'Status'],
        filteredPos.map((p) => [
          p.poNumber,
          p.date,
          p.supplierName,
          p.grnNumber,
          p.orderedQty,
          p.receivedQty,
          p.totalAmount,
          p.status,
        ])
      );
    }
  };

  return (
    <div className="space-y-4">
      {/* Workspace Action & Status Strip */}
      <div className="flex flex-col gap-3 rounded border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('bank')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold border transition-colors',
              activeTab === 'bank'
                ? 'border-blue-700 bg-blue-50 text-blue-800'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            )}
          >
            <Landmark className="h-3.5 w-3.5" />
            <span>Bank Transactions</span>
            <span className="font-mono text-[11px] opacity-80">({periodTxns.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('invoices')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold border transition-colors',
              activeTab === 'invoices'
                ? 'border-blue-700 bg-blue-50 text-blue-800'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            )}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Supplier Invoices</span>
            <span className="font-mono text-[11px] opacity-80">({periodInvoices.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('pos')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold border transition-colors',
              activeTab === 'pos'
                ? 'border-blue-700 bg-blue-50 text-blue-800'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            )}
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            <span>Purchase Orders</span>
            <span className="font-mono text-[11px] opacity-80">({periodPos.length})</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex items-center gap-1.5 rounded border border-slate-200 bg-slate-50 px-2.5 py-1">
            <span className="h-2 w-2 rounded-full bg-emerald-600" />
            <span className="text-slate-600">Matched:</span>
            <span className="font-mono font-semibold text-slate-900">
              {activeDatasetCounts.matched}
            </span>
          </div>
          <div className="flex items-center gap-1.5 rounded border border-slate-200 bg-slate-50 px-2.5 py-1">
            <span className="h-2 w-2 rounded-full bg-amber-500" />
            <span className="text-slate-600">Partial:</span>
            <span className="font-mono font-semibold text-slate-900">
              {activeDatasetCounts.partial}
            </span>
          </div>
          <div className="flex items-center gap-1.5 rounded border border-slate-200 bg-slate-50 px-2.5 py-1">
            <span className="h-2 w-2 rounded-full bg-red-600" />
            <span className="text-slate-600">Unmatched/Dup:</span>
            <span className="font-mono font-semibold text-slate-900">
              {activeDatasetCounts.unmatched + activeDatasetCounts.duplicate}
            </span>
          </div>

          <button
            type="button"
            disabled={isReconciling}
            onClick={startReconciliation}
            className={cn(
              'inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold text-white',
              isReconciling ? 'bg-blue-400 cursor-not-allowed' : 'bg-blue-700 hover:bg-blue-800'
            )}
          >
            <Play className="h-3 w-3" />
            <span>{isReconciling ? 'Running…' : 'Start Reconciliation'}</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Filter by UTR, Invoice ID, PO number, or supplier name…"
            className="w-full sm:w-80"
          />

          <div className="flex items-center gap-1 rounded border border-slate-200 bg-white p-0.5 text-xs">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'matched', label: 'Matched' },
                { id: 'partial', label: 'Partial' },
                { id: 'unmatched', label: 'Unmatched' },
                { id: 'duplicate', label: 'Duplicate' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className={cn(
                  'rounded px-2 py-1 text-[11px] font-medium transition-colors',
                  statusFilter === opt.id
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-1.5 rounded border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <Download className="h-3.5 w-3.5 text-slate-500" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* Tables */}
      <div className="overflow-hidden rounded border border-slate-200 bg-white">
        {activeTab === 'bank' && (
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
                  <th className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Reference / UTR
                  </th>
                  <th className="px-4 py-2.5">
                    <SortableHeader
                      label="Supplier / Counterparty"
                      field="supplier"
                      currentField={sortField}
                      direction={sortDir}
                      onSort={handleSort}
                    />
                  </th>
                  <th className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Linked Docs
                  </th>
                  <th className="px-4 py-2.5 text-right">
                    <SortableHeader
                      label="Bank Debit"
                      field="amount"
                      currentField={sortField}
                      direction={sortDir}
                      onSort={handleSort}
                      align="right"
                    />
                  </th>
                  <th className="px-4 py-2.5 text-right">
                    <SortableHeader
                      label="Difference"
                      field="diff"
                      currentField={sortField}
                      direction={sortDir}
                      onSort={handleSort}
                      align="right"
                    />
                  </th>
                  <th className="px-4 py-2.5">
                    <SortableHeader
                      label="Matching Status"
                      field="status"
                      currentField={sortField}
                      direction={sortDir}
                      onSort={handleSort}
                    />
                  </th>
                  <th className="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTxns.map((txn) => {
                  const linkedInvs = invoices.filter((i) => txn.linkedInvoiceIds.includes(i.id));
                  const activeLinkedInvs = linkedInvs.filter((i) => i.status !== 'duplicate');
                  const linkedInvSum = activeLinkedInvs.reduce((s, i) => s + i.totalAmount, 0);
                  const diff =
                    txn.status === 'matched'
                      ? 0
                      : activeLinkedInvs.length > 0
                      ? txn.amount - linkedInvSum
                      : txn.amount;

                  return (
                    <tr
                      key={txn.id}
                      onClick={() => setInspected({ kind: 'bank', record: txn })}
                      className="cursor-pointer hover:bg-slate-50/90 transition-colors"
                    >
                      <td className="px-4 py-2.5 whitespace-nowrap font-mono text-[11px] text-slate-600">
                        {formatDateShort(txn.date)}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-mono font-medium text-slate-900">{txn.utr}</div>
                        <div className="text-[11px] text-slate-500">
                          {txn.id} · {txn.channel} · {txn.bankAccount}
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-slate-900">{txn.supplierName}</div>
                        <div className="truncate max-w-[230px] font-mono text-[10px] text-slate-400">
                          {txn.narration}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[11px] text-slate-700">
                        {linkedInvs.length > 0
                          ? linkedInvs.map((i) => i.invoiceNumber).join(', ')
                          : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-medium text-slate-900 tabular-nums">
                        {formatINR(txn.amount)}
                      </td>
                      <td
                        className={cn(
                          'px-4 py-2.5 text-right font-mono tabular-nums font-medium',
                          diff === 0
                            ? 'text-slate-400'
                            : txn.status === 'duplicate'
                            ? 'text-red-700'
                            : 'text-amber-700'
                        )}
                      >
                        {diff === 0 ? '₹0.00' : formatINR(diff)}
                      </td>
                      <td className="px-4 py-2.5">
                        <MatchStatusBadge status={txn.status} />
                      </td>
                      <td
                        className="px-4 py-2.5 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {txn.exceptionId ? (
                          <button
                            type="button"
                            onClick={() =>
                              navigate('investigations', { exceptionId: txn.exceptionId })
                            }
                            className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-medium text-blue-800 hover:bg-blue-100"
                          >
                            <span>Investigate</span>
                            <ArrowUpRight className="h-3 w-3" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setInspected({ kind: 'bank', record: txn })}
                            className="text-[11px] font-medium text-slate-600 hover:text-slate-900"
                          >
                            Details
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {filteredTxns.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-xs text-slate-500">
                      No bank transactions match your current filter criteria.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'invoices' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="px-4 py-2.5">
                    <SortableHeader
                      label="Invoice Date"
                      field="date"
                      currentField={sortField}
                      direction={sortDir}
                      onSort={handleSort}
                    />
                  </th>
                  <th className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Invoice & GSTIN
                  </th>
                  <th className="px-4 py-2.5">
                    <SortableHeader
                      label="Supplier"
                      field="supplier"
                      currentField={sortField}
                      direction={sortDir}
                      onSort={handleSort}
                    />
                  </th>
                  <th className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    PO Ref
                  </th>
                  <th className="px-4 py-2.5 text-right">
                    <SortableHeader
                      label="Invoice Total"
                      field="amount"
                      currentField={sortField}
                      direction={sortDir}
                      onSort={handleSort}
                      align="right"
                    />
                  </th>
                  <th className="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Bank Paid Variance
                  </th>
                  <th className="px-4 py-2.5">
                    <SortableHeader
                      label="Matching Status"
                      field="status"
                      currentField={sortField}
                      direction={sortDir}
                      onSort={handleSort}
                    />
                  </th>
                  <th className="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredInvoices.map((inv) => {
                  const paidSum = bankTransactions
                    .filter((t) => inv.linkedBankTxnIds.includes(t.id))
                    .reduce((s, t) => s + t.amount, 0);
                  const diff = inv.status === 'matched' ? 0 : inv.totalAmount - paidSum;

                  return (
                    <tr
                      key={inv.id}
                      onClick={() => setInspected({ kind: 'invoice', record: inv })}
                      className="cursor-pointer hover:bg-slate-50/90 transition-colors"
                    >
                      <td className="px-4 py-2.5 whitespace-nowrap font-mono text-[11px] text-slate-600">
                        {formatDateShort(inv.date)}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-mono font-medium text-slate-900">
                          {inv.invoiceNumber}
                        </div>
                        <div className="font-mono text-[10px] text-slate-400">
                          {inv.supplierGstin} · HSN {inv.hsnSac}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 font-medium text-slate-900">
                        {inv.supplierName}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[11px] text-slate-700">
                        {inv.poNumber || '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-medium text-slate-900 tabular-nums">
                        {formatINR(inv.totalAmount)}
                      </td>
                      <td
                        className={cn(
                          'px-4 py-2.5 text-right font-mono tabular-nums font-medium',
                          diff === 0 ? 'text-slate-400' : 'text-amber-700'
                        )}
                      >
                        {diff === 0 ? '₹0.00' : formatINR(diff)}
                      </td>
                      <td className="px-4 py-2.5">
                        <MatchStatusBadge status={inv.status} />
                      </td>
                      <td
                        className="px-4 py-2.5 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {inv.exceptionId ? (
                          <button
                            type="button"
                            onClick={() =>
                              navigate('investigations', { exceptionId: inv.exceptionId })
                            }
                            className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-medium text-blue-800 hover:bg-blue-100"
                          >
                            <span>Investigate</span>
                            <ArrowUpRight className="h-3 w-3" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setInspected({ kind: 'invoice', record: inv })}
                            className="text-[11px] font-medium text-slate-600 hover:text-slate-900"
                          >
                            Details
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'pos' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="px-4 py-2.5">
                    <SortableHeader
                      label="PO Date"
                      field="date"
                      currentField={sortField}
                      direction={sortDir}
                      onSort={handleSort}
                    />
                  </th>
                  <th className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    PO & GRN Ref
                  </th>
                  <th className="px-4 py-2.5">
                    <SortableHeader
                      label="Supplier & Category"
                      field="supplier"
                      currentField={sortField}
                      direction={sortDir}
                      onSort={handleSort}
                    />
                  </th>
                  <th className="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Qty (Ord / Rec)
                  </th>
                  <th className="px-4 py-2.5 text-right">
                    <SortableHeader
                      label="PO Value"
                      field="amount"
                      currentField={sortField}
                      direction={sortDir}
                      onSort={handleSort}
                      align="right"
                    />
                  </th>
                  <th className="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Billed Variance
                  </th>
                  <th className="px-4 py-2.5">
                    <SortableHeader
                      label="Matching Status"
                      field="status"
                      currentField={sortField}
                      direction={sortDir}
                      onSort={handleSort}
                    />
                  </th>
                  <th className="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPos.map((po) => {
                  const linkedInvs = invoices.filter((i) => po.linkedInvoiceIds.includes(i.id));
                  const activeLinkedInvs = linkedInvs.filter((i) => i.status !== 'duplicate');
                  const billedSum = activeLinkedInvs.reduce((s, i) => s + i.totalAmount, 0);
                  const diff =
                    po.status === 'matched' ? 0 : billedSum - po.totalAmount;
                  const linkedExcId = linkedInvs.find((i) => i.exceptionId)?.exceptionId;

                  return (
                    <tr
                      key={po.id}
                      onClick={() => setInspected({ kind: 'po', record: po })}
                      className="cursor-pointer hover:bg-slate-50/90 transition-colors"
                    >
                      <td className="px-4 py-2.5 whitespace-nowrap font-mono text-[11px] text-slate-600">
                        {formatDateShort(po.date)}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-mono font-medium text-slate-900">{po.poNumber}</div>
                        <div className="font-mono text-[10px] text-slate-400">{po.grnNumber}</div>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-slate-900">{po.supplierName}</div>
                        <div className="text-[11px] text-slate-500">{po.category}</div>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700">
                        <span
                          className={
                            po.receivedQty < po.orderedQty ? 'font-semibold text-amber-700' : ''
                          }
                        >
                          {po.orderedQty} / {po.receivedQty}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-medium text-slate-900 tabular-nums">
                        {formatINR(po.totalAmount)}
                      </td>
                      <td
                        className={cn(
                          'px-4 py-2.5 text-right font-mono tabular-nums font-medium',
                          Math.abs(diff) < 1 ? 'text-slate-400' : 'text-red-700'
                        )}
                      >
                        {Math.abs(diff) < 1 ? '₹0.00' : formatINR(diff)}
                      </td>
                      <td className="px-4 py-2.5">
                        <MatchStatusBadge status={po.status} />
                      </td>
                      <td
                        className="px-4 py-2.5 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {linkedExcId ? (
                          <button
                            type="button"
                            onClick={() =>
                              navigate('investigations', { exceptionId: linkedExcId })
                            }
                            className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-medium text-blue-800 hover:bg-blue-100"
                          >
                            <span>Investigate</span>
                            <ArrowUpRight className="h-3 w-3" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setInspected({ kind: 'po', record: po })}
                            className="text-[11px] font-medium text-slate-600 hover:text-slate-900"
                          >
                            Details
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <RecordDrawer inspected={inspected} onClose={() => setInspected(null)} />
    </div>
  );
};
