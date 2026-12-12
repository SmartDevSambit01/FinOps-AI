import React, { useMemo } from 'react';
import { CheckCircle2, Download, ShieldCheck } from 'lucide-react';
import { useFinOps } from '../store/finopsStore';
import { formatDateTime, formatINR, formatINRCompact } from '../utils/format';
import {
  ApprovalStatusBadge,
  Badge,
  ExceptionStatusBadge,
} from '../components/ui/StatusBadge';
import { downloadCsv } from '../components/ui/DataTableControls';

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

  return (
    <div className="space-y-5">
      {/* Executive Summary Banner */}
      <div className="flex flex-col gap-3 rounded border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Reconciliation Close & Verification Summary ({period === 'all' ? 'All Periods' : period})
          </h2>
          <p className="text-xs text-slate-500">
            Live accounting summary across reconciled bank volume, exception dispositions, and Human-in-the-Loop execution verifications.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportReport}
          className="inline-flex items-center gap-1.5 rounded border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0"
        >
          <Download className="h-3.5 w-3.5 text-slate-500" />
          <span>Export Close Report CSV</span>
        </button>
      </div>

      {/* Top Metrics */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Amounts Reconciled
          </div>
          <div className="mt-1.5 font-mono text-xl font-semibold text-emerald-700 tabular-nums">
            {formatINR(reconciledVolume, false)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Out of {formatINRCompact(totalBankVolume)} total bank settlements
          </div>
        </div>

        <div className="rounded border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Exceptions Resolved
          </div>
          <div className="mt-1.5 font-mono text-xl font-semibold text-slate-900 tabular-nums">
            {resolvedExceptions.length}{' '}
            <span className="text-xs font-normal text-slate-500">
              ({formatINRCompact(resolvedValue)})
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {rejectedExceptions.length} rejected / vendor dispute
          </div>
        </div>

        <div className="rounded border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Exceptions Unresolved
          </div>
          <div className="mt-1.5 font-mono text-xl font-semibold text-amber-700 tabular-nums">
            {unresolvedExceptions.length}{' '}
            <span className="text-xs font-normal text-slate-500">
              ({formatINRCompact(unresolvedValue)})
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Open or pending approval sign-off
          </div>
        </div>

        <div className="rounded border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Verification Pass Rate
          </div>
          {(() => {
            const decided = pApprovals.filter((a) => a.status !== 'PENDING');
            const verified = decided.filter(
              (a) => a.status === 'VERIFIED' || a.verificationStatus === 'verified'
            );
            const pct = decided.length > 0 ? Math.round((verified.length / decided.length) * 100) : 0;
            return (
              <>
                <div className="mt-1.5 font-mono text-xl font-semibold text-blue-700 tabular-nums">
                  {verified.length}/{decided.length}
                </div>
                <div className="mt-1 text-[11px] text-slate-500">
                  {decided.length > 0
                    ? `${pct}% of decided actions verified`
                    : 'No decided approvals in period'}
                </div>
              </>
            );
          })()}
        </div>
      </div>

      {/* Approval Decisions, Execution Outcomes & Verification Results */}
      <div className="rounded border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-4 py-3">
          <h3 className="text-sm font-semibold text-slate-900">
            Approval Decisions, Execution Outcomes & Verification Results
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Approval ID</th>
                <th className="px-4 py-2.5">Action & Counterparty</th>
                <th className="px-4 py-2.5 text-right">Impact</th>
                <th className="px-4 py-2.5">Decision Status</th>
                <th className="px-4 py-2.5">Execution Outcome</th>
                <th className="px-4 py-2.5">Verification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pApprovals.map((apr) => (
                <tr key={apr.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-2.5">
                    <div className="font-mono font-semibold text-slate-900">{apr.id}</div>
                    <div className="font-mono text-[10px] text-slate-400">
                      {apr.exceptionId}
                    </div>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="font-medium text-slate-900">{apr.actionType}</div>
                    <div className="text-[11px] text-slate-500">{apr.supplierName}</div>
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono font-medium text-slate-900 tabular-nums">
                    {formatINR(apr.financialImpact, false)}
                  </td>
                  <td className="px-4 py-2.5">
                    <ApprovalStatusBadge status={apr.status} />
                    {apr.decidedAt && (
                      <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                        {formatDateTime(apr.decidedAt)}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-2.5 max-w-[260px] text-slate-700">
                    {apr.executionOutcome || 'Awaiting Finance Manager sign-off'}
                  </td>
                  <td className="px-4 py-2.5">
                    {apr.verificationStatus === 'verified' ? (
                      <Badge variant="green" icon={<ShieldCheck className="h-3 w-3" />}>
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
      </div>

      {/* Exceptions Status & Counterparty Reconciliation Summary */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="rounded border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-4 py-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Exceptions Disposition Breakdown
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Exception</th>
                  <th className="px-4 py-2.5">Category</th>
                  <th className="px-4 py-2.5 text-right">Variance</th>
                  <th className="px-4 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pExceptions.map((exc) => (
                  <tr key={exc.id}>
                    <td className="px-4 py-2.5">
                      <div className="font-mono font-medium text-slate-900">{exc.id}</div>
                      <div className="text-[11px] text-slate-500">{exc.supplierName}</div>
                    </td>
                    <td className="px-4 py-2.5 text-slate-700">{exc.category}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-900">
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
        </div>

        <div className="rounded border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-4 py-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Vendor-Wise Reconciliation Ledger
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Supplier</th>
                  <th className="px-4 py-2.5 text-right">Invoiced</th>
                  <th className="px-4 py-2.5 text-right">Bank Paid</th>
                  <th className="px-4 py-2.5 text-right">Matched Inv</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {supplierSummary.map((row) => (
                  <tr key={row.supplier}>
                    <td className="px-4 py-2.5 font-medium text-slate-900">{row.supplier}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700">
                      {formatINR(row.invoiced, false)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-900">
                      {formatINR(row.paid, false)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                      <span className="inline-flex items-center gap-1 text-slate-700">
                        {row.matchedCount === row.totalCount && (
                          <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                        )}
                        {row.matchedCount}/{row.totalCount}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
