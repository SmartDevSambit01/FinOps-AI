import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  X,
} from 'lucide-react';
import { useFinOps } from '../store/finopsStore';
import { ApprovalRequest } from '../types/finops';
import { cn, formatDateTime, formatINR } from '../utils/format';
import { ApprovalStatusBadge, Badge } from '../components/ui/StatusBadge';

type ApprovalTab = 'pending' | 'decided' | 'all';

export const ApprovalsPage: React.FC = () => {
  const { approvals, period, approveRequest, rejectRequest, navigate } = useFinOps();
  const [tab, setTab] = useState<ApprovalTab>('pending');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  const periodApprovals = useMemo(
    () =>
      approvals.filter(
        (a) => period === 'all' || period === 'Q3-FY27' || a.period === period
      ),
    [approvals, period]
  );

  const visibleApprovals = useMemo(() => {
    if (tab === 'pending') return periodApprovals.filter((a) => a.status === 'PENDING');
    if (tab === 'decided') return periodApprovals.filter((a) => a.status !== 'PENDING');
    return periodApprovals;
  }, [periodApprovals, tab]);

  const pendingCount = periodApprovals.filter((a) => a.status === 'PENDING').length;
  const pendingValue = periodApprovals
    .filter((a) => a.status === 'PENDING')
    .reduce((s, a) => s + a.financialImpact, 0);

  const handleConfirmReject = (apr: ApprovalRequest) => {
    if (rejectionReason.trim().length < 3) return;
    rejectRequest(apr.id, rejectionReason.trim());
    setRejectingId(null);
    setRejectionReason('');
  };

  return (
    <div className="space-y-8">
      {/* Summary & Tabs */}
      <div className="flex flex-col gap-3 border-t border-ink pt-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'pending', label: `To review (${pendingCount})` },
              {
                id: 'decided',
                label: `Decided (${periodApprovals.length - pendingCount})`,
              },
              { id: 'all', label: `All (${periodApprovals.length})` },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTab(opt.id)}
              className={cn(
                'rounded-full px-3 py-1.5 text-sm font-medium border transition-colors',
                tab === opt.id
                  ? 'border-primary bg-wash text-action'
                  : 'border-hairline bg-white text-soft hover:bg-stone/40'
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 text-sm">
          <div className="text-muted">
            Amount awaiting approval:{' '}
            <span className="font-mono font-medium text-ink tabular-nums">
              {formatINR(pendingValue)}
            </span>
          </div>
        </div>
      </div>

      {/* Approval Cards */}
      <div className="space-y-8">
        {visibleApprovals.map((apr) => {
          const isPending = apr.status === 'PENDING';
          const isRejecting = rejectingId === apr.id;

          return (
            <div
              key={apr.id}
              className="border-t border-ink pt-4"
            >
              <div className="flex flex-col gap-3 border-b border-line pb-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-medium text-ink">
                      {apr.id}
                    </span>
                    <ApprovalStatusBadge status={apr.status} />
                    <span className="rounded-full border border-coral px-2.5 py-0.5 text-xs text-ink">
                      {apr.actionType}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        navigate('investigations', { exceptionId: apr.exceptionId })
                      }
                      className="inline-flex items-center gap-0.5 font-mono text-xs font-medium text-action hover:underline"
                    >
                      <span>{apr.exceptionId}</span>
                      <ArrowUpRight className="h-3 w-3" />
                    </button>
                  </div>
                  <h3 className="text-lg font-medium text-ink">{apr.title}</h3>
                  <div className="text-sm text-muted">
                    Requested by{' '}
                    <span className="font-medium text-soft">
                      {apr.requestedByName || apr.requestingAgent}
                    </span>{' '}
                    · {formatDateTime(apr.requestedAt)} · Counterparty:{' '}
                    <span className="font-medium text-soft">{apr.supplierName}</span>
                  </div>
                </div>

                <div className="rounded border border-hairline bg-stone/40 px-3.5 py-2 text-right shrink-0">
                  <div className="text-xs font-medium text-muted">
                    Amount
                  </div>
                  <div className="font-mono text-base font-medium text-ink tabular-nums">
                    {formatINR(apr.financialImpact)}
                  </div>
                </div>
              </div>

              {/* Action, Reason, and Supporting Evidence */}
              <div className="mt-4 grid grid-cols-1 gap-10 lg:grid-cols-12">
                <div className="lg:col-span-7 space-y-3">
                  <div>
                    <div className="text-xs font-medium text-muted">
                      Action
                    </div>
                    <div className="mt-1 rounded border border-hairline bg-stone/40 px-3 py-2 text-sm font-medium text-ink">
                      {apr.pendingAction}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-medium text-muted">
                      Why
                    </div>
                    <p className="mt-1 text-sm leading-relaxed text-soft">{apr.reason}</p>
                    <p className="mt-1 text-xs text-muted">{apr.impactNote}</p>
                  </div>
                </div>

                <div className="lg:col-span-5">
                  <div className="text-xs font-medium text-muted mb-1.5">
                    Evidence
                  </div>
                  <div className="rounded border border-hairline divide-y divide-line text-sm">
                    {apr.supportingEvidence.map((item) => (
                      <div
                        key={item.label}
                        className="flex items-center justify-between gap-2 px-3 py-2"
                      >
                        <span className="text-muted">{item.label}</span>
                        <span className="font-mono font-medium text-ink text-right">
                          {item.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Interactive Decision Workflow */}
              {isPending ? (
                <div className="mt-4 border-t border-line pt-4">
                  {!isRejecting ? (
                    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                      <input
                        type="text"
                        value={notes[apr.id] || ''}
                        onChange={(e) =>
                          setNotes((prev) => ({ ...prev, [apr.id]: e.target.value }))
                        }
                        placeholder="Add a note (optional), such as what you checked"
                        className="h-10 w-full sm:flex-1 rounded-xs border border-hairline bg-white px-3 text-sm text-ink placeholder:text-muted focus:border-action/30 focus:outline-none"
                      />
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setRejectingId(apr.id);
                            setRejectionReason('');
                          }}
                          className="inline-flex items-center gap-1.5 rounded-full border border-bad/25 bg-white px-3.5 py-1.5 text-sm font-medium text-bad hover:bg-bad/5"
                        >
                          <X className="h-3.5 w-3.5" />
                          <span>Reject</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => approveRequest(apr.id, notes[apr.id] || '')}
                          className="inline-flex items-center gap-1.5 rounded-full bg-good px-3.5 py-1.5 text-sm font-medium text-white hover:bg-good/90"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>Approve and run</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded border border-bad/25 bg-bad/5 p-3 space-y-2.5">
                      <div className="text-sm font-medium text-bad">
                        Why are you rejecting it? This goes in the audit log ({apr.id})
                      </div>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                          type="text"
                          value={rejectionReason}
                          onChange={(e) => setRejectionReason(e.target.value)}
                          placeholder="For example, ask the vendor for a credit note first"
                          className="h-10 w-full sm:flex-1 rounded-xs border border-bad/25 bg-white px-3 text-sm text-ink focus:border-bad/25 focus:outline-none"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setRejectingId(null)}
                            className="rounded border border-hairline bg-white px-3 py-1.5 text-sm font-medium text-soft hover:bg-stone/40"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={rejectionReason.trim().length < 3}
                            onClick={() => handleConfirmReject(apr)}
                            className={cn(
                              'rounded-full px-3 py-1.5 text-sm font-medium text-white',
                              rejectionReason.trim().length < 3
                                ? 'bg-bad/40 cursor-not-allowed'
                                : 'bg-bad hover:bg-bad/90'
                            )}
                          >
                            Confirm rejection
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="mt-4 border-t border-line pt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between text-sm">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      {apr.status === 'VERIFIED' || apr.status === 'EXECUTED' ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-good" />
                      ) : (
                        <X className="h-3.5 w-3.5 text-bad" />
                      )}
                      <span className="font-medium text-ink">
                        {apr.executionOutcome}
                      </span>
                    </div>
                    <div className="text-xs text-muted">
                      Decided by {apr.decidedBy} on{' '}
                      {apr.decidedAt ? formatDateTime(apr.decidedAt) : '-'}
                      {apr.decisionNote ? ` · Note: "${apr.decisionNote}"` : ''}
                    </div>
                  </div>
                  {apr.verificationStatus === 'verified' && (
                    <Badge variant="green">
                      Verified result
                    </Badge>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {visibleApprovals.length === 0 && (
          <div className="rounded border border-hairline bg-white p-8 text-center text-sm text-muted">
            Nothing to show here.
          </div>
        )}
      </div>
    </div>
  );
};
