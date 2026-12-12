import React from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  FileText,
  Landmark,
  RefreshCw,
  Send,
  ShoppingCart,
  Terminal,
} from 'lucide-react';
import { useFinOps } from '../store/finopsStore';
import { cn, formatDateShort, formatDateTime, formatINR } from '../utils/format';
import {
  ExceptionSeverityBadge,
  ExceptionStatusBadge,
} from '../components/ui/StatusBadge';

export const InvestigationsPage: React.FC = () => {
  const {
    exceptions,
    selectedExceptionId,
    selectException,
    invoices,
    bankTransactions,
    purchaseOrders,
    approvals,
    submitExceptionForApproval,
    rerunInvestigation,
    navigate,
  } = useFinOps();

  const activeException =
    exceptions.find((e) => e.id === selectedExceptionId) || exceptions[0];

  const linkedInvoice = activeException?.invoiceId
    ? invoices.find((i) => i.id === activeException.invoiceId)
    : undefined;
  const linkedBankTxns = activeException
    ? bankTransactions.filter((t) => activeException.bankTxnIds.includes(t.id))
    : [];
  const linkedPo = activeException?.poNumber
    ? purchaseOrders.find((p) => p.poNumber === activeException.poNumber)
    : undefined;
  const linkedApproval = activeException?.approvalId
    ? approvals.find((a) => a.id === activeException.approvalId)
    : undefined;

  if (!activeException) {
    return (
      <div className="rounded border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
        No exceptions available for investigation.
      </div>
    );
  }

  const canSubmitApproval =
    !activeException.approvalId &&
    (activeException.status === 'open' || activeException.status === 'investigating');

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Left Queue Selector */}
      <div className="lg:col-span-4 xl:col-span-3">
        <div className="rounded border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-3.5 py-2.5 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-900">
              Exception Cases ({exceptions.length})
            </span>
            <span className="text-[11px] text-slate-500">Select to inspect</span>
          </div>
          <div className="divide-y divide-slate-100 max-h-[760px] overflow-y-auto">
            {exceptions.map((exc) => {
              const isSelected = exc.id === activeException.id;
              return (
                <button
                  key={exc.id}
                  type="button"
                  onClick={() => selectException(exc.id)}
                  className={cn(
                    'w-full px-3.5 py-3 text-left transition-colors',
                    isSelected
                      ? 'bg-blue-50/70 border-l-2 border-blue-700'
                      : 'hover:bg-slate-50'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-900">
                      {exc.id}
                    </span>
                    <ExceptionSeverityBadge severity={exc.severity} />
                  </div>
                  <div className="mt-1 truncate text-xs font-medium text-slate-800">
                    {exc.supplierName}
                  </div>
                  <div className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">
                    {exc.category} · {exc.invoiceNumber || exc.bankTxnIds[0]}
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <ExceptionStatusBadge status={exc.status} />
                    <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                      {formatINR(exc.discrepancyAmount, false)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right Investigation Dossier */}
      <div className="lg:col-span-8 xl:col-span-9 space-y-4">
        {/* Header Dossier Card */}
        <div className="rounded border border-slate-200 bg-white p-5">
          <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm font-semibold text-slate-900">
                  {activeException.id}
                </span>
                <ExceptionStatusBadge status={activeException.status} />
                <ExceptionSeverityBadge severity={activeException.severity} />
                <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                  {activeException.category}
                </span>
              </div>
              <h2 className="mt-2 text-base font-semibold text-slate-900">
                {activeException.title}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Detected {formatDateTime(activeException.detectedAt)} · Counterparty:{' '}
                <span className="font-medium text-slate-700">
                  {activeException.supplierName}
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => rerunInvestigation(activeException.id)}
                className="inline-flex items-center gap-1.5 rounded border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw className="h-3.5 w-3.5 text-slate-500" />
                <span>Re-Verify Evidence</span>
              </button>

              {canSubmitApproval && (
                <button
                  type="button"
                  onClick={() => submitExceptionForApproval(activeException.id)}
                  className="inline-flex items-center gap-1.5 rounded bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Submit for Approval</span>
                </button>
              )}

              {linkedApproval && (
                <button
                  type="button"
                  onClick={() => navigate('approvals')}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold',
                    linkedApproval.status === 'PENDING'
                      ? 'bg-amber-600 text-white hover:bg-amber-700'
                      : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  )}
                >
                  <span>
                    {linkedApproval.status === 'PENDING'
                      ? `Review ${linkedApproval.id}`
                      : `Approval ${linkedApproval.id}`}
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Discrepancy Metrics Strip */}
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded border border-slate-200 bg-slate-50/70 p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Expected / Contracted
              </div>
              <div className="mt-1 font-mono text-base font-semibold text-slate-900 tabular-nums">
                {formatINR(activeException.expectedAmount)}
              </div>
            </div>
            <div className="rounded border border-slate-200 bg-slate-50/70 p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Actual / Billed / Settled
              </div>
              <div className="mt-1 font-mono text-base font-semibold text-slate-900 tabular-nums">
                {formatINR(activeException.actualAmount)}
              </div>
            </div>
            <div className="rounded border border-red-200 bg-red-50/60 p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-red-800">
                Amount Discrepancy
              </div>
              <div className="mt-1 font-mono text-base font-semibold text-red-700 tabular-nums">
                {formatINR(activeException.discrepancyAmount)}
              </div>
            </div>
          </div>

          {/* Linked 3-Way Records */}
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
            {/* Supplier & Invoice */}
            <div className="rounded border border-slate-200 p-3 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-slate-800 mb-2">
                <FileText className="h-3.5 w-3.5 text-blue-700" />
                <span>Supplier & Invoice</span>
              </div>
              {linkedInvoice ? (
                <dl className="space-y-1">
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Invoice No</dt>
                    <dd className="font-mono font-medium text-slate-900">
                      {linkedInvoice.invoiceNumber}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">GSTIN</dt>
                    <dd className="font-mono text-slate-800">{linkedInvoice.supplierGstin}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Date / HSN</dt>
                    <dd className="font-mono text-slate-700">
                      {formatDateShort(linkedInvoice.date)} · {linkedInvoice.hsnSac}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Invoice Total</dt>
                    <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                      {formatINR(linkedInvoice.totalAmount)}
                    </dd>
                  </div>
                </dl>
              ) : (
                <p className="text-slate-500">
                  {activeException.invoiceNumber || 'No supplier invoice associated (bank fee / unbilled debit).'}
                </p>
              )}
            </div>

            {/* Related Bank Transactions */}
            <div className="rounded border border-slate-200 p-3 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-slate-800 mb-2">
                <Landmark className="h-3.5 w-3.5 text-blue-700" />
                <span>Related Bank Transactions</span>
              </div>
              {linkedBankTxns.length > 0 ? (
                <div className="space-y-2">
                  {linkedBankTxns.map((txn) => (
                    <dl key={txn.id} className="space-y-1">
                      <div className="flex justify-between gap-2">
                        <dt className="text-slate-500">UTR</dt>
                        <dd className="font-mono font-medium text-slate-900 truncate max-w-[140px]">
                          {txn.utr}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-slate-500">Channel</dt>
                        <dd className="text-slate-800">
                          {txn.channel} · {txn.bankAccount}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-slate-500">Date</dt>
                        <dd className="font-mono text-slate-700">{formatDateShort(txn.date)}</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-slate-500">Settled</dt>
                        <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                          {formatINR(txn.amount)}
                        </dd>
                      </div>
                    </dl>
                  ))}
                </div>
              ) : (
                <p className="text-slate-500">
                  Payment held — no bank settlement released against this invoice.
                </p>
              )}
            </div>

            {/* Purchase Order Info */}
            <div className="rounded border border-slate-200 p-3 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-slate-800 mb-2">
                <ShoppingCart className="h-3.5 w-3.5 text-blue-700" />
                <span>Purchase Order & GRN</span>
              </div>
              {linkedPo ? (
                <dl className="space-y-1">
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">PO Number</dt>
                    <dd className="font-mono font-medium text-slate-900">{linkedPo.poNumber}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">GRN Ref</dt>
                    <dd className="font-mono text-slate-800">{linkedPo.grnNumber}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Qty (Ord/Rec)</dt>
                    <dd className="font-mono text-slate-800">
                      {linkedPo.orderedQty} / {linkedPo.receivedQty}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">PO Value</dt>
                    <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                      {formatINR(linkedPo.totalAmount)}
                    </dd>
                  </div>
                </dl>
              ) : (
                <p className="text-slate-500">No purchase order linked to this debit.</p>
              )}
            </div>
          </div>
        </div>

        {/* Evidence, Root Cause, Agent Confidence & Proposed Resolution */}
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <div className="rounded border border-slate-200 bg-white p-4 space-y-4">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Evidence Collected
              </h3>
              <ul className="mt-2.5 space-y-2">
                {activeException.evidence.map((ev, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-xs text-slate-700">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span className="leading-relaxed">{ev}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="border-t border-slate-100 pt-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Suspected Root Cause
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-800">
                {activeException.suspectedRootCause}
              </p>
            </div>
          </div>

          <div className="rounded border border-slate-200 bg-white p-4 space-y-4">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Agent Confidence & Rationale
                </h3>
                <span className="font-mono text-sm font-semibold text-blue-700 tabular-nums">
                  {activeException.agentConfidence}%
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded bg-slate-100">
                <div
                  className={cn(
                    'h-full rounded',
                    activeException.agentConfidence >= 95
                      ? 'bg-emerald-600'
                      : activeException.agentConfidence >= 90
                      ? 'bg-blue-700'
                      : 'bg-amber-600'
                  )}
                  style={{ width: `${activeException.agentConfidence}%` }}
                />
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-700">
                {activeException.confidenceExplanation}
              </p>
            </div>

            <div className="border-t border-slate-100 pt-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Proposed Resolution
                </h3>
                <span className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-800">
                  {activeException.proposedActionType}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-800">
                {activeException.proposedResolution}
              </p>

              {activeException.verificationResult && (
                <div className="mt-3 rounded border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-900">
                  <span className="font-semibold">Post-Execution Status: </span>
                  {activeException.verificationResult}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Chronological Investigation Timeline */}
        <div className="rounded border border-slate-200 bg-white p-4">
          <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Chronological Investigation Timeline
              </h3>
              <p className="text-xs text-slate-500">
                Step-by-step agent actions, diagnostic tool calls, and verification checkpoints
              </p>
            </div>
            <span className="font-mono text-[11px] text-slate-500">
              {activeException.timeline.length} steps logged
            </span>
          </div>

          <div className="mt-4 space-y-0">
            {activeException.timeline.map((step, index) => {
              const isLast = index === activeException.timeline.length - 1;
              return (
                <div key={step.id} className="relative flex gap-3 pb-4">
                  {!isLast && (
                    <span
                      className="absolute left-[9px] top-5 bottom-0 w-px bg-slate-200"
                      aria-hidden="true"
                    />
                  )}
                  <span
                    className={cn(
                      'mt-1 h-[19px] w-[19px] shrink-0 rounded-full border-2 flex items-center justify-center bg-white',
                      step.status === 'completed'
                        ? 'border-emerald-600'
                        : step.status === 'warning'
                        ? 'border-amber-500'
                        : 'border-blue-700'
                    )}
                  >
                    <span
                      className={cn(
                        'h-2 w-2 rounded-full',
                        step.status === 'completed'
                          ? 'bg-emerald-600'
                          : step.status === 'warning'
                          ? 'bg-amber-500'
                          : 'bg-blue-700'
                      )}
                    />
                  </span>

                  <div className="flex-1 min-w-0 rounded border border-slate-200 bg-slate-50/50 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-slate-900">{step.agent}</span>
                        <span className="text-xs text-slate-700">— {step.action}</span>
                      </div>
                      <span className="font-mono text-[11px] text-slate-400">
                        {formatDateTime(step.timestamp)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{step.detail}</p>
                    {step.toolCall && (
                      <div className="mt-2 inline-flex items-center gap-1.5 rounded border border-slate-200 bg-white px-2 py-1 font-mono text-[11px] text-slate-700">
                        <Terminal className="h-3 w-3 text-slate-400" />
                        <span>{step.toolCall}</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
