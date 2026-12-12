import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  ShieldCheck,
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
    <div className="space-y-4">
      {/* Summary & Tabs */}
      <div className="flex flex-col gap-3 rounded border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'pending', label: `Pending Review (${pendingCount})` },
              {
                id: 'decided',
                label: `Completed & Rejected (${periodApprovals.length - pendingCount})`,
              },
              { id: 'all', label: `All Requests (${periodApprovals.length})` },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTab(opt.id)}
              className={cn(
                'rounded px-3 py-1.5 text-xs font-semibold border transition-colors',
                tab === opt.id
                  ? 'border-blue-700 bg-blue-50 text-blue-800'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 text-xs">
          <div className="text-slate-500">
            Pending Financial Impact:{' '}
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {formatINR(pendingValue)}
            </span>
          </div>
        </div>
      </div>

      {/* Approval Cards */}
      <div className="space-y-4">
        {visibleApprovals.map((apr) => {
          const isPending = apr.status === 'PENDING';
          const isRejecting = rejectingId === apr.id;

          return (
            <div
              key={apr.id}
              className="rounded border border-slate-200 bg-white p-5"
            >
              <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-900">
                      {apr.id}
                    </span>
                    <ApprovalStatusBadge status={apr.status} />
                    <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                      {apr.actionType}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        navigate('investigations', { exceptionId: apr.exceptionId })
                      }
                      className="inline-flex items-center gap-0.5 font-mono text-[11px] font-medium text-blue-700 hover:underline"
                    >
                      <span>{apr.exceptionId}</span>
                      <ArrowUpRight className="h-3 w-3" />
                    </button>
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900">{apr.title}</h3>
                  <div className="text-xs text-slate-500">
                    Requested by{' '}
                    <span className="font-medium text-slate-700">
                      {apr.requestedByName || apr.requestingAgent}
                    </span>{' '}
                    · {formatDateTime(apr.requestedAt)} · Counterparty:{' '}
                    <span className="font-medium text-slate-700">{apr.supplierName}</span>
                  </div>
                </div>

                <div className="rounded border border-slate-200 bg-slate-50 px-3.5 py-2 text-right shrink-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Financial Impact
                  </div>
                  <div className="font-mono text-base font-semibold text-slate-900 tabular-nums">
                    {formatINR(apr.financialImpact)}
                  </div>
                </div>
              </div>

              {/* Action, Reason, and Supporting Evidence */}
              <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="lg:col-span-7 space-y-3">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Pending Action
                    </div>
                    <div className="mt-1 rounded border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-900">
                      {apr.pendingAction}
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Reason for Proposed Action
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-700">{apr.reason}</p>
                    <p className="mt-1 text-[11px] text-slate-500">{apr.impactNote}</p>
                  </div>
                </div>

                <div className="lg:col-span-5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                    Supporting Evidence
                  </div>
                  <div className="rounded border border-slate-200 divide-y divide-slate-100 text-xs">
                    {apr.supportingEvidence.map((item) => (
                      <div
                        key={item.label}
                        className="flex items-center justify-between gap-2 px-3 py-2"
                      >
                        <span className="text-slate-500">{item.label}</span>
                        <span className="font-mono font-medium text-slate-900 text-right">
                          {item.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Interactive Decision Workflow */}
              {isPending ? (
                <div className="mt-4 border-t border-slate-100 pt-4">
                  {!isRejecting ? (
                    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                      <input
                        type="text"
                        value={notes[apr.id] || ''}
                        onChange={(e) =>
                          setNotes((prev) => ({ ...prev, [apr.id]: e.target.value }))
                        }
                        placeholder="Optional approval verification note (e.g., checked Form 26Q / GRN)…"
                        className="h-8 flex-1 rounded border border-slate-200 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                      />
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setRejectingId(apr.id);
                            setRejectionReason('');
                          }}
                          className="inline-flex items-center gap-1.5 rounded border border-red-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                        >
                          <X className="h-3.5 w-3.5" />
                          <span>Reject</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => approveRequest(apr.id, notes[apr.id] || '')}
                          className="inline-flex items-center gap-1.5 rounded bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>Approve & Execute</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded border border-red-200 bg-red-50/70 p-3 space-y-2.5">
                      <div className="text-xs font-semibold text-red-900">
                        Specify Rejection Reason for Audit Trail ({apr.id})
                      </div>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                          type="text"
                          value={rejectionReason}
                          onChange={(e) => setRejectionReason(e.target.value)}
                          placeholder="Reason for rejecting proposed action (e.g., request vendor credit note first)…"
                          className="h-8 flex-1 rounded border border-red-200 bg-white px-3 text-xs text-slate-900 focus:border-red-600 focus:outline-none"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setRejectingId(null)}
                            className="rounded border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={rejectionReason.trim().length < 3}
                            onClick={() => handleConfirmReject(apr)}
                            className={cn(
                              'rounded px-3 py-1.5 text-xs font-semibold text-white',
                              rejectionReason.trim().length < 3
                                ? 'bg-red-300 cursor-not-allowed'
                                : 'bg-red-700 hover:bg-red-800'
                            )}
                          >
                            Confirm Rejection
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="mt-4 border-t border-slate-100 pt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between text-xs">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      {apr.status === 'VERIFIED' || apr.status === 'EXECUTED' ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                      ) : (
                        <X className="h-3.5 w-3.5 text-red-700" />
                      )}
                      <span className="font-medium text-slate-900">
                        {apr.executionOutcome}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Decided by {apr.decidedBy} on{' '}
                      {apr.decidedAt ? formatDateTime(apr.decidedAt) : '—'}
                      {apr.decisionNote ? ` · Note: "${apr.decisionNote}"` : ''}
                    </div>
                  </div>
                  {apr.verificationStatus === 'verified' && (
                    <Badge variant="green" icon={<ShieldCheck className="h-3 w-3" />}>
                      Verified Outcome
                    </Badge>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {visibleApprovals.length === 0 && (
          <div className="rounded border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
            No approval requests in this view.
          </div>
        )}
      </div>
    </div>
  );
};
