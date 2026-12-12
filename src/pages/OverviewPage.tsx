import React, { useMemo } from 'react';
import {
  CheckCircle2,
  Clock,
  FileWarning,
  ShieldAlert,
} from 'lucide-react';
import { useFinOps } from '../store/finopsStore';
import {
  formatDateShort,
  formatDateTime,
  formatINR,
  formatINRCompact,
  formatNumberIN,
} from '../utils/format';
import { AgentStatusBadge, Badge, ExceptionSeverityBadge } from '../components/ui/StatusBadge';
import { usePagination } from '../components/ui/DataTableControls';
import { ChartCanvas } from '../components/ui/ChartCanvas';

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

  const allocation = [
    { label: 'Matched', value: reconciledAmount, share: matchedSharePct, color: '#0b6b47' },
    { label: 'Partial, pending review', value: partialVolume, share: partialSharePct, color: '#e08a00' },
    { label: 'Duplicate or unmatched', value: riskVolume, share: riskSharePct, color: '#b30000' },
  ];

  const runTrend = [...reconRuns]
    .sort((a, b) => a.completedAt.localeCompare(b.completedAt))
    .map((r) => ({
      id: r.id,
      date: formatDateShort(r.completedAt),
      rate: r.recordsProcessed ? Math.round((r.matchedCount / r.recordsProcessed) * 100) : 0,
    }));

  const criticalDup = openExceptions.find((e) => e.category === 'Duplicate Invoice');
  const openUnassigned = openExceptions.filter(
    (e) => e.status === 'open' || e.status === 'investigating'
  );

  const runPage = usePagination(reconRuns, '', 5);
  const priorityPage = usePagination(openExceptions, period, 5);
  return (
    <div className="space-y-8">
      {/* Headline band */}
      <section aria-label="Key financial operations metrics" className="rounded-lg bg-forest p-6 text-white sm:p-8">
        <div className="font-mono text-sm uppercase tracking-wide text-white/70">Unmatched amount</div>
        <div className="mt-3 break-words font-display text-5xl leading-none tracking-tight tabular-nums sm:text-6xl">
          {formatINR(totalUnmatchedAmount, false)}
        </div>
        <div className="mt-3 text-base text-white/70">
          Across {openExceptions.length} open exceptions
        </div>

        <div className="mt-6 grid grid-cols-1 gap-x-8 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              label: 'Records processed',
              value: formatNumberIN(totalRecords),
              detail: `${filteredTxns.length} bank · ${filteredInvoices.length} invoices · ${filteredPos.length} POs · ${formatINRCompact(totalBankVolume)}`,
            },
            {
              label: 'Reconciled',
              value: formatNumberIN(matchedRecords),
              detail: `${reconRatePct}% match · ${formatINR(reconciledAmount, false)} verified`,
            },
            {
              label: 'Open exceptions',
              value: openExceptions.length,
              detail: `${openExceptions.filter((e) => e.severity === 'critical' || e.severity === 'high').length} high or critical · ${filteredExceptions.filter((e) => e.status === 'resolved').length} resolved`,
              page: 'exceptions' as const,
            },
            {
              label: 'Waiting for approval',
              value: pendingApprovals.length,
              detail: `${formatINRCompact(pendingApprovalImpact)} waiting for sign-off`,
              page: 'approvals' as const,
            },
          ].map((stat) => (
            <div key={stat.label} className="border-t border-white/20 py-4">
              {stat.page ? (
                <button type="button" onClick={() => navigate(stat.page)} className="block text-sm underline underline-offset-4">
                  {stat.label}
                </button>
              ) : (
                <div className="text-sm">{stat.label}</div>
              )}
              <div className="mt-2 font-display text-4xl tracking-tight tabular-nums">{stat.value}</div>
              <div className="mt-1 text-xs text-white/70">{stat.detail}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Reconciliation Progress + Important Alerts */}
      <div className="grid grid-cols-1 gap-10 xl:grid-cols-3">
        {/* Reconciliation Progress */}
        <div className="border-t border-ink pt-4 xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
            <div>
              <h2 className="text-lg font-medium text-ink">
                Reconciliation progress
              </h2>
              <p className="text-sm text-muted">
                How much of the {formatINR(totalBankVolume, false)} in bank debits is matched
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('reconciliation')}
              className="text-sm font-medium text-action hover:text-action"
            >
              Open reconciliation
            </button>
          </div>

          <div className="mt-6 flex flex-col items-center gap-8 sm:flex-row">
            <ChartCanvas
              className="h-52 w-52 shrink-0"
              label="Bank volume by match state"
              rows={allocation.map((x) => [x.label, formatINR(x.value, false)])}
              config={{
                type: 'doughnut',
                data: {
                  labels: allocation.map((x) => x.label),
                  datasets: [
                    {
                      data: allocation.map((x) => x.value),
                      backgroundColor: allocation.map((x) => x.color),
                      borderColor: '#fff',
                      borderWidth: 2,
                    },
                  ],
                },
                options: {
                  cutout: '72%',
                  plugins: {
                    tooltip: {
                      callbacks: { label: (c: { parsed: number }) => ' ' + formatINR(c.parsed, false) },
                    },
                  },
                },
              }}
            />
            <ul className="w-full flex-1 divide-y divide-line">
              {allocation.map((x) => (
                <li key={x.label} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <span className="flex items-center gap-2">
                    <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: x.color }} />
                    {x.label}
                  </span>
                  <span className="text-right">
                    <span className="block font-mono tabular-nums">{formatINR(x.value, false)}</span>
                    <span className="block text-xs text-muted tabular-nums">{x.share.toFixed(1)}%</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Ledger Layer Coverage */}
          <div className="mt-4 pt-3 border-t border-line grid grid-cols-3 gap-3 text-sm">
            {[
              {
                label: 'Bank statements',
                matched: filteredTxns.filter((t) => t.status === 'matched').length,
                total: filteredTxns.length,
              },
              {
                label: 'Supplier invoices',
                matched: filteredInvoices.filter((i) => i.status === 'matched').length,
                total: filteredInvoices.length,
              },
              {
                label: 'Purchase orders',
                matched: filteredPos.filter((p) => p.status === 'matched').length,
                total: filteredPos.length,
              },
            ].map((layer) => {
              const pct = layer.total > 0 ? Math.round((layer.matched / layer.total) * 100) : 0;
              return (
                <div key={layer.label}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-soft">{layer.label}</span>
                    <span className="font-mono text-muted tabular-nums">
                      {layer.matched}/{layer.total} ({pct}%)
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full rounded bg-stone">
                    <div
                      className="h-full rounded bg-primary"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Important Alerts */}
        <div className="border-t border-ink pt-4 flex flex-col">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <h2 className="text-lg font-medium text-ink">Needs attention</h2>
            <Badge variant={openExceptions.length > 0 ? 'red' : 'green'}>
              {openExceptions.length > 0 ? 'Action needed' : 'Clear'}
            </Badge>
          </div>

          <div className="mt-3 space-y-2.5 flex-1">
            {criticalDup && (
              <div className="border-t border-bad pt-3 pb-1 text-sm">
                <div className="flex items-start gap-2">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-bad" />
                  <div>
                    <div className="font-medium text-bad">
                      Possible duplicate payment: {formatINR(criticalDup.discrepancyAmount, false)}
                    </div>
                    <p className="mt-0.5 text-xs text-bad">
                      {criticalDup.invoiceNumber} ({criticalDup.supplierName}) is in the Dec 12 payment batch, although these goods have already been paid for.
                    </p>
                    <button
                      type="button"
                      onClick={() => navigate('approvals')}
                      className="mt-1.5 font-medium text-bad underline underline-offset-2"
                    >
                      Approve the payment block
                    </button>
                  </div>
                </div>
              </div>
            )}

            {pendingApprovals.length > 0 && (
              <div className="border-t border-warn pt-3 pb-1 text-sm">
                <div className="flex items-start gap-2">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-warn" />
                  <div>
                    <div className="font-medium text-warn">
                      {pendingApprovals.length} approvals waiting
                    </div>
                    <p className="mt-0.5 text-xs text-warn">
                      A Finance Manager needs to sign off {formatINR(pendingApprovalImpact, false)} in ledger changes.
                    </p>
                    <button
                      type="button"
                      onClick={() => navigate('approvals')}
                      className="mt-1.5 font-medium text-warn underline underline-offset-2"
                    >
                      Review approvals
                    </button>
                  </div>
                </div>
              </div>
            )}

            {openUnassigned.length > 0 && (
              <div className="border-t border-hairline pt-3 text-sm">
                <div className="flex items-start gap-2">
                  <FileWarning className="mt-0.5 h-4 w-4 shrink-0 text-soft" />
                  <div>
                    <div className="font-medium text-ink">
                      {openUnassigned.length} exceptions to review
                    </div>
                    <p className="mt-0.5 text-xs text-soft">
                      {openUnassigned.map((u) => u.id).join(', ')} can be sent for approval.
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        navigate('investigations', { exceptionId: openUnassigned[0].id })
                      }
                      className="mt-1.5 font-medium text-action hover:underline"
                    >
                      Open investigation
                    </button>
                  </div>
                </div>
              </div>
            )}

            {openExceptions.length === 0 && (
              <div className="rounded border border-good/25 bg-good/5 p-3 text-sm flex items-center gap-2 text-good">
                <CheckCircle2 className="h-4 w-4 text-good shrink-0" />
                <span>All exceptions for this period have been resolved and verified.</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Exception Distribution + Recent Agent Activity */}
      <div className="grid grid-cols-1 gap-10 xl:grid-cols-2">
        {/* Exception Distribution */}
        <div className="border-t border-ink pt-4">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <div>
              <h2 className="text-lg font-medium text-ink">
                Exceptions by cause
              </h2>
              <p className="text-sm text-muted">
                Amount at stake in each category, open or resolved
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('exceptions')}
              className="text-sm font-medium text-action hover:text-action"
            >
              All exceptions
            </button>
          </div>

          <ChartCanvas
            className="mt-4 h-72"
            label="Amount at stake by cause"
            rows={exceptionDistribution.map((d) => [
              d.category,
              `${formatINR(d.exposure, false)}, ${d.openCount} of ${d.count} open`,
            ])}
            config={{
              type: 'bar',
              data: {
                labels: exceptionDistribution.map((d) => d.category),
                datasets: [
                  {
                    label: 'Open',
                    data: exceptionDistribution.map((d) => (d.openCount ? d.exposure : null)),
                    backgroundColor: '#ff7759',
                  },
                  {
                    label: 'Resolved',
                    data: exceptionDistribution.map((d) => (d.openCount ? null : d.exposure)),
                    backgroundColor: '#1863dc',
                  },
                ],
              },
              options: {
                indexAxis: 'y',
                datasets: { bar: { borderRadius: 4, maxBarThickness: 18, skipNull: true, minBarLength: 4 } },
                scales: {
                  x: { ticks: { maxTicksLimit: 5, callback: (v: number) => formatINRCompact(v) }, border: { display: false } },
                  y: { stacked: true, grid: { display: false } },
                },
                plugins: {
                  legend: { display: true, align: 'end', labels: { boxWidth: 8, boxHeight: 8 } },
                  tooltip: {
                    callbacks: {
                      label: (c: { parsed: { x: number } }) => ' ' + formatINR(c.parsed.x, false),
                    },
                  },
                },
              },
            }}
          />
        </div>

        <div className="border-t border-ink pt-4">
          <div className="border-b border-line pb-3">
            <h2 className="text-lg font-medium text-ink">Match rate by run</h2>
            <p className="text-sm text-muted">Share of records matched in each reconciliation run</p>
          </div>
          <ChartCanvas
            className="mt-4 h-72"
            label="Match rate by reconciliation run"
            rows={runTrend.map((r) => [r.id, `${r.rate}% on ${r.date}`])}
            config={{
              type: 'line',
              data: {
                labels: runTrend.map((r) => r.date),
                datasets: [
                  {
                    label: 'Match rate',
                    data: runTrend.map((r) => r.rate),
                    borderColor: '#1863dc',
                    backgroundColor: '#1863dc',
                    borderWidth: 2,
                    pointRadius: 4,
                    pointHoverRadius: 6,
                  },
                ],
              },
              options: {
                interaction: { mode: 'index', intersect: false },
                scales: {
                  x: { grid: { display: false } },
                  y: { min: 0, max: 100, ticks: { callback: (v: number) => v + '%' }, border: { display: false } },
                },
                plugins: {
                  tooltip: {
                    callbacks: { label: (c: { parsed: { y: number } }) => ` ${c.parsed.y}% matched` },
                  },
                },
              },
            }}
          />
        </div>
      </div>

        {/* Recent Agent Activity */}
        <div className="border-t border-ink pt-4">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <div>
              <h2 className="text-lg font-medium text-ink">Recent agent activity</h2>
              <p className="text-sm text-muted">
                The latest steps the agents took
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('agent-activity')}
              className="text-sm font-medium text-action hover:text-action"
            >
              Full timeline
            </button>
          </div>

          <div className="mt-2 divide-y divide-line">
            {agentActivity.slice(0, 5).map((ev) => (
              <div key={ev.id} className="py-2.5 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-ink">{ev.agent}</span>
                    {ev.entityRef && (
                      <span className="font-mono text-xs text-muted">{ev.entityRef}</span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-sm text-soft">{ev.task}</p>
                  <div className="mt-0.5 font-mono text-xs text-muted">
                    {formatDateTime(ev.timestamp)} · {ev.durationMs}ms
                  </div>
                </div>
                <AgentStatusBadge status={ev.status} />
              </div>
            ))}
          </div>
        </div>

      {/* Recent Reconciliation Runs & Priority Exceptions */}
      <div className="grid grid-cols-1 gap-10 2xl:grid-cols-2">
        <div className="border-t border-ink">
          <div className="flex items-center justify-between border-b border-hairline py-3">
            <h2 className="text-lg font-medium text-ink">Recent reconciliation runs</h2>
            <button
              type="button"
              onClick={() => navigate('reports')}
              className="text-sm font-medium text-action hover:text-action"
            >
              View reports
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-hairline text-xs font-medium text-muted">
                <tr>
                  <th className="px-4 py-2.5">Run ID</th>
                  <th className="px-4 py-2.5">Trigger</th>
                  <th className="px-4 py-2.5 text-right">Records</th>
                  <th className="px-4 py-2.5 text-right">Volume</th>
                  <th className="px-4 py-2.5">Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {runPage.pageRows.map((run) => (
                  <tr key={run.id} className="hover:bg-stone/40">
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono font-medium text-ink">
                      {run.id}
                    </td>
                    <td className="px-4 py-2.5 text-soft">
                      <div className="truncate max-w-[180px]">{run.triggeredBy}</div>
                      <div className="font-mono text-xs text-muted">
                        {formatDateTime(run.completedAt)}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-soft">
                      {run.matchedCount}/{run.recordsProcessed}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-ink">
                      {formatINRCompact(run.totalVolumeInr)}
                    </td>
                    <td className="px-4 py-2.5">
                      {run.status === 'completed' ? (
                        <Badge variant="green">
                          All matched
                        </Badge>
                      ) : (
                        <Badge variant="amber">
                          Has exceptions
                        </Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {runPage.pager}
        </div>

        <div className="border-t border-ink">
          <div className="flex items-center justify-between border-b border-hairline py-3">
            <h2 className="text-lg font-medium text-ink">Open exceptions</h2>
            <button
              type="button"
              onClick={() => navigate('investigations')}
              className="text-sm font-medium text-action hover:text-action"
            >
              Investigations
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-hairline text-xs font-medium text-muted">
                <tr>
                  <th className="px-4 py-2.5">Exception</th>
                  <th className="px-4 py-2.5">Supplier</th>
                  <th className="px-4 py-2.5">Severity</th>
                  <th className="px-4 py-2.5 text-right">Variance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {priorityPage.pageRows.map((exc) => (
                  <tr
                    key={exc.id}
                    onClick={() => navigate('investigations', { exceptionId: exc.id })}
                    className="cursor-pointer hover:bg-wash transition-colors"
                  >
                    <td className="px-4 py-2.5">
                      <div className="font-mono font-medium text-action">{exc.id}</div>
                      <div className="text-xs text-muted">{exc.category}</div>
                    </td>
                    <td className="px-4 py-2.5 text-ink font-medium">
                      <div className="truncate max-w-[180px]">{exc.supplierName}</div>
                      <div className="font-mono text-xs text-muted">
                        {exc.invoiceNumber || exc.bankTxnIds[0]}
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      <ExceptionSeverityBadge severity={exc.severity} />
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-medium text-ink tabular-nums">
                      {formatINR(exc.discrepancyAmount || exc.actualAmount, false)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {priorityPage.pager}
        </div>
      </div>
    </div>
  );
};
