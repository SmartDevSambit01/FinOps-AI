import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileWarning,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useFinOps } from '../store/finopsStore';
import {
  cn,
  formatDateTime,
  formatINR,
  formatINRCompact,
  formatNumberIN,
} from '../utils/format';
import { AgentStatusBadge, Badge, ExceptionSeverityBadge } from '../components/ui/StatusBadge';

export const OverviewPage: React.FC = () => {
  const {
    period,
    bankTransactions,
    invoices,
    purchaseOrders,
    exceptions,
    approvals,
    reconRuns,
    agentActivity,
    navigate,
  } = useFinOps();

  const matchesPeriod = (p: string) =>
    period === 'all' || period === 'Q3-FY27' || p === period;

  const filteredTxns = useMemo(
    () => bankTransactions.filter((t) => matchesPeriod(t.period)),
    [bankTransactions, period]
  );
  const filteredInvoices = useMemo(
    () => invoices.filter((i) => matchesPeriod(i.period)),
    [invoices, period]
  );
  const filteredPos = useMemo(
    () => purchaseOrders.filter((p) => matchesPeriod(p.period)),
    [purchaseOrders, period]
  );
  const filteredExceptions = useMemo(
    () => exceptions.filter((e) => matchesPeriod(e.period)),
    [exceptions, period]
  );
  const filteredApprovals = useMemo(
    () => approvals.filter((a) => matchesPeriod(a.period)),
    [approvals, period]
  );

  const totalRecords =
    filteredTxns.length + filteredInvoices.length + filteredPos.length;
  const matchedRecords =
    filteredTxns.filter((t) => t.status === 'matched').length +
    filteredInvoices.filter((i) => i.status === 'matched').length +
    filteredPos.filter((p) => p.status === 'matched').length;

  const reconRatePct =
    totalRecords > 0 ? Math.round((matchedRecords / totalRecords) * 100) : 0;

  const openExceptions = filteredExceptions.filter(
    (e) => e.status !== 'resolved' && e.status !== 'rejected'
  );
  const pendingApprovals = filteredApprovals.filter((a) => a.status === 'PENDING');

  // Financial amounts (INR)
  const totalBankVolume = filteredTxns.reduce((sum, t) => sum + t.amount, 0);
  const reconciledAmount = filteredTxns
    .filter((t) => t.status === 'matched')
    .reduce((sum, t) => sum + t.amount, 0);

  const getExceptionExposure = (e: (typeof filteredExceptions)[number]) => {
    if (e.discrepancyAmount > 0) return e.discrepancyAmount;
    if (e.category === 'Batch Split') {
      const linkedMatched = filteredTxns
        .filter((t) => e.bankTxnIds.includes(t.id))
        .reduce((s, t) => s + t.matchedAmount, 0);
      return Math.max(0, e.actualAmount - linkedMatched);
    }
    return e.actualAmount;
  };

  const totalUnmatchedAmount = openExceptions.reduce(
    (sum, e) => sum + getExceptionExposure(e),
    0
  );

  const pendingApprovalImpact = pendingApprovals.reduce(
    (sum, a) => sum + a.financialImpact,
    0
  );

  // Segmented reconciliation volume breakdown
  const matchedSharePct =
    totalBankVolume > 0 ? (reconciledAmount / totalBankVolume) * 100 : 0;
  const partialVolume = filteredTxns
    .filter((t) => t.status === 'partial')
    .reduce((sum, t) => sum + t.amount, 0);
  const partialSharePct =
    totalBankVolume > 0 ? (partialVolume / totalBankVolume) * 100 : 0;
  const riskVolume = filteredTxns
    .filter((t) => t.status === 'unmatched' || t.status === 'duplicate')
    .reduce((sum, t) => sum + t.amount, 0);
  const riskSharePct =
    totalBankVolume > 0 ? (riskVolume / totalBankVolume) * 100 : 0;

  // Exception distribution by category
  const exceptionDistribution = useMemo(() => {
    const map = new Map<
      string,
      { category: string; count: number; openCount: number; exposure: number }
    >();
    filteredExceptions.forEach((exc) => {
      const existing = map.get(exc.category) || {
        category: exc.category,
        count: 0,
        openCount: 0,
        exposure: 0,
      };
      existing.count += 1;
      if (exc.status !== 'resolved' && exc.status !== 'rejected') {
        existing.openCount += 1;
      }
      existing.exposure += exc.discrepancyAmount || exc.actualAmount;
      map.set(exc.category, existing);
    });
    return Array.from(map.values()).sort((a, b) => b.exposure - a.exposure);
  }, [filteredExceptions]);

  const maxExposure = Math.max(
    1,
    ...exceptionDistribution.map((d) => d.exposure)
  );

  const criticalDup = openExceptions.find((e) => e.category === 'Duplicate Invoice');
  const openUnassigned = openExceptions.filter(
    (e) => e.status === 'open' || e.status === 'investigating'
  );

  return (
    <div className="space-y-5">
      {/* KPI Row */}
      <section aria-label="Key Financial Operations Metrics">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <div className="rounded border border-slate-200 bg-white p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Transactions Processed
            </div>
            <div className="mt-1.5 flex items-baseline justify-between">
              <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {formatNumberIN(totalRecords)}
              </span>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {formatINRCompact(totalBankVolume)}
              </span>
            </div>
            <div className="mt-2 text-[11px] text-slate-500">
              {filteredTxns.length} Bank · {filteredInvoices.length} Invoices · {filteredPos.length} POs
            </div>
          </div>

          <div className="rounded border border-slate-200 bg-white p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Successfully Reconciled
            </div>
            <div className="mt-1.5 flex items-baseline justify-between">
              <span className="font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
                {formatNumberIN(matchedRecords)}
              </span>
              <Badge variant="green">{reconRatePct}% Match</Badge>
            </div>
            <div className="mt-2 font-mono text-[11px] text-slate-500 tabular-nums">
              {formatINR(reconciledAmount, false)} verified
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('exceptions')}
            className="rounded border border-slate-200 bg-white p-4 text-left hover:border-slate-300 transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Open Exceptions
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
            </div>
            <div className="mt-1.5 flex items-baseline justify-between">
              <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {openExceptions.length}
              </span>
              <span className="text-[11px] font-medium text-red-700">
                {openExceptions.filter((e) => e.severity === 'critical' || e.severity === 'high').length}{' '}
                High/Critical
              </span>
            </div>
            <div className="mt-2 text-[11px] text-slate-500">
              {filteredExceptions.filter((e) => e.status === 'resolved').length} resolved this period
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate('approvals')}
            className="rounded border border-slate-200 bg-white p-4 text-left hover:border-slate-300 transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Pending Approvals
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
            </div>
            <div className="mt-1.5 flex items-baseline justify-between">
              <span className="font-mono text-2xl font-semibold text-amber-700 tabular-nums">
                {pendingApprovals.length}
              </span>
              <span className="font-mono text-xs text-slate-600 tabular-nums">
                {formatINRCompact(pendingApprovalImpact)}
              </span>
            </div>
            <div className="mt-2 text-[11px] text-slate-500">
              Awaiting Finance Manager sign-off
            </div>
          </button>

          <div className="rounded border border-slate-200 bg-white p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Total Unmatched Exposure
            </div>
            <div className="mt-1.5 flex items-baseline justify-between">
              <span className="font-mono text-xl font-semibold text-red-700 tabular-nums">
                {formatINR(totalUnmatchedAmount, false)}
              </span>
            </div>
            <div className="mt-2 text-[11px] text-slate-500">
              Across {openExceptions.length} unresolved discrepancies
            </div>
          </div>
        </div>
      </section>

      {/* Reconciliation Progress + Important Alerts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Reconciliation Progress */}
        <div className="rounded border border-slate-200 bg-white p-4 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Reconciliation Progress & Cash Allocation
              </h2>
              <p className="text-xs text-slate-500">
                Three-way bank settlement coverage by INR value ({formatINR(totalBankVolume, false)}{' '}
                total bank debits)
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('reconciliation')}
              className="text-xs font-medium text-blue-700 hover:text-blue-800"
            >
              Open Workspace →
            </button>
          </div>

          {/* Stacked Bar */}
          <div className="mt-4">
            <div className="flex h-3 w-full overflow-hidden rounded bg-slate-100 border border-slate-200">
              <div
                className="bg-emerald-600 transition-all duration-300"
                style={{ width: `${matchedSharePct}%` }}
                title={`Verified Matched: ${formatINR(reconciledAmount)}`}
              />
              <div
                className="bg-amber-500 transition-all duration-300"
                style={{ width: `${partialSharePct}%` }}
                title={`Partial Match / Pending Adjustment: ${formatINR(partialVolume)}`}
              />
              <div
                className="bg-red-600 transition-all duration-300"
                style={{ width: `${riskSharePct}%` }}
                title={`Duplicate / Unmatched Hold: ${formatINR(riskVolume)}`}
              />
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
              <div className="rounded border border-slate-200 bg-slate-50/70 p-2.5">
                <div className="flex items-center gap-1.5 text-slate-600">
                  <span className="h-2 w-2 rounded-sm bg-emerald-600" />
                  <span>Verified & Matched</span>
                </div>
                <div className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                  {formatINR(reconciledAmount, false)}
                </div>
                <div className="text-[11px] text-slate-500 tabular-nums">
                  {matchedSharePct.toFixed(1)}% of bank volume
                </div>
              </div>

              <div className="rounded border border-slate-200 bg-slate-50/70 p-2.5">
                <div className="flex items-center gap-1.5 text-slate-600">
                  <span className="h-2 w-2 rounded-sm bg-amber-500" />
                  <span>Partial / Pending Review</span>
                </div>
                <div className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                  {formatINR(partialVolume, false)}
                </div>
                <div className="text-[11px] text-slate-500 tabular-nums">
                  {partialSharePct.toFixed(1)}% (TDS, Split UTR, GRN)
                </div>
              </div>

              <div className="rounded border border-slate-200 bg-slate-50/70 p-2.5">
                <div className="flex items-center gap-1.5 text-slate-600">
                  <span className="h-2 w-2 rounded-sm bg-red-600" />
                  <span>Duplicate / Unmatched Risk</span>
                </div>
                <div className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                  {formatINR(riskVolume, false)}
                </div>
                <div className="text-[11px] text-slate-500 tabular-nums">
                  {riskSharePct.toFixed(1)}% blocked or unbilled
                </div>
              </div>
            </div>
          </div>

          {/* Ledger Layer Coverage */}
          <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-3 gap-3 text-xs">
            {[
              {
                label: 'Bank Statements',
                matched: filteredTxns.filter((t) => t.status === 'matched').length,
                total: filteredTxns.length,
              },
              {
                label: 'Supplier Invoices',
                matched: filteredInvoices.filter((i) => i.status === 'matched').length,
                total: filteredInvoices.length,
              },
              {
                label: 'Purchase Orders',
                matched: filteredPos.filter((p) => p.status === 'matched').length,
                total: filteredPos.length,
              },
            ].map((layer) => {
              const pct = layer.total > 0 ? Math.round((layer.matched / layer.total) * 100) : 0;
              return (
                <div key={layer.label}>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium text-slate-700">{layer.label}</span>
                    <span className="font-mono text-slate-500 tabular-nums">
                      {layer.matched}/{layer.total} ({pct}%)
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full rounded bg-slate-100">
                    <div
                      className="h-full rounded bg-blue-700"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Important Alerts */}
        <div className="rounded border border-slate-200 bg-white p-4 flex flex-col">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-semibold text-slate-900">Important Alerts</h2>
            <Badge variant={openExceptions.length > 0 ? 'red' : 'green'}>
              {openExceptions.length > 0 ? 'Action Required' : 'Clear'}
            </Badge>
          </div>

          <div className="mt-3 space-y-2.5 flex-1">
            {criticalDup && (
              <div className="rounded border border-red-200 bg-red-50/70 p-2.5 text-xs">
                <div className="flex items-start gap-2">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
                  <div>
                    <div className="font-semibold text-red-900">
                      Duplicate Payout Risk — {formatINR(criticalDup.discrepancyAmount, false)}
                    </div>
                    <p className="mt-0.5 text-[11px] text-red-800">
                      {criticalDup.invoiceNumber} ({criticalDup.supplierName}) queued in Dec 12
                      batch despite paid UTR.
                    </p>
                    <button
                      type="button"
                      onClick={() => navigate('approvals')}
                      className="mt-1.5 font-semibold text-red-900 underline underline-offset-2"
                    >
                      Approve Payment Block →
                    </button>
                  </div>
                </div>
              </div>
            )}

            {pendingApprovals.length > 0 && (
              <div className="rounded border border-amber-200 bg-amber-50/70 p-2.5 text-xs">
                <div className="flex items-start gap-2">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                  <div>
                    <div className="font-semibold text-amber-900">
                      {pendingApprovals.length} Approvals Pending Sign-Off
                    </div>
                    <p className="mt-0.5 text-[11px] text-amber-800">
                      Combined ledger impact of {formatINR(pendingApprovalImpact, false)} awaiting
                      Finance Manager authorization.
                    </p>
                    <button
                      type="button"
                      onClick={() => navigate('approvals')}
                      className="mt-1.5 font-semibold text-amber-900 underline underline-offset-2"
                    >
                      Review Approval Queue →
                    </button>
                  </div>
                </div>
              </div>
            )}

            {openUnassigned.length > 0 && (
              <div className="rounded border border-slate-200 bg-slate-50 p-2.5 text-xs">
                <div className="flex items-start gap-2">
                  <FileWarning className="mt-0.5 h-4 w-4 shrink-0 text-slate-600" />
                  <div>
                    <div className="font-semibold text-slate-900">
                      {openUnassigned.length} Exceptions Awaiting Triage
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-600">
                      {openUnassigned.map((u) => u.id).join(', ')} ready for resolution submission.
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        navigate('investigations', { exceptionId: openUnassigned[0].id })
                      }
                      className="mt-1.5 font-semibold text-blue-700 hover:underline"
                    >
                      Inspect in Investigation Centre →
                    </button>
                  </div>
                </div>
              </div>
            )}

            {openExceptions.length === 0 && (
              <div className="rounded border border-emerald-200 bg-emerald-50 p-3 text-xs flex items-center gap-2 text-emerald-900">
                <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
                <span>All exceptions for this period have been resolved and verified.</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Exception Distribution + Recent Agent Activity */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Exception Distribution */}
        <div className="rounded border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Exception Distribution by Root Cause
              </h2>
              <p className="text-xs text-slate-500">
                Variance exposure (₹) and open item counts per category
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('exceptions')}
              className="text-xs font-medium text-blue-700 hover:text-blue-800"
            >
              All Exceptions →
            </button>
          </div>

          <div className="mt-3.5 space-y-3">
            {exceptionDistribution.map((item) => {
              const barPct = Math.max(6, Math.round((item.exposure / maxExposure) * 100));
              return (
                <div key={item.category} className="text-xs">
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-slate-800">{item.category}</span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                        {item.openCount}/{item.count} open
                      </span>
                    </div>
                    <span className="font-mono font-medium text-slate-900 tabular-nums">
                      {formatINR(item.exposure, false)}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded bg-slate-100">
                    <div
                      className={cn(
                        'h-full rounded transition-all',
                        item.openCount > 0 ? 'bg-slate-700' : 'bg-emerald-600'
                      )}
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recent Agent Activity */}
        <div className="rounded border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Recent Agent Activity</h2>
              <p className="text-xs text-slate-500">
                Latest tool executions, handoffs, and verifications
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('agent-activity')}
              className="text-xs font-medium text-blue-700 hover:text-blue-800"
            >
              Full Timeline →
            </button>
          </div>

          <div className="mt-2 divide-y divide-slate-100">
            {agentActivity.slice(0, 5).map((ev) => (
              <div key={ev.id} className="py-2.5 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-800">{ev.agent}</span>
                    {ev.entityRef && (
                      <span className="font-mono text-[11px] text-slate-500">{ev.entityRef}</span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-xs text-slate-600">{ev.task}</p>
                  <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                    {formatDateTime(ev.timestamp)} · {ev.durationMs}ms
                  </div>
                </div>
                <AgentStatusBadge status={ev.status} />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Reconciliation Runs & Priority Exceptions */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="rounded border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-900">Recent Reconciliation Runs</h2>
            <button
              type="button"
              onClick={() => navigate('reports')}
              className="text-xs font-medium text-blue-700 hover:text-blue-800"
            >
              View Reports →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Run ID</th>
                  <th className="px-4 py-2.5">Trigger</th>
                  <th className="px-4 py-2.5 text-right">Records</th>
                  <th className="px-4 py-2.5 text-right">Volume</th>
                  <th className="px-4 py-2.5">Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reconRuns.slice(0, 5).map((run) => (
                  <tr key={run.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-2.5 font-mono font-medium text-slate-900">
                      {run.id}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">
                      <div className="truncate max-w-[180px]">{run.triggeredBy}</div>
                      <div className="font-mono text-[10px] text-slate-400">
                        {formatDateTime(run.completedAt)}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700">
                      {run.matchedCount}/{run.recordsProcessed}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-900">
                      {formatINRCompact(run.totalVolumeInr)}
                    </td>
                    <td className="px-4 py-2.5">
                      {run.status === 'completed' ? (
                        <Badge variant="green" icon={<ShieldCheck className="h-3 w-3" />}>
                          Clean Close
                        </Badge>
                      ) : (
                        <Badge variant="amber" icon={<AlertTriangle className="h-3 w-3" />}>
                          Exceptions Flagged
                        </Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-900">Priority Open Exceptions</h2>
            <button
              type="button"
              onClick={() => navigate('investigations')}
              className="text-xs font-medium text-blue-700 hover:text-blue-800"
            >
              Investigation Centre →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Exception</th>
                  <th className="px-4 py-2.5">Supplier</th>
                  <th className="px-4 py-2.5">Severity</th>
                  <th className="px-4 py-2.5 text-right">Variance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {openExceptions.slice(0, 5).map((exc) => (
                  <tr
                    key={exc.id}
                    onClick={() => navigate('investigations', { exceptionId: exc.id })}
                    className="cursor-pointer hover:bg-blue-50/40 transition-colors"
                  >
                    <td className="px-4 py-2.5">
                      <div className="font-mono font-medium text-blue-700">{exc.id}</div>
                      <div className="text-[11px] text-slate-500">{exc.category}</div>
                    </td>
                    <td className="px-4 py-2.5 text-slate-800 font-medium">
                      <div className="truncate max-w-[180px]">{exc.supplierName}</div>
                      <div className="font-mono text-[10px] text-slate-400">
                        {exc.invoiceNumber || exc.bankTxnIds[0]}
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      <ExceptionSeverityBadge severity={exc.severity} />
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-medium text-slate-900 tabular-nums">
                      {formatINR(exc.discrepancyAmount || exc.actualAmount, false)}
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
