import React, { useMemo } from 'react';
import { Download } from 'lucide-react';
import { useFinOps } from '../store/finopsStore';
import { formatDateTime, formatINR, formatINRCompact } from '../utils/format';
import {
  ApprovalStatusBadge,
  Badge,
  ExceptionStatusBadge,
} from '../components/ui/StatusBadge';
import { downloadCsv, usePagination } from '../components/ui/DataTableControls';

export const ReportsPage: React.FC = () => {
  const { bankTransactions, invoices, exceptions, approvals, period } = useFinOps();

  const matchesPeriod = (p: string) =>
    period === 'all' || period === 'Q3-FY27' || p === period;

  const pTxns = useMemo(
    () => bankTransactions.filter((t) => matchesPeriod(t.period)),
    [bankTransactions, period]
  );
  const pInvoices = useMemo(
    () => invoices.filter((i) => matchesPeriod(i.period)),
    [invoices, period]
  );
  const pExceptions = useMemo(
    () => exceptions.filter((e) => matchesPeriod(e.period)),
    [exceptions, period]
  );
  const pApprovals = useMemo(
    () => approvals.filter((a) => matchesPeriod(a.period)),
    [approvals, period]
  );

  const totalBankVolume = pTxns.reduce((s, t) => s + t.amount, 0);
  const reconciledVolume = pTxns
    .filter((t) => t.status === 'matched')
    .reduce((s, t) => s + t.amount, 0);
  const resolvedExceptions = pExceptions.filter((e) => e.status === 'resolved');
  const unresolvedExceptions = pExceptions.filter(
    (e) => e.status !== 'resolved' && e.status !== 'rejected'
  );
  const rejectedExceptions = pExceptions.filter((e) => e.status === 'rejected');

  const resolvedValue = resolvedExceptions.reduce((s, e) => s + e.discrepancyAmount, 0);
  const unresolvedValue = unresolvedExceptions.reduce(
    (s, e) => s + (e.discrepancyAmount || e.actualAmount),
    0
  );

  const supplierSummary = useMemo(() => {
    const map = new Map<
      string,
      { supplier: string; invoiced: number; paid: number; matchedCount: number; totalCount: number }
    >();
    pInvoices.forEach((inv) => {
      const entry = map.get(inv.supplierName) || {
        supplier: inv.supplierName,
        invoiced: 0,
        paid: 0,
        matchedCount: 0,
        totalCount: 0,
      };
      entry.invoiced += inv.totalAmount;
      entry.totalCount += 1;
      if (inv.status === 'matched') entry.matchedCount += 1;
      map.set(inv.supplierName, entry);
    });
    pTxns.forEach((txn) => {
      const entry = map.get(txn.supplierName) || {
        supplier: txn.supplierName,
        invoiced: 0,
        paid: 0,
        matchedCount: 0,
        totalCount: 0,
      };
      entry.paid += txn.amount;
      map.set(txn.supplierName, entry);
    });
    return Array.from(map.values()).sort(
      (a, b) => Math.max(b.invoiced, b.paid) - Math.max(a.invoiced, a.paid)
    );
  }, [pInvoices, pTxns]);

  const handleExportReport = () => {
    downloadCsv(
      `finops-reconciliation-report-${period}.csv`,
      [
        'Exception ID',
        'Supplier',
        'Category',
        'Discrepancy INR',
        'Exception Status',
        'Verification Result',
      ],
      pExceptions.map((e) => [
        e.id,
        e.supplierName,
        e.category,
        e.discrepancyAmount,
        e.status,
        e.verificationResult || 'Pending execution',
      ])
    );
  };

  const approvalPage = usePagination(pApprovals, period);
  const exceptionPage = usePagination(pExceptions, period);
  const supplierPage = usePagination(supplierSummary, period);
  return (
    <div className="space-y-12">
      {/* Executive Summary Banner */}
      <div className="flex flex-col gap-3 border-t border-ink pt-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-medium text-ink">
            Close summary ({period === 'all' ? 'All periods' : period})
          </h2>
          <p className="text-sm text-muted">
            Matched amounts, exception outcomes and approval checks for this period.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportReport}
          className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-white px-3 py-1.5 text-sm font-medium text-soft hover:bg-stone/40 shrink-0"
        >
          <Download className="h-3.5 w-3.5 text-muted" />
          <span>Export report CSV</span>
        </button>
      </div>

      {/* Top Metrics */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="border-t border-ink pt-4">
          <div className="text-xs font-medium text-muted">
            Amount reconciled
          </div>
          <div className="mt-1.5 font-display text-3xl tracking-tight text-good tabular-nums">
            {formatINR(reconciledVolume, false)}
          </div>
          <div className="mt-1 text-xs text-muted">
            Out of {formatINRCompact(totalBankVolume)} paid from the bank
          </div>
        </div>

        <div className="border-t border-ink pt-4">
          <div className="text-xs font-medium text-muted">
            Exceptions resolved
          </div>
          <div className="mt-1.5 font-display text-3xl tracking-tight text-ink tabular-nums">
            {resolvedExceptions.length}{' '}
            <span className="text-sm font-normal text-muted">
              ({formatINRCompact(resolvedValue)})
            </span>
          </div>
          <div className="mt-1 text-xs text-muted">
            {rejectedExceptions.length} rejected or disputed by the vendor
          </div>
        </div>

        <div className="border-t border-ink pt-4">
          <div className="text-xs font-medium text-muted">
            Exceptions unresolved
          </div>
          <div className="mt-1.5 font-display text-3xl tracking-tight text-warn tabular-nums">
            {unresolvedExceptions.length}{' '}
            <span className="text-sm font-normal text-muted">
              ({formatINRCompact(unresolvedValue)})
            </span>
          </div>
          <div className="mt-1 text-xs text-muted">
            Open or waiting for approval
          </div>
        </div>

        <div className="border-t border-ink pt-4">
          <div className="text-xs font-medium text-muted">
            Verification pass rate
          </div>
          {(() => {
            const decided = pApprovals.filter((a) => a.status !== 'PENDING');
            const verified = decided.filter(
              (a) => a.status === 'VERIFIED' || a.verificationStatus === 'verified'
            );
            const pct = decided.length > 0 ? Math.round((verified.length / decided.length) * 100) : 0;
            return (
              <>
                <div className="mt-1.5 font-display text-3xl tracking-tight text-action tabular-nums">
                  {verified.length}/{decided.length}
                </div>
                <div className="mt-1 text-xs text-muted">
                  {decided.length > 0
                    ? `${pct}% of decided actions verified`
                    : 'Nothing has been approved or rejected yet'}
                </div>
              </>
            );
          })()}
        </div>
      </div>

      {/* Approval Decisions, Execution Outcomes & Verification Results */}
      <div className="border-t border-ink">
        <div className="border-b border-hairline py-3">
          <h3 className="text-lg font-medium text-ink">
            Approval decisions and results
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-hairline text-xs font-medium text-muted">
              <tr>
                <th className="px-4 py-2.5">Approval ID</th>
                <th className="px-4 py-2.5">Action & Counterparty</th>
                <th className="px-4 py-2.5 text-right">Impact</th>
                <th className="px-4 py-2.5">Decision</th>
                <th className="px-4 py-2.5">Result</th>
                <th className="px-4 py-2.5">Verification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {approvalPage.pageRows.map((apr) => (
                <tr key={apr.id} className="hover:bg-stone/40">
                  <td className="px-4 py-2.5">
                    <div className="font-mono font-medium text-ink">{apr.id}</div>
                    <div className="font-mono text-xs text-muted">
                      {apr.exceptionId}
                    </div>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="font-medium text-ink">{apr.actionType}</div>
                    <div className="text-xs text-muted">{apr.supplierName}</div>
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono font-medium text-ink tabular-nums">
                    {formatINR(apr.financialImpact, false)}
                  </td>
                  <td className="px-4 py-2.5">
                    <ApprovalStatusBadge status={apr.status} />
                    {apr.decidedAt && (
                      <div className="mt-0.5 font-mono text-xs text-muted">
                        {formatDateTime(apr.decidedAt)}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-2.5 max-w-[260px] text-soft">
                    {apr.executionOutcome || 'Waiting for a Finance Manager'}
                  </td>
                  <td className="px-4 py-2.5">
                    {apr.verificationStatus === 'verified' ? (
                      <Badge variant="green">
                        Verified
                      </Badge>
                    ) : (
                      <Badge variant="slate">Pending</Badge>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {approvalPage.pager}
      </div>

      {/* Exceptions Status & Counterparty Reconciliation Summary */}
      <div className="grid grid-cols-1 gap-10 xl:grid-cols-2">
        <div className="border-t border-ink">
          <div className="border-b border-hairline py-3">
            <h3 className="text-lg font-medium text-ink">
              What happened to each exception
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-hairline text-xs font-medium text-muted">
                <tr>
                  <th className="px-4 py-2.5">Exception</th>
                  <th className="px-4 py-2.5">Category</th>
                  <th className="px-4 py-2.5 text-right">Variance</th>
                  <th className="px-4 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {exceptionPage.pageRows.map((exc) => (
                  <tr key={exc.id}>
                    <td className="px-4 py-2.5">
                      <div className="font-mono font-medium text-ink">{exc.id}</div>
                      <div className="text-xs text-muted">{exc.supplierName}</div>
                    </td>
                    <td className="px-4 py-2.5 text-soft">{exc.category}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-ink">
                      {formatINR(exc.discrepancyAmount, false)}
                    </td>
                    <td className="px-4 py-2.5">
                      <ExceptionStatusBadge status={exc.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {exceptionPage.pager}
        </div>

        <div className="border-t border-ink">
          <div className="border-b border-hairline py-3">
            <h3 className="text-lg font-medium text-ink">
              By supplier
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-hairline text-xs font-medium text-muted">
                <tr>
                  <th className="px-4 py-2.5">Supplier</th>
                  <th className="px-4 py-2.5 text-right">Invoiced</th>
                  <th className="px-4 py-2.5 text-right">Bank paid</th>
                  <th className="px-4 py-2.5 text-right">Matched invoices</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {supplierPage.pageRows.map((row) => (
                  <tr key={row.supplier}>
                    <td className="px-4 py-2.5 font-medium text-ink">{row.supplier}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-soft">
                      {formatINR(row.invoiced, false)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-ink">
                      {formatINR(row.paid, false)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                      <span className="inline-flex items-center gap-1 text-soft">
                        {row.matchedCount}/{row.totalCount}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {supplierPage.pager}
        </div>
      </div>
    </div>
  );
};
