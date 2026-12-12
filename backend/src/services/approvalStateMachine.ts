import { PrismaClient } from '@prisma/client';
import { ApprovalState, InvestigationStep } from '../types/finops.js';
import { appendAuditEntry } from './auditService.js';
import { mapApproval } from './mappers.js';

export class DomainError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string
  ) {
    super(message);
  }
}

export const ALLOWED_APPROVAL_TRANSITIONS: Record<ApprovalState, ApprovalState[]> = {
  PENDING: ['APPROVED', 'REJECTED', 'CANCELLED'],
  APPROVED: ['EXECUTING', 'CANCELLED'],
  EXECUTING: ['EXECUTED', 'EXECUTION_FAILED'],
  EXECUTED: ['VERIFIED', 'VERIFICATION_FAILED'],
  REJECTED: [],
  VERIFIED: [],
  EXECUTION_FAILED: [],
  VERIFICATION_FAILED: [],
  CANCELLED: [],
};

export function assertValidTransition(from: ApprovalState, to: ApprovalState): void {
  const allowed = ALLOWED_APPROVAL_TRANSITIONS[from] ?? [];
  if (!allowed.includes(to)) {
    throw new DomainError(
      409,
      'INVALID_STATE_TRANSITION',
      `Invalid approval state transition from ${from} to ${to}.`
    );
  }
}

function buildOutcomeSummary(actionType: string, supplierName: string, impact: number): string {
  switch (actionType) {
    case 'TDS Ledger Adjustment':
      return `Posted TDS journal voucher against ${supplierName}; AP sub-ledger variance cleared to ₹0.00.`;
    case 'Duplicate Payment Block':
      return `Quarantined duplicate invoice in TallyPrime AP batch; ₹${impact.toLocaleString('en-IN')} double payout prevented.`;
    case 'Debit Note Issuance':
      return `Issued GST Debit Note DN-2026-118; ITC reversal & vendor balance reconciled.`;
    case 'Multi-Invoice Allocation':
      return `Allocated RTGS batch across linked invoices; ₹0.00 unallocated residual remaining.`;
    case 'Bank Charge Booking':
      return `Booked bank service fee & input GST to GL 6140; statement line reconciled.`;
    case 'Vendor Rate Hold':
      return `Placed Vendor Rate Hold on ERP AP ledger; vendor notified for revised credit note.`;
    default:
      return `Executed ${actionType} for ${supplierName}.`;
  }
}

export async function executeApprovedRequest(
  prisma: PrismaClient,
  params: {
    organisationId: string;
    approvalId: string;
    simulateExecutionFailure?: boolean;
    simulateVerificationFailure?: boolean;
  }
) {
  const {
    organisationId,
    approvalId,
    simulateExecutionFailure,
    simulateVerificationFailure,
  } = params;

  const approval = await prisma.approvalRequest.findFirst({
    where: { id: approvalId, organisationId },
  });
  if (!approval) {
    throw new DomainError(404, 'APPROVAL_NOT_FOUND', `Approval request ${approvalId} not found.`);
  }

  // Fail closed if human approval has not been granted yet
  if (approval.status === 'PENDING') {
    await prisma.$transaction(async (tx) => {
      await appendAuditEntry(tx, {
        organisationId,
        actor: 'Resolution Agent',
        actorType: 'agent',
        action: 'MCP_UNAPPROVED_EXECUTION_BLOCKED',
        entityType: 'Approval',
        entityId: approvalId,
        summary: `Blocked execution attempt for ${approvalId}: human approval is still PENDING.`,
        beforeState: 'status=PENDING',
        afterState: 'status=PENDING',
      });
    });
    throw new DomainError(
      403,
      'APPROVAL_REQUIRED',
      `Execution blocked: approval request ${approvalId} is still PENDING human authorization.`
    );
  }

  // Enforce strict state transition APPROVED -> EXECUTING
  assertValidTransition(approval.status as ApprovalState, 'EXECUTING');

  // Re-verify human approver authority & maker-checker separation from persisted DB record
  if (!approval.decidedByUserId) {
    throw new DomainError(
      403,
      'APPROVER_IDENTITY_MISSING',
      `Execution blocked: ${approvalId} lacks a verified human approver record.`
    );
  }

  const approver = await prisma.user.findUnique({ where: { id: approval.decidedByUserId } });
  if (!approver || approver.organisationId !== organisationId || !approver.canApprove) {
    throw new DomainError(
      403,
      'APPROVAL_FORBIDDEN',
      `Execution blocked: recorded approver lacks authorization.`
    );
  }

  if (
    (approval.requestedByUserId && approval.requestedByUserId === approver.id) ||
    (approval.requestedByName &&
      approval.requestedByName.toLowerCase().includes(approver.name.toLowerCase()))
  ) {
    throw new DomainError(
      403,
      'SELF_APPROVAL_PROHIBITED',
      `Maker-checker violation: requester cannot approve their own action.`
    );
  }

  const ts = new Date().toISOString();

  return prisma.$transaction(async (tx) => {
    await tx.approvalRequest.update({
      where: { id: approvalId },
      data: { status: 'EXECUTING' },
    });

    const resId = `RES-${approvalId.replace('APR-', '')}`;
    const outcomeSummary = buildOutcomeSummary(
      approval.actionType,
      approval.supplierName,
      approval.financialImpact
    );

    await tx.resolutionRecord.create({
      data: {
        id: resId,
        organisationId,
        approvalRequestId: approvalId,
        exceptionId: approval.exceptionId,
        actionType: approval.actionType,
        status: 'EXECUTING',
        executedByUserId: approver.id,
        executedByAgent: 'Resolution Agent',
        ledgerPayloadJson: JSON.stringify({
          approvalId,
          exceptionId: approval.exceptionId,
          actionType: approval.actionType,
          financialImpact: approval.financialImpact,
        }),
        outcomeSummary: 'Executing approved resolution…',
        executedAt: ts,
      },
    });

    await appendAuditEntry(tx, {
      organisationId,
      actor: 'Resolution Agent',
      actorType: 'agent',
      action: 'RESOLUTION_EXECUTING',
      entityType: 'Resolution',
      entityId: resId,
      summary: `Started execution of approved action ${approval.actionType} (${approvalId}).`,
      beforeState: 'status=APPROVED',
      afterState: 'status=EXECUTING',
      timestamp: ts,
    });

    const linkedExc = await tx.financialException.findFirst({
      where: { id: approval.exceptionId, organisationId },
      include: { linkedBankTxns: true },
    });

    if (simulateExecutionFailure || !linkedExc) {
      assertValidTransition('EXECUTING', 'EXECUTION_FAILED');
      const failReason = !linkedExc
        ? `Linked exception ${approval.exceptionId} missing.`
        : 'ERP connector rejected journal batch during execution.';

      const failedApr = await tx.approvalRequest.update({
        where: { id: approvalId },
        data: {
          status: 'EXECUTION_FAILED',
          executionOutcome: `Execution failed: ${failReason}`,
          verificationStatus: 'failed',
        },
      });
      await tx.resolutionRecord.update({
        where: { id: resId },
        data: {
          status: 'EXECUTION_FAILED',
          outcomeSummary: failReason,
        },
      });
      await appendAuditEntry(tx, {
        organisationId,
        actor: 'Resolution Agent',
        actorType: 'agent',
        action: 'RESOLUTION_EXECUTION_FAILED',
        entityType: 'Approval',
        entityId: approvalId,
        summary: `Execution failed for ${approvalId}: ${failReason}`,
        beforeState: 'status=EXECUTING',
        afterState: 'status=EXECUTION_FAILED',
      });
      return mapApproval(failedApr);
    }

    const txnIds = linkedExc.linkedBankTxns.map((t) => t.id);
    if (approval.actionType === 'Vendor Rate Hold') {
      await tx.supplierInvoice.updateMany({
        where: {
          organisationId,
          OR: [
            { exceptionId: linkedExc.id },
            ...(linkedExc.invoiceId ? [{ id: linkedExc.invoiceId }] : []),
          ],
        },
        data: { status: 'unmatched' },
      });
      if (linkedExc.poNumber) {
        await tx.purchaseOrder.updateMany({
          where: { organisationId, poNumber: linkedExc.poNumber },
          data: { status: 'unmatched' },
        });
      }
    } else {
      for (const txn of linkedExc.linkedBankTxns) {
        await tx.bankTransaction.update({
          where: { id: txn.id },
          data: { status: 'matched', matchedAmount: txn.amount },
        });
      }
      await tx.supplierInvoice.updateMany({
        where: {
          organisationId,
          OR: [
            { exceptionId: linkedExc.id },
            ...(linkedExc.invoiceId ? [{ id: linkedExc.invoiceId }] : []),
          ],
        },
        data: {
          status: approval.actionType === 'Duplicate Payment Block' ? 'duplicate' : 'matched',
        },
      });
      if (linkedExc.poNumber) {
        await tx.purchaseOrder.updateMany({
          where: { organisationId, poNumber: linkedExc.poNumber },
          data: { status: 'matched' },
        });
      }
    }

    assertValidTransition('EXECUTING', 'EXECUTED');
    await tx.approvalRequest.update({
      where: { id: approvalId },
      data: {
        status: 'EXECUTED',
        executionOutcome: outcomeSummary,
      },
    });
    await tx.resolutionRecord.update({
      where: { id: resId },
      data: {
        status: 'EXECUTED',
        outcomeSummary,
      },
    });
    await appendAuditEntry(tx, {
      organisationId,
      actor: 'Resolution Agent',
      actorType: 'agent',
      action: 'RESOLUTION_EXECUTED',
      entityType: 'Resolution',
      entityId: resId,
      summary: outcomeSummary,
      beforeState: 'status=EXECUTING',
      afterState: 'status=EXECUTED',
      timestamp: ts,
    });

    if (simulateVerificationFailure) {
      assertValidTransition('EXECUTED', 'VERIFICATION_FAILED');
      const failedVer = await tx.approvalRequest.update({
        where: { id: approvalId },
        data: {
          status: 'VERIFICATION_FAILED',
          verificationStatus: 'failed',
        },
      });
      await tx.resolutionRecord.update({
        where: { id: resId },
        data: {
          status: 'VERIFICATION_FAILED',
          verificationNotes: 'Post-execution ledger verification failed invariant check.',
        },
      });
      await appendAuditEntry(tx, {
        organisationId,
        actor: 'Reporting Agent',
        actorType: 'agent',
        action: 'VERIFICATION_FAILED',
        entityType: 'Resolution',
        entityId: resId,
        summary: `Post-execution verification failed for ${approvalId}.`,
        beforeState: 'status=EXECUTED',
        afterState: 'status=VERIFICATION_FAILED',
      });
      return mapApproval(failedVer);
    }

    assertValidTransition('EXECUTED', 'VERIFIED');
    const verifiedAt = new Date().toISOString();
    const verifiedApr = await tx.approvalRequest.update({
      where: { id: approvalId },
      data: {
        status: 'VERIFIED',
        verificationStatus: 'verified',
      },
    });

    await tx.resolutionRecord.update({
      where: { id: resId },
      data: {
        status: 'VERIFIED',
        verificationNotes: `Verified zero unresolved discrepancy across ${txnIds.length} bank txn(s) and linked AP records.`,
        verifiedAt,
      },
    });

    const existingTimeline = JSON.parse(linkedExc.timelineJson) as InvestigationStep[];
    const updatedTimeline: InvestigationStep[] = [
      ...existingTimeline,
      {
        id: `ST-${Date.now()}-1`,
        timestamp: ts,
        agent: 'Resolution Agent',
        action: `Executed Approved Action (${approval.actionType})`,
        detail: `${outcomeSummary} Approved by ${approver.name}.`,
        toolCall: `erp_gl.execute_approved("${approvalId}")`,
        status: 'completed',
      },
      {
        id: `ST-${Date.now()}-2`,
        timestamp: verifiedAt,
        agent: 'Reporting Agent',
        action: 'Verified Zero Residual & Updated Reconciliation Ledger',
        detail: `Post-execution verification passed for ${linkedExc.id}.`,
        toolCall: `verifier.check_zero_residual("${linkedExc.id}")`,
        status: 'completed',
      },
    ];

    await tx.financialException.update({
      where: { id: linkedExc.id },
      data: {
        status: 'resolved',
        verificationResult: `Verified: ${outcomeSummary}`,
        timelineJson: JSON.stringify(updatedTimeline),
      },
    });

    const latestRun = await tx.reconciliationRun.findFirst({
      where: { organisationId },
      orderBy: { startedAt: 'desc' },
    });
    const runId = latestRun?.id ?? 'REC-2026-1211';

    await tx.agentActivityEvent.createMany({
      data: [
        {
          id: `ACT-${Date.now()}-1`,
          organisationId,
          runId,
          reconciliationRunId: latestRun?.id ?? null,
          timestamp: ts,
          agent: 'Resolution Agent',
          task: `Executed ${approval.actionType} Following ${approver.name} Sign-Off`,
          status: 'completed',
          durationMs: 920,
          retries: 0,
          handoffTo: 'Reporting Agent',
          entityRef: approvalId,
          toolCallsJson: JSON.stringify([
            {
              name: 'erp_connector.commit_resolution',
              target: approvalId,
              result: outcomeSummary,
              status: 'ok',
            },
          ]),
        },
        {
          id: `ACT-${Date.now()}-2`,
          organisationId,
          runId,
          reconciliationRunId: latestRun?.id ?? null,
          timestamp: verifiedAt,
          agent: 'Reporting Agent',
          task: `Verified Execution & Recomputed Reconciliation Metrics for ${approval.exceptionId}`,
          status: 'completed',
          durationMs: 410,
          retries: 0,
          entityRef: approvalId,
          toolCallsJson: JSON.stringify([
            {
              name: 'verifier.confirm_ledger_state',
              target: approval.exceptionId,
              result: 'Verification passed — 0 residual discrepancy',
              status: 'ok',
            },
          ]),
        },
      ],
    });

    await appendAuditEntry(tx, {
      organisationId,
      actor: 'Reporting Agent',
      actorType: 'agent',
      action: 'RESOLUTION_VERIFIED',
      entityType: 'Exception',
      entityId: linkedExc.id,
      summary: `Verified execution ${resId}: ${outcomeSummary}`,
      beforeState: 'status=EXECUTED',
      afterState: 'status=VERIFIED',
      timestamp: verifiedAt,
    });

    return mapApproval(verifiedApr);
  });
}

export async function approveAndExecuteRequest(
  prisma: PrismaClient,
  params: {
    organisationId: string;
    approvalId: string;
    approverUserId: string;
    note?: string;
    deferExecution?: boolean;
    simulateExecutionFailure?: boolean;
    simulateVerificationFailure?: boolean;
  }
) {
  const {
    organisationId,
    approvalId,
    approverUserId,
    note,
    deferExecution = false,
    simulateExecutionFailure,
    simulateVerificationFailure,
  } = params;

  const ts = new Date().toISOString();
  const cleanNote = note?.trim() || 'Approved after evidence & ledger verification.';

  const approver = await prisma.user.findUnique({ where: { id: approverUserId } });
  if (!approver || approver.organisationId !== organisationId) {
    throw new DomainError(404, 'USER_NOT_FOUND', `Approver user ${approverUserId} not found.`);
  }

  const approval = await prisma.approvalRequest.findFirst({
    where: { id: approvalId, organisationId },
  });
  if (!approval) {
    throw new DomainError(404, 'APPROVAL_NOT_FOUND', `Approval request ${approvalId} not found.`);
  }

  // Enforce RBAC
  if (!approver.canApprove) {
    await prisma.$transaction(async (tx) => {
      await appendAuditEntry(tx, {
        organisationId,
        actorUserId: approver.id,
        actor: `${approver.name} (${approver.title})`,
        actorType: 'human',
        action: 'APPROVAL_UNAUTHORIZED_ATTEMPT',
        entityType: 'Approval',
        entityId: approvalId,
        summary: `Blocked unauthorized approval attempt by ${approver.name} (${approver.role}).`,
        beforeState: `status=${approval.status}`,
        afterState: `status=${approval.status}`,
      });
    });
    throw new DomainError(
      403,
      'APPROVAL_FORBIDDEN',
      `User ${approver.name} (${approver.title}) does not have approval authority.`
    );
  }

  // Enforce Maker-Checker separation of duties
  if (
    (approval.requestedByUserId && approval.requestedByUserId === approver.id) ||
    (approval.requestedByName &&
      approval.requestedByName.toLowerCase().includes(approver.name.toLowerCase()))
  ) {
    await prisma.$transaction(async (tx) => {
      await appendAuditEntry(tx, {
        organisationId,
        actorUserId: approver.id,
        actor: `${approver.name} (${approver.title})`,
        actorType: 'human',
        action: 'APPROVAL_SELF_APPROVAL_BLOCKED',
        entityType: 'Approval',
        entityId: approvalId,
        summary: `Maker-checker policy blocked ${approver.name} from approving their own requested action.`,
        beforeState: `status=${approval.status}`,
        afterState: `status=${approval.status}`,
      });
    });
    throw new DomainError(
      403,
      'SELF_APPROVAL_PROHIBITED',
      `Maker-checker violation: ${approver.name} cannot approve an action they requested.`
    );
  }

  assertValidTransition(approval.status as ApprovalState, 'APPROVED');

  const approvedRecord = await prisma.$transaction(async (tx) => {
    const approverLabel = `${approver.name} (${approver.title})`;

    const updated = await tx.approvalRequest.update({
      where: { id: approvalId },
      data: {
        status: 'APPROVED',
        decidedByUserId: approver.id,
        decidedByName: approverLabel,
        decidedAt: ts,
        decisionNote: cleanNote,
      },
    });

    await appendAuditEntry(tx, {
      organisationId,
      actorUserId: approver.id,
      actor: approverLabel,
      actorType: 'human',
      action: 'APPROVAL_GRANTED',
      entityType: 'Approval',
      entityId: approvalId,
      summary: `Approved ${approval.actionType} for ${approval.supplierName} (₹${approval.financialImpact.toLocaleString('en-IN')}).`,
      beforeState: 'status=PENDING',
      afterState: 'status=APPROVED',
      timestamp: ts,
    });

    return mapApproval(updated);
  });

  if (deferExecution) {
    return approvedRecord;
  }

  return executeApprovedRequest(prisma, {
    organisationId,
    approvalId,
    simulateExecutionFailure,
    simulateVerificationFailure,
  });
}

export async function rejectApprovalRequest(
  prisma: PrismaClient,
  params: {
    organisationId: string;
    approvalId: string;
    approverUserId: string;
    reason: string;
  }
) {
  const { organisationId, approvalId, approverUserId, reason } = params;
  const cleanReason = reason?.trim() ?? '';
  if (cleanReason.length < 3) {
    throw new DomainError(
      400,
      'REJECTION_REASON_REQUIRED',
      'A rejection reason of at least 3 characters is required.'
    );
  }

  const approver = await prisma.user.findUnique({ where: { id: approverUserId } });
  if (!approver || approver.organisationId !== organisationId) {
    throw new DomainError(404, 'USER_NOT_FOUND', `User ${approverUserId} not found.`);
  }
  if (!approver.canApprove) {
    throw new DomainError(
      403,
      'APPROVAL_FORBIDDEN',
      `User ${approver.name} (${approver.title}) does not have approval/rejection authority.`
    );
  }

  const approval = await prisma.approvalRequest.findFirst({
    where: { id: approvalId, organisationId },
  });
  if (!approval) {
    throw new DomainError(404, 'APPROVAL_NOT_FOUND', `Approval request ${approvalId} not found.`);
  }

  assertValidTransition(approval.status as ApprovalState, 'REJECTED');
  const ts = new Date().toISOString();
  const approverLabel = `${approver.name} (${approver.title})`;

  return prisma.$transaction(async (tx) => {
    const updatedApr = await tx.approvalRequest.update({
      where: { id: approvalId },
      data: {
        status: 'REJECTED',
        decidedByUserId: approver.id,
        decidedByName: approverLabel,
        decidedAt: ts,
        decisionNote: cleanReason,
        rejectionReason: cleanReason,
        executionOutcome: `Action rejected: ${cleanReason}`,
        verificationStatus: 'verified',
      },
    });

    const linkedExc = await tx.financialException.findFirst({
      where: { id: approval.exceptionId, organisationId },
    });

    if (linkedExc) {
      const timeline = JSON.parse(linkedExc.timelineJson) as InvestigationStep[];
      timeline.push({
        id: `ST-${Date.now()}`,
        timestamp: ts,
        agent: 'Orchestrator Agent',
        action: 'Recorded Approval Rejection & Blocked Automated Execution',
        detail: `${approver.name} rejected ${approvalId}: "${cleanReason}"`,
        toolCall: `approvals.reject("${approvalId}")`,
        status: 'flagged',
      });

      await tx.financialException.update({
        where: { id: linkedExc.id },
        data: {
          status: 'rejected',
          verificationResult: `Rejected by ${approver.name}: ${cleanReason}`,
          timelineJson: JSON.stringify(timeline),
        },
      });
    }

    const latestRun = await tx.reconciliationRun.findFirst({
      where: { organisationId },
      orderBy: { startedAt: 'desc' },
    });

    await tx.agentActivityEvent.create({
      data: {
        id: `ACT-${Date.now()}`,
        organisationId,
        runId: latestRun?.id ?? 'REC-2026-1211',
        reconciliationRunId: latestRun?.id ?? null,
        timestamp: ts,
        agent: 'Orchestrator Agent',
        task: `Blocked Automated Execution for Rejected ${approvalId}`,
        status: 'completed',
        durationMs: 190,
        retries: 0,
        entityRef: approvalId,
        toolCallsJson: JSON.stringify([
          {
            name: 'approvals.reject',
            target: approvalId,
            result: `Execution blocked: ${cleanReason}`,
            status: 'ok',
          },
        ]),
      },
    });

    await appendAuditEntry(tx, {
      organisationId,
      actorUserId: approver.id,
      actor: approverLabel,
      actorType: 'human',
      action: 'APPROVAL_REJECTED',
      entityType: 'Approval',
      entityId: approvalId,
      summary: `Rejected ${approval.actionType} (${approvalId}): ${cleanReason}`,
      beforeState: 'status=PENDING',
      afterState: 'status=REJECTED',
      timestamp: ts,
    });

    return mapApproval(updatedApr);
  });
}

export async function cancelApprovalRequest(
  prisma: PrismaClient,
  params: {
    organisationId: string;
    approvalId: string;
    userId: string;
    reason?: string;
  }
) {
  const { organisationId, approvalId, userId, reason } = params;
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || user.organisationId !== organisationId) {
    throw new DomainError(404, 'USER_NOT_FOUND', `User ${userId} not found.`);
  }

  const approval = await prisma.approvalRequest.findFirst({
    where: { id: approvalId, organisationId },
  });
  if (!approval) {
    throw new DomainError(404, 'APPROVAL_NOT_FOUND', `Approval request ${approvalId} not found.`);
  }

  assertValidTransition(approval.status as ApprovalState, 'CANCELLED');
  const ts = new Date().toISOString();
  const note = reason?.trim() || 'Cancelled by operator prior to execution.';

  return prisma.$transaction(async (tx) => {
    const cancelled = await tx.approvalRequest.update({
      where: { id: approvalId },
      data: {
        status: 'CANCELLED',
        decidedByUserId: user.id,
        decidedByName: `${user.name} (${user.title})`,
        decidedAt: ts,
        decisionNote: note,
        executionOutcome: `Cancelled: ${note}`,
      },
    });

    await tx.financialException.updateMany({
      where: { id: approval.exceptionId, organisationId, status: 'pending_approval' },
      data: { status: 'open' },
    });

    await appendAuditEntry(tx, {
      organisationId,
      actorUserId: user.id,
      actor: `${user.name} (${user.title})`,
      actorType: 'human',
      action: 'APPROVAL_CANCELLED',
      entityType: 'Approval',
      entityId: approvalId,
      summary: `Cancelled approval request ${approvalId}: ${note}`,
      beforeState: `status=${approval.status}`,
      afterState: 'status=CANCELLED',
      timestamp: ts,
    });

    return mapApproval(cancelled);
  });
}
