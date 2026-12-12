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
      <div className="rounded border border-hairline bg-white p-8 text-center text-sm text-muted">
        There are no exceptions to investigate.
      </div>
    );
  }

  const canSubmitApproval =
    !activeException.approvalId &&
    (activeException.status === 'open' || activeException.status === 'investigating');

  return (
    <div className="grid grid-cols-1 gap-10 xl:grid-cols-12">
      {/* Left Queue Selector */}
      <div className="xl:col-span-4 2xl:col-span-3">
        <div className="border-t border-ink">
          <div className="border-b border-hairline px-3.5 py-2.5 flex items-center justify-between">
            <span className="text-sm font-medium text-ink">
              Exceptions ({exceptions.length})
            </span>
            <span className="text-xs text-muted">Pick one</span>
          </div>
          <div className="divide-y divide-line max-h-[760px] overflow-y-auto">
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
                      ? 'bg-wash border-l-2 border-primary'
                      : 'hover:bg-stone/40'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-medium text-ink">
                      {exc.id}
                    </span>
                    <ExceptionSeverityBadge severity={exc.severity} />
                  </div>
                  <div className="mt-1 truncate text-sm font-medium text-ink">
                    {exc.supplierName}
                  </div>
                  <div className="mt-0.5 line-clamp-1 text-xs text-muted">
                    {exc.category} · {exc.invoiceNumber || exc.bankTxnIds[0]}
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <ExceptionStatusBadge status={exc.status} />
                    <span className="font-mono text-sm font-medium text-ink tabular-nums">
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
      <div className="xl:col-span-8 2xl:col-span-9 space-y-4">
        {/* Header Dossier Card */}
        <div className="border-t border-ink pt-4">
          <div className="flex flex-col gap-3 border-b border-line pb-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm font-medium text-ink">
                  {activeException.id}
                </span>
                <ExceptionStatusBadge status={activeException.status} />
                <ExceptionSeverityBadge severity={activeException.severity} />
                <span className="rounded-full border border-coral px-2.5 py-0.5 text-xs text-ink">
                  {activeException.category}
                </span>
              </div>
              <h2 className="mt-2 text-base font-medium text-ink">
                {activeException.title}
              </h2>
              <p className="mt-0.5 text-sm text-muted">
                Detected {formatDateTime(activeException.detectedAt)} · Counterparty:{' '}
                <span className="font-medium text-soft">
                  {activeException.supplierName}
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => rerunInvestigation(activeException.id)}
                className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-white px-3 py-1.5 text-sm font-medium text-soft hover:bg-stone/40"
              >
                <RefreshCw className="h-3.5 w-3.5 text-muted" />
                <span>Check evidence again</span>
              </button>

              {canSubmitApproval && (
                <button
                  type="button"
                  onClick={() => submitExceptionForApproval(activeException.id)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-sm font-medium text-white hover:bg-black"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Send for approval</span>
                </button>
              )}

              {linkedApproval && (
                <button
                  type="button"
                  onClick={() => navigate('approvals')}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium',
                    linkedApproval.status === 'PENDING'
                      ? 'bg-warn text-white hover:bg-warn/90'
                      : 'border border-hairline bg-stone/40 text-soft hover:bg-stone'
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
            <div className="rounded border border-hairline bg-stone/40 p-3">
              <div className="text-xs font-medium text-muted">
                Expected
              </div>
              <div className="mt-1 font-mono text-base font-medium text-ink tabular-nums">
                {formatINR(activeException.expectedAmount)}
              </div>
            </div>
            <div className="rounded border border-hairline bg-stone/40 p-3">
              <div className="text-xs font-medium text-muted">
                Actual
              </div>
              <div className="mt-1 font-mono text-base font-medium text-ink tabular-nums">
                {formatINR(activeException.actualAmount)}
              </div>
            </div>
            <div className="rounded border border-bad/25 bg-bad/5 p-3">
              <div className="text-xs font-medium text-bad">
                Difference
              </div>
              <div className="mt-1 font-mono text-base font-medium text-bad tabular-nums">
                {formatINR(activeException.discrepancyAmount)}
              </div>
            </div>
          </div>

          {/* Linked 3-Way Records */}
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
            {/* Supplier & Invoice */}
            <div className="rounded border border-hairline p-3 text-sm">
              <div className="flex items-center gap-1.5 font-medium text-ink mb-2">
                <FileText className="h-3.5 w-3.5 text-action" />
                <span>Supplier and invoice</span>
              </div>
              {linkedInvoice ? (
                <dl className="space-y-1">
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">Invoice no.</dt>
                    <dd className="font-mono font-medium text-ink">
                      {linkedInvoice.invoiceNumber}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">GSTIN</dt>
                    <dd className="font-mono text-ink">{linkedInvoice.supplierGstin}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">Date / HSN</dt>
                    <dd className="font-mono text-soft">
                      {formatDateShort(linkedInvoice.date)} · {linkedInvoice.hsnSac}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">Invoice total</dt>
                    <dd className="font-mono font-medium text-ink tabular-nums">
                      {formatINR(linkedInvoice.totalAmount)}
                    </dd>
                  </div>
                </dl>
              ) : (
                <p className="text-muted">
                  {activeException.invoiceNumber || 'No supplier invoice. This is a bank fee or an unbilled debit.'}
                </p>
              )}
            </div>

            {/* Related Bank Transactions */}
            <div className="rounded border border-hairline p-3 text-sm">
              <div className="flex items-center gap-1.5 font-medium text-ink mb-2">
                <Landmark className="h-3.5 w-3.5 text-action" />
                <span>Bank transactions</span>
              </div>
              {linkedBankTxns.length > 0 ? (
                <div className="space-y-2">
                  {linkedBankTxns.map((txn) => (
                    <dl key={txn.id} className="space-y-1">
                      <div className="flex justify-between gap-2">
                        <dt className="text-muted">UTR</dt>
                        <dd className="font-mono font-medium text-ink truncate max-w-[140px]">
                          {txn.utr}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-muted">Channel</dt>
                        <dd className="text-ink">
                          {txn.channel} · {txn.bankAccount}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-muted">Date</dt>
                        <dd className="font-mono text-soft">{formatDateShort(txn.date)}</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-muted">Settled</dt>
                        <dd className="font-mono font-medium text-ink tabular-nums">
                          {formatINR(txn.amount)}
                        </dd>
                      </div>
                    </dl>
                  ))}
                </div>
              ) : (
                <p className="text-muted">
                  Payment is on hold. Nothing has been paid against this invoice.
                </p>
              )}
            </div>

            {/* Purchase Order Info */}
            <div className="rounded border border-hairline p-3 text-sm">
              <div className="flex items-center gap-1.5 font-medium text-ink mb-2">
                <ShoppingCart className="h-3.5 w-3.5 text-action" />
                <span>Purchase order and GRN</span>
              </div>
              {linkedPo ? (
                <dl className="space-y-1">
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">PO number</dt>
                    <dd className="font-mono font-medium text-ink">{linkedPo.poNumber}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">GRN ref</dt>
                    <dd className="font-mono text-ink">{linkedPo.grnNumber}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">Qty (Ord/Rec)</dt>
                    <dd className="font-mono text-ink">
                      {linkedPo.orderedQty} / {linkedPo.receivedQty}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">PO value</dt>
                    <dd className="font-mono font-medium text-ink tabular-nums">
                      {formatINR(linkedPo.totalAmount)}
                    </dd>
                  </div>
                </dl>
              ) : (
                <p className="text-muted">No purchase order is linked to this debit.</p>
              )}
            </div>
          </div>
        </div>

        {/* Evidence, Root Cause, Agent Confidence & Proposed Resolution */}
        <div className="grid grid-cols-1 gap-10 xl:grid-cols-2">
          <div className="border-t border-ink pt-4 space-y-4">
            <div>
              <h3 className="text-lg font-medium text-muted">
                Evidence
              </h3>
              <ul className="mt-2.5 space-y-2">
                {activeException.evidence.map((ev, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-sm text-soft">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-good" />
                    <span className="leading-relaxed">{ev}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="border-t border-line pt-3">
              <h3 className="text-lg font-medium text-muted">
                Likely cause
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink">
                {activeException.suspectedRootCause}
              </p>
            </div>
          </div>

          <div className="border-t border-ink pt-4 space-y-4">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-medium text-muted">
                  How sure the agent is
                </h3>
                <span className="font-mono text-sm font-medium text-action tabular-nums">
                  {activeException.agentConfidence}%
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded bg-stone">
                <div
                  className={cn(
                    'h-full rounded',
                    activeException.agentConfidence >= 95
                      ? 'bg-good'
                      : activeException.agentConfidence >= 90
                      ? 'bg-primary'
                      : 'bg-warn'
                  )}
                  style={{ width: `${activeException.agentConfidence}%` }}
                />
              </div>
              <p className="mt-2 text-sm leading-relaxed text-soft">
                {activeException.confidenceExplanation}
              </p>
            </div>

            <div className="border-t border-line pt-3">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-medium text-muted">
                  Proposed fix
                </h3>
                <span className="rounded border border-action/30 bg-wash px-2 py-0.5 text-xs font-medium text-action">
                  {activeException.proposedActionType}
                </span>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-ink">
                {activeException.proposedResolution}
              </p>

              {activeException.verificationResult && (
                <div className="mt-3 rounded border border-good/25 bg-good/5 p-2.5 text-sm text-good">
                  <span className="font-medium">Status after the fix: </span>
                  {activeException.verificationResult}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Chronological Investigation Timeline */}
        <div className="border-t border-ink pt-4">
          <div className="border-b border-line pb-3 flex items-center justify-between">
            <div>
              <h3 className="text-lg font-medium text-ink">
                Timeline
              </h3>
              <p className="text-sm text-muted">
                What the agents did, in order
              </p>
            </div>
            <span className="font-mono text-xs text-muted">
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
                      className="absolute left-[9px] top-5 bottom-0 w-px bg-stone"
                      aria-hidden="true"
                    />
                  )}
                  <span
                    className={cn(
                      'mt-1 h-[19px] w-[19px] shrink-0 rounded-full border-2 flex items-center justify-center bg-white',
                      step.status === 'completed'
                        ? 'border-good/25'
                        : step.status === 'warning'
                        ? 'border-warn/25'
                        : 'border-primary'
                    )}
                  >
                    <span
                      className={cn(
                        'h-2 w-2 rounded-full',
                        step.status === 'completed'
                          ? 'bg-good'
                          : step.status === 'warning'
                          ? 'bg-warn'
                          : 'bg-primary'
                      )}
                    />
                  </span>

                  <div className="flex-1 min-w-0 border-b border-line pb-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-ink">{step.agent}</span>
                        <span className="text-sm text-soft">· {step.action}</span>
                      </div>
                      <span className="font-mono text-xs text-muted">
                        {formatDateTime(step.timestamp)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-soft">{step.detail}</p>
                    {step.toolCall && (
                      <div className="mt-2 inline-flex max-w-full items-center gap-1.5 break-all rounded-xs border border-hairline bg-white px-2 py-1 font-mono text-xs text-soft">
                        <Terminal className="h-3 w-3 text-muted" />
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
