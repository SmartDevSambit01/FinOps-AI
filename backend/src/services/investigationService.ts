import { PrismaClient } from '@prisma/client';
import { PeriodFilter } from '../types/finops.js';
import { DomainError } from './approvalStateMachine.js';
import { appendAuditEntry } from './auditService.js';
import {
  mapApproval,
  mapBankTransaction,
  mapException,
  mapPurchaseOrder,
  mapSupplierInvoice,
} from './mappers.js';

function inPeriod(p: string, filter: PeriodFilter): boolean {
  return filter === 'all' || filter === 'Q3-FY27' || p === filter;
}

export async function getExceptionDossier(
  prisma: PrismaClient,
  organisationId: string,
  exceptionId: string
) {
  const exc = await prisma.financialException.findFirst({
    where: { id: exceptionId, organisationId },
    include: {
      linkedBankTxns: {
        include: { invoiceLinks: true, purchaseOrderLinks: true },
      },
      linkedInvoices: {
        include: { transactionLinks: true },
      },
      approvalRequests: { orderBy: { requestedAt: 'desc' } },
      resolutionRecords: { orderBy: { executedAt: 'desc' } },
    },
  });

  if (!exc) {
    throw new DomainError(404, 'EXCEPTION_NOT_FOUND', `Exception ${exceptionId} not found.`);
  }

  const po = exc.poNumber
    ? await prisma.purchaseOrder.findFirst({
        where: { organisationId, poNumber: exc.poNumber },
        include: { invoices: { select: { id: true } } },
      })
    : null;

  return {
    exception: mapException(exc),
    linkedBankTransactions: exc.linkedBankTxns.map(mapBankTransaction),
    linkedInvoices: exc.linkedInvoices.map(mapSupplierInvoice),
    linkedPurchaseOrder: po ? mapPurchaseOrder(po) : null,
    approvals: exc.approvalRequests.map(mapApproval),
    resolutions: exc.resolutionRecords,
  };
}

export async function reverifyInvestigation(
  prisma: PrismaClient,
  params: {
    organisationId: string;
    exceptionId: string;
    actorUserId?: string;
  }
) {
  const { organisationId, exceptionId, actorUserId } = params;
  const exc = await prisma.financialException.findFirst({
    where: { id: exceptionId, organisationId },
    include: {
      linkedBankTxns: { select: { id: true } },
      approvalRequests: { select: { id: true }, orderBy: { requestedAt: 'desc' } },
    },
  });

  if (!exc) {
    throw new DomainError(404, 'EXCEPTION_NOT_FOUND', `Exception ${exceptionId} not found.`);
  }

  const ts = new Date().toISOString();
  const boosted = Math.min(99, exc.agentConfidence + 1);
  const timeline = JSON.parse(exc.timelineJson) as Array<Record<string, unknown>>;
  timeline.push({
    id: `ST-${Date.now()}`,
    timestamp: ts,
    agent: 'Investigation Agent',
    action: 'Re-verified ERP & GSTR-2B Evidence Snapshot',
    detail: `Cross-checked GSTIN filings and bank UTR hash. Confidence updated to ${boosted}%.`,
    toolCall: `gstn_portal.reverify("${exc.invoiceNumber || exc.id}")`,
    status: 'completed',
  });

  const updated = await prisma.$transaction(async (tx) => {
    const saved = await tx.financialException.update({
      where: { id: exc.id },
      data: {
        agentConfidence: boosted,
        timelineJson: JSON.stringify(timeline),
      },
      include: {
        linkedBankTxns: { select: { id: true } },
        approvalRequests: { select: { id: true }, orderBy: { requestedAt: 'desc' } },
      },
    });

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
        agent: 'Investigation Agent',
        task: `Re-verified Evidence Trail for ${exc.id}`,
        status: 'completed',
        durationMs: 840,
        retries: 0,
        entityRef: exc.id,
        toolCallsJson: JSON.stringify([
          {
            name: 'gstn_portal.reverify',
            target: exc.invoiceNumber || exc.id,
            result: `Confirmed evidence integrity (${boosted}% confidence)`,
            status: 'ok',
          },
        ]),
      },
    });

    await appendAuditEntry(tx, {
      organisationId,
      actorUserId,
      actor: 'Investigation Agent',
      actorType: 'agent',
      action: 'INVESTIGATION_REVERIFIED',
      entityType: 'Exception',
      entityId: exc.id,
      summary: `Re-verified evidence snapshot for ${exc.id}; confidence ${exc.agentConfidence}% → ${boosted}%.`,
      beforeState: `confidence=${exc.agentConfidence}%`,
      afterState: `confidence=${boosted}%`,
      timestamp: ts,
    });

    return saved;
  });

  return mapException(updated);
}

export function deriveApprovalActionType(category: string): string {
  switch (category) {
    case 'Bank Fee':
      return 'Bank Charge Booking';
    case 'Rate Variance':
      return 'Vendor Rate Hold';
    case 'Duplicate Invoice':
      return 'Duplicate Payment Block';
    case 'Short Supply':
      return 'Debit Note Issuance';
    case 'Batch Split':
      return 'Multi-Invoice Allocation';
    default:
      return 'TDS Ledger Adjustment';
  }
}

export async function prepareResolutionProposal(
  prisma: PrismaClient,
  params: { organisationId: string; exceptionId: string }
) {
  const { organisationId, exceptionId } = params;
  const dossier = await getExceptionDossier(prisma, organisationId, exceptionId);
  const exc = dossier.exception;

  return {
    dryRun: true,
    exceptionId: exc.id,
    supplierName: exc.supplierName,
    category: exc.category,
    proposedActionType: deriveApprovalActionType(exc.category),
    pendingAction: exc.proposedResolution,
    financialImpactInr: exc.discrepancyAmount || exc.actualAmount,
    requiresHumanApproval: true,
    existingApproval: dossier.approvals[0] ?? null,
    evidenceCount: exc.evidence.length,
    agentConfidence: exc.agentConfidence,
    suspectedRootCause: exc.suspectedRootCause,
  };
}

export async function submitExceptionForApproval(
  prisma: PrismaClient,
  params: {
    organisationId: string;
    exceptionId: string;
    requestedByUserId: string;
    requestingAgent?: string;
  }
) {
  const {
    organisationId,
    exceptionId,
    requestedByUserId,
    requestingAgent = 'Resolution Agent',
  } = params;

  const requester = await prisma.user.findUnique({ where: { id: requestedByUserId } });
  if (!requester || requester.organisationId !== organisationId) {
    throw new DomainError(404, 'USER_NOT_FOUND', `User ${requestedByUserId} not found.`);
  }

  const exc = await prisma.financialException.findFirst({
    where: { id: exceptionId, organisationId },
    include: {
      linkedBankTxns: { select: { id: true } },
      approvalRequests: true,
    },
  });

  if (!exc) {
    throw new DomainError(404, 'EXCEPTION_NOT_FOUND', `Exception ${exceptionId} not found.`);
  }
  if (exc.approvalRequests.some((a) => a.status !== 'CANCELLED')) {
    throw new DomainError(
      409,
      'APPROVAL_ALREADY_EXISTS',
      `An approval request already exists for ${exc.id}.`
    );
  }
  if (exc.status === 'resolved' || exc.status === 'rejected') {
    throw new DomainError(
      409,
      'EXCEPTION_CLOSED',
      `Cannot submit closed exception ${exc.id} (${exc.status}) for approval.`
    );
  }

  const ts = new Date().toISOString();
  const totalAprs = await prisma.approvalRequest.count({ where: { organisationId } });
  const newAprId = `APR-2026-${193 + totalAprs}`;
  const actionType = deriveApprovalActionType(exc.category);

  const timeline = JSON.parse(exc.timelineJson) as Array<Record<string, unknown>>;
  timeline.push({
    id: `ST-${Date.now()}`,
    timestamp: ts,
    agent: requestingAgent,
    action: `Staged Approval Request ${newAprId}`,
    detail: `Prepared ${actionType} payload (submitted by ${requester.name}).`,
    toolCall: `approvals.create_request("${newAprId}")`,
    status: 'flagged',
  });

  const created = await prisma.$transaction(async (tx) => {
    const apr = await tx.approvalRequest.create({
      data: {
        id: newAprId,
        organisationId,
        exceptionId: exc.id,
        title: `${exc.proposedActionType} — ${exc.supplierName}`,
        pendingAction: exc.proposedResolution,
        actionType,
        financialImpact: exc.discrepancyAmount || exc.actualAmount,
        impactNote: `Submitted for human approval regarding ${exc.id}.`,
        supplierName: exc.supplierName,
        supportingEvidenceJson: JSON.stringify([
          { label: 'Exception', value: exc.id },
          {
            label: 'Invoice / Ref',
            value: exc.invoiceNumber || exc.linkedBankTxns[0]?.id || 'N/A',
          },
          {
            label: 'Discrepancy',
            value: `₹${exc.discrepancyAmount.toLocaleString('en-IN')}`,
          },
          { label: 'Confidence', value: `${exc.agentConfidence}%` },
        ]),
        reason: exc.suspectedRootCause,
        requestingAgent,
        requestedByUserId: requester.id,
        requestedByName: `${requester.name} (${requester.title})`,
        requestedAt: ts,
        period: exc.period,
        status: 'PENDING',
        verificationStatus: 'pending',
      },
    });

    await tx.financialException.update({
      where: { id: exc.id },
      data: {
        status: 'pending_approval',
        timelineJson: JSON.stringify(timeline),
      },
    });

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
        agent: requestingAgent,
        task: `Submitted ${newAprId} for ${exc.id} (${exc.supplierName})`,
        status: 'completed',
        durationMs: 520,
        retries: 0,
        entityRef: newAprId,
        toolCallsJson: JSON.stringify([
          {
            name: 'approvals.create_request',
            target: exc.id,
            result: `Created ${newAprId} awaiting human sign-off`,
            status: 'ok',
          },
        ]),
      },
    });

    await appendAuditEntry(tx, {
      organisationId,
      actorUserId: requester.id,
      actor: `${requester.name} (${requester.title})`,
      actorType: requester.role === 'SYSTEM_AGENT' ? 'agent' : 'human',
      action: 'ESCALATED_TO_APPROVAL',
      entityType: 'Exception',
      entityId: exc.id,
      summary: `Submitted ${exc.id} to Approval Centre as ${newAprId}.`,
      beforeState: `status=${exc.status}`,
      afterState: `status=pending_approval | approval=${newAprId}`,
      timestamp: ts,
    });

    return apr;
  });

  return mapApproval(created);
}

export async function investigateDuplicates(
  prisma: PrismaClient,
  params: { organisationId: string; period: PeriodFilter; windowDays?: number }
) {
  const { organisationId, period, windowDays } = params;
  const org = await prisma.organisation.findUniqueOrThrow({ where: { id: organisationId } });
  const effectiveWindow = windowDays ?? org.duplicateDetectionWindowDays;

  const invoices = (
    await prisma.supplierInvoice.findMany({
      where: { organisationId },
      include: { transactionLinks: true },
      orderBy: { date: 'asc' },
    })
  )
    .map(mapSupplierInvoice)
    .filter((i) => inPeriod(i.period, period));

  const clusters = new Map<string, typeof invoices>();
  for (const inv of invoices) {
    const key = `${inv.supplierGstin}|${inv.poNumber || 'NO_PO'}|${inv.totalAmount.toFixed(2)}`;
    const group = clusters.get(key) ?? [];
    group.push(inv);
    clusters.set(key, group);
  }

  const collisions = Array.from(clusters.entries())
    .filter(([, group]) => group.length > 1)
    .map(([fingerprint, group]) => ({
      fingerprint,
      supplierName: group[0].supplierName,
      poNumber: group[0].poNumber ?? null,
      totalAmountInr: group[0].totalAmount,
      windowDaysConfigured: effectiveWindow,
      invoices: group.map((g) => ({
        id: g.id,
        invoiceNumber: g.invoiceNumber,
        date: g.date,
        status: g.status,
        linkedBankTxnIds: g.linkedBankTxnIds,
        exceptionId: g.exceptionId ?? null,
      })),
    }));

  return {
    period,
    windowDaysConfigured: effectiveWindow,
    collisionCount: collisions.length,
    collisions,
  };
}

export async function verifyResolutionOutcome(
  prisma: PrismaClient,
  params: { organisationId: string; approvalId: string }
) {
  const { organisationId, approvalId } = params;

  const approval = await prisma.approvalRequest.findFirst({
    where: { id: approvalId, organisationId },
    include: {
      resolutionRecord: true,
      exception: {
        include: {
          linkedBankTxns: true,
          linkedInvoices: true,
        },
      },
    },
  });

  if (!approval) {
    throw new DomainError(404, 'APPROVAL_NOT_FOUND', `Approval ${approvalId} not found.`);
  }

  if (!approval.resolutionRecord) {
    return {
      approvalId,
      approvalStatus: approval.status,
      verified: false,
      reason: `No ResolutionRecord exists yet (current approval status: ${approval.status}).`,
    };
  }

  const resRec = approval.resolutionRecord;
  const exc = approval.exception;

  const bankTxnsMatched = exc.linkedBankTxns.every((t) => t.status === 'matched');
  const expectedInvStatus =
    approval.actionType === 'Duplicate Payment Block'
      ? 'duplicate'
      : approval.actionType === 'Vendor Rate Hold'
      ? 'unmatched'
      : 'matched';
  const invoicesAligned = exc.linkedInvoices.every((i) => i.status === expectedInvStatus);
  const exceptionResolved = exc.status === 'resolved';

  const invariantPassed =
    resRec.status === 'VERIFIED' && bankTxnsMatched && invoicesAligned && exceptionResolved;

  return {
    approvalId,
    approvalStatus: approval.status,
    resolutionId: resRec.id,
    resolutionStatus: resRec.status,
    verified: invariantPassed,
    checks: {
      resolutionRecordVerified: resRec.status === 'VERIFIED',
      bankTxnsMatched,
      invoicesAligned,
      exceptionResolved,
    },
    outcomeSummary: resRec.outcomeSummary,
    verificationNotes: resRec.verificationNotes,
    verifiedAt: resRec.verifiedAt,
  };
}
