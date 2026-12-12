import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Download,
  FileText,
  Landmark,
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
  usePagination,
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

  const txnPage = usePagination(filteredTxns, [search, statusFilter, sortField, sortDir, period].join());
  const invoicePage = usePagination(filteredInvoices, [search, statusFilter, sortField, sortDir, period].join());
  const poPage = usePagination(filteredPos, [search, statusFilter, sortField, sortDir, period].join());
  return (
    <div className="space-y-8">
      {/* Workspace Action & Status Strip */}
      <div className="flex flex-col gap-3 border-t border-ink pt-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('bank')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium border transition-colors',
              activeTab === 'bank'
                ? 'border-primary bg-wash text-action'
                : 'border-hairline bg-white text-soft hover:bg-stone/40'
            )}
          >
            <Landmark className="h-3.5 w-3.5" />
            <span>Bank transactions</span>
            <span className="font-mono text-xs opacity-80">({periodTxns.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('invoices')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium border transition-colors',
              activeTab === 'invoices'
                ? 'border-primary bg-wash text-action'
                : 'border-hairline bg-white text-soft hover:bg-stone/40'
            )}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Supplier invoices</span>
            <span className="font-mono text-xs opacity-80">({periodInvoices.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('pos')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium border transition-colors',
              activeTab === 'pos'
                ? 'border-primary bg-wash text-action'
                : 'border-hairline bg-white text-soft hover:bg-stone/40'
            )}
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            <span>Purchase orders</span>
            <span className="font-mono text-xs opacity-80">({periodPos.length})</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-sm">
          <div className="flex items-center gap-1.5 rounded border border-hairline bg-stone/40 px-2.5 py-1">
            <span className="h-2 w-2 rounded-full bg-good" />
            <span className="text-soft">Matched:</span>
            <span className="font-mono font-medium text-ink">
              {activeDatasetCounts.matched}
            </span>
          </div>
          <div className="flex items-center gap-1.5 rounded border border-hairline bg-stone/40 px-2.5 py-1">
            <span className="h-2 w-2 rounded-full bg-warn" />
            <span className="text-soft">Partial:</span>
            <span className="font-mono font-medium text-ink">
              {activeDatasetCounts.partial}
            </span>
          </div>
          <div className="flex items-center gap-1.5 rounded border border-hairline bg-stone/40 px-2.5 py-1">
            <span className="h-2 w-2 rounded-full bg-bad" />
            <span className="text-soft">Unmatched or duplicate:</span>
            <span className="font-mono font-medium text-ink">
              {activeDatasetCounts.unmatched + activeDatasetCounts.duplicate}
            </span>
          </div>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Filter by UTR, invoice, PO or supplier…"
            className="w-full sm:w-80"
          />

          <div className="flex items-center gap-1 rounded border border-hairline bg-white p-0.5 text-sm">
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
                  'rounded px-2 py-1 text-xs font-medium transition-colors',
                  statusFilter === opt.id
                    ? 'bg-primary text-white'
                    : 'text-soft hover:bg-stone'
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
          className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-white px-3 py-1.5 text-sm font-medium text-soft hover:bg-stone/40"
        >
          <Download className="h-3.5 w-3.5 text-muted" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* Tables */}
      <div className="border-t border-ink">
        {activeTab === 'bank' && (
          <>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-hairline">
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
                  <th className="px-4 py-2.5 text-xs font-medium text-muted">
                    Reference / UTR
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
                  <th className="px-4 py-2.5 text-xs font-medium text-muted">
                    Linked documents
                  </th>
                  <th className="px-4 py-2.5 text-right">
                    <SortableHeader
                      label="Bank debit"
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
                      label="Status"
                      field="status"
                      currentField={sortField}
                      direction={sortDir}
                      onSort={handleSort}
                    />
                  </th>
                  <th className="px-4 py-2.5 text-right text-xs font-medium text-muted">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {txnPage.pageRows.map((txn) => {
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
                      className="cursor-pointer hover:bg-stone/40 transition-colors"
                    >
                      <td className="px-4 py-2.5 whitespace-nowrap font-mono text-xs text-soft">
                        {formatDateShort(txn.date)}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-mono font-medium text-ink">{txn.utr}</div>
                        <div className="text-xs text-muted">
                          {txn.id} · {txn.channel} · {txn.bankAccount}
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-ink">{txn.supplierName}</div>
                        <div className="truncate max-w-[230px] font-mono text-xs text-muted">
                          {txn.narration}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs text-soft">
                        {linkedInvs.length > 0
                          ? linkedInvs.map((i) => i.invoiceNumber).join(', ')
                          : '-'}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-medium text-ink tabular-nums">
                        {formatINR(txn.amount)}
                      </td>
                      <td
                        className={cn(
                          'px-4 py-2.5 text-right font-mono tabular-nums font-medium',
                          diff === 0
                            ? 'text-muted'
                            : txn.status === 'duplicate'
                            ? 'text-bad'
                            : 'text-warn'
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
                            className="inline-flex items-center gap-1 rounded-full border border-action/30 bg-wash px-2 py-1 text-xs font-medium text-action hover:bg-line"
                          >
                            <span>Investigate</span>
                            <ArrowUpRight className="h-3 w-3" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setInspected({ kind: 'bank', record: txn })}
                            className="text-xs font-medium text-soft hover:text-ink"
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
                    <td colSpan={8} className="px-4 py-8 text-center text-sm text-muted">
                      No bank transactions match your current filter criteria.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {txnPage.pager}
          </>
        )}

        {activeTab === 'invoices' && (
          <>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-hairline">
                <tr>
                  <th className="px-4 py-2.5">
                    <SortableHeader
                      label="Invoice date"
                      field="date"
                      currentField={sortField}
                      direction={sortDir}
                      onSort={handleSort}
                    />
                  </th>
                  <th className="px-4 py-2.5 text-xs font-medium text-muted">
                    Invoice and GSTIN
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
                  <th className="px-4 py-2.5 text-xs font-medium text-muted">
                    PO ref
                  </th>
                  <th className="px-4 py-2.5 text-right">
                    <SortableHeader
                      label="Invoice total"
                      field="amount"
                      currentField={sortField}
                      direction={sortDir}
                      onSort={handleSort}
                      align="right"
                    />
                  </th>
                  <th className="px-4 py-2.5 text-right text-xs font-medium text-muted">
                    Unpaid difference
                  </th>
                  <th className="px-4 py-2.5">
                    <SortableHeader
                      label="Status"
                      field="status"
                      currentField={sortField}
                      direction={sortDir}
                      onSort={handleSort}
                    />
                  </th>
                  <th className="px-4 py-2.5 text-right text-xs font-medium text-muted">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {invoicePage.pageRows.map((inv) => {
                  const paidSum = bankTransactions
                    .filter((t) => inv.linkedBankTxnIds.includes(t.id))
                    .reduce((s, t) => s + t.amount, 0);
                  const diff = inv.status === 'matched' ? 0 : inv.totalAmount - paidSum;

                  return (
                    <tr
                      key={inv.id}
                      onClick={() => setInspected({ kind: 'invoice', record: inv })}
                      className="cursor-pointer hover:bg-stone/40 transition-colors"
                    >
                      <td className="px-4 py-2.5 whitespace-nowrap font-mono text-xs text-soft">
                        {formatDateShort(inv.date)}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-mono font-medium text-ink">
                          {inv.invoiceNumber}
                        </div>
                        <div className="font-mono text-xs text-muted">
                          {inv.supplierGstin} · HSN {inv.hsnSac}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 font-medium text-ink">
                        {inv.supplierName}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs text-soft">
                        {inv.poNumber || '-'}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-medium text-ink tabular-nums">
                        {formatINR(inv.totalAmount)}
                      </td>
                      <td
                        className={cn(
                          'px-4 py-2.5 text-right font-mono tabular-nums font-medium',
                          diff === 0 ? 'text-muted' : 'text-warn'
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
                            className="inline-flex items-center gap-1 rounded-full border border-action/30 bg-wash px-2 py-1 text-xs font-medium text-action hover:bg-line"
                          >
                            <span>Investigate</span>
                            <ArrowUpRight className="h-3 w-3" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setInspected({ kind: 'invoice', record: inv })}
                            className="text-xs font-medium text-soft hover:text-ink"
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
          {invoicePage.pager}
          </>
        )}

        {activeTab === 'pos' && (
          <>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-hairline">
                <tr>
                  <th className="px-4 py-2.5">
                    <SortableHeader
                      label="PO date"
                      field="date"
                      currentField={sortField}
                      direction={sortDir}
                      onSort={handleSort}
                    />
                  </th>
                  <th className="px-4 py-2.5 text-xs font-medium text-muted">
                    PO and GRN
                  </th>
                  <th className="px-4 py-2.5">
                    <SortableHeader
                      label="Supplier and category"
                      field="supplier"
                      currentField={sortField}
                      direction={sortDir}
                      onSort={handleSort}
                    />
                  </th>
                  <th className="px-4 py-2.5 text-right text-xs font-medium text-muted">
                    Qty ordered / received
                  </th>
                  <th className="px-4 py-2.5 text-right">
                    <SortableHeader
                      label="PO value"
                      field="amount"
                      currentField={sortField}
                      direction={sortDir}
                      onSort={handleSort}
                      align="right"
                    />
                  </th>
                  <th className="px-4 py-2.5 text-right text-xs font-medium text-muted">
                    Billed difference
                  </th>
                  <th className="px-4 py-2.5">
                    <SortableHeader
                      label="Status"
                      field="status"
                      currentField={sortField}
                      direction={sortDir}
                      onSort={handleSort}
                    />
                  </th>
                  <th className="px-4 py-2.5 text-right text-xs font-medium text-muted">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {poPage.pageRows.map((po) => {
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
                      className="cursor-pointer hover:bg-stone/40 transition-colors"
                    >
                      <td className="px-4 py-2.5 whitespace-nowrap font-mono text-xs text-soft">
                        {formatDateShort(po.date)}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-mono font-medium text-ink">{po.poNumber}</div>
                        <div className="font-mono text-xs text-muted">{po.grnNumber}</div>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-ink">{po.supplierName}</div>
                        <div className="text-xs text-muted">{po.category}</div>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-soft">
                        <span
                          className={
                            po.receivedQty < po.orderedQty ? 'font-medium text-warn' : ''
                          }
                        >
                          {po.orderedQty} / {po.receivedQty}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-medium text-ink tabular-nums">
                        {formatINR(po.totalAmount)}
                      </td>
                      <td
                        className={cn(
                          'px-4 py-2.5 text-right font-mono tabular-nums font-medium',
                          Math.abs(diff) < 1 ? 'text-muted' : 'text-bad'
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
                            className="inline-flex items-center gap-1 rounded-full border border-action/30 bg-wash px-2 py-1 text-xs font-medium text-action hover:bg-line"
                          >
                            <span>Investigate</span>
                            <ArrowUpRight className="h-3 w-3" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setInspected({ kind: 'po', record: po })}
                            className="text-xs font-medium text-soft hover:text-ink"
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
          {poPage.pager}
          </>
        )}
      </div>

      <RecordDrawer inspected={inspected} onClose={() => setInspected(null)} />
    </div>
  );
};
