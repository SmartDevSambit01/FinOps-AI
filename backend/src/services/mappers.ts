import {
  AgentActivityEvent,
  ApprovalRequest,
  AuditLogEntry,
  BankTransaction,
  FinancialException,
  Organisation,
  PurchaseOrder,
  ReconciliationRun,
  SupplierInvoice,
  TransactionInvoiceLink,
  TransactionPurchaseOrderLink,
} from '@prisma/client';
import {
  ApprovalRequestDTO,
  ApprovalState,
  BankTransactionDTO,
  FinancialExceptionDTO,
  InvestigationStep,
  MatchStatus,
  OrgSettingsDTO,
  PurchaseOrderDTO,
  SupplierInvoiceDTO,
} from '../types/finops.js';

export type BankTxnWithLinks = BankTransaction & {
  invoiceLinks: TransactionInvoiceLink[];
  purchaseOrderLinks: TransactionPurchaseOrderLink[];
};

export type InvoiceWithLinks = SupplierInvoice & {
  transactionLinks: TransactionInvoiceLink[];
};

export type PurchaseOrderWithInvoices = PurchaseOrder & {
  invoices: { id: string }[];
};

export function mapBankTransaction(row: BankTxnWithLinks): BankTransactionDTO {
  return {
    id: row.id,
    utr: row.utr,
    date: row.date,
    valueDate: row.valueDate,
    bankAccount: row.bankAccount,
    channel: row.channel as BankTransactionDTO['channel'],
    supplierName: row.supplierName,
    narration: row.narration,
    amount: row.amount,
    matchedAmount: row.matchedAmount,
    status: row.status as MatchStatus,
    linkedInvoiceIds: row.invoiceLinks.map((l) => l.supplierInvoiceId),
    linkedPoIds: row.purchaseOrderLinks.map((l) => l.purchaseOrderId),
    exceptionId: row.exceptionId ?? undefined,
    period: row.period as '2026-12' | '2026-11',
  };
}

export function mapSupplierInvoice(row: InvoiceWithLinks): SupplierInvoiceDTO {
  return {
    id: row.id,
    invoiceNumber: row.invoiceNumber,
    date: row.date,
    dueDate: row.dueDate,
    supplierName: row.supplierName,
    supplierGstin: row.supplierGstin,
    poNumber: row.poNumber ?? undefined,
    baseAmount: row.baseAmount,
    gstAmount: row.gstAmount,
    totalAmount: row.totalAmount,
    tdsApplicable: row.tdsApplicable,
    status: row.status as MatchStatus,
    linkedBankTxnIds: row.transactionLinks.map((l) => l.bankTransactionId),
    exceptionId: row.exceptionId ?? undefined,
    hsnSac: row.hsnSac,
    period: row.period as '2026-12' | '2026-11',
  };
}

export function mapPurchaseOrder(row: PurchaseOrderWithInvoices): PurchaseOrderDTO {
  return {
    id: row.id,
    poNumber: row.poNumber,
    date: row.date,
    deliveryDate: row.deliveryDate,
    supplierName: row.supplierName,
    category: row.category,
    orderedQty: row.orderedQty,
    receivedQty: row.receivedQty,
    unitRate: row.unitRate,
    taxAmount: row.taxAmount,
    totalAmount: row.totalAmount,
    status: row.status as MatchStatus,
    linkedInvoiceIds: row.invoices.map((i) => i.id),
    grnNumber: row.grnNumber,
    period: row.period as '2026-12' | '2026-11',
  };
}

export type ExceptionWithRelations = FinancialException & {
  linkedBankTxns: { id: string }[];
  approvalRequests: { id: string }[];
};

export function mapException(row: ExceptionWithRelations): FinancialExceptionDTO {
  return {
    id: row.id,
    title: row.title,
    category: row.category as FinancialExceptionDTO['category'],
    severity: row.severity as FinancialExceptionDTO['severity'],
    status: row.status as FinancialExceptionDTO['status'],
    supplierName: row.supplierName,
    invoiceId: row.invoiceId ?? undefined,
    invoiceNumber: row.invoiceNumber ?? undefined,
    bankTxnIds: row.linkedBankTxns.map((t) => t.id),
    poNumber: row.poNumber ?? undefined,
    expectedAmount: row.expectedAmount,
    actualAmount: row.actualAmount,
    discrepancyAmount: row.discrepancyAmount,
    detectedAt: row.detectedAt,
    period: row.period as '2026-12' | '2026-11',
    evidence: JSON.parse(row.evidenceJson) as string[],
    suspectedRootCause: row.suspectedRootCause,
    agentConfidence: row.agentConfidence,
    confidenceExplanation: row.confidenceExplanation,
    proposedResolution: row.proposedResolution,
    proposedActionType: row.proposedActionType,
    timeline: JSON.parse(row.timelineJson) as InvestigationStep[],
    approvalId: row.approvalRequests[0]?.id,
    verificationResult: row.verificationResult ?? undefined,
  };
}

export function mapApproval(row: ApprovalRequest): ApprovalRequestDTO {
  return {
    id: row.id,
    exceptionId: row.exceptionId,
    title: row.title,
    pendingAction: row.pendingAction,
    actionType: row.actionType as ApprovalRequestDTO['actionType'],
    financialImpact: row.financialImpact,
    impactNote: row.impactNote,
    supplierName: row.supplierName,
    supportingEvidence: JSON.parse(row.supportingEvidenceJson) as {
      label: string;
      value: string;
    }[],
    reason: row.reason,
    requestingAgent: row.requestingAgent as ApprovalRequestDTO['requestingAgent'],
    requestedByUserId: row.requestedByUserId ?? undefined,
    requestedByName: row.requestedByName ?? undefined,
    requestedAt: row.requestedAt,
    period: row.period as '2026-12' | '2026-11',
    status: row.status as ApprovalState,
    decidedBy: row.decidedByName ?? undefined,
    decidedAt: row.decidedAt ?? undefined,
    decisionNote: row.decisionNote ?? undefined,
    rejectionReason: row.rejectionReason ?? undefined,
    executionOutcome: row.executionOutcome ?? undefined,
    verificationStatus: (row.verificationStatus as 'verified' | 'pending' | 'failed') ?? 'pending',
  };
}

export function mapReconRun(row: ReconciliationRun) {
  return {
    id: row.id,
    startedAt: row.startedAt,
    completedAt: row.completedAt,
    period: row.period as '2026-12' | '2026-11',
    triggeredBy: row.triggeredBy,
    recordsProcessed: row.recordsProcessed,
    matchedCount: row.matchedCount,
    partialCount: row.partialCount,
    unmatchedCount: row.unmatchedCount,
    duplicateCount: row.duplicateCount,
    totalVolumeInr: row.totalVolumeInr,
    matchedVolumeInr: row.matchedVolumeInr,
    status: row.status as 'completed' | 'running' | 'completed_with_exceptions',
  };
}

export function mapAgentActivity(row: AgentActivityEvent) {
  return {
    id: row.id,
    runId: row.runId,
    timestamp: row.timestamp,
    agent: row.agent,
    task: row.task,
    status: row.status,
    durationMs: row.durationMs,
    toolCalls: JSON.parse(row.toolCallsJson),
    retries: row.retries,
    handoffTo: row.handoffTo ?? undefined,
    errorMessage: row.errorMessage ?? undefined,
    entityRef: row.entityRef ?? undefined,
  };
}

export function mapAuditLog(row: AuditLogEntry) {
  return {
    id: row.id,
    timestamp: row.timestamp,
    actor: row.actor,
    actorType: row.actorType as 'human' | 'agent' | 'system',
    action: row.action,
    entityType: row.entityType,
    entityId: row.entityId,
    summary: row.summary,
    beforeState: row.beforeState ?? undefined,
    afterState: row.afterState ?? undefined,
    verificationHash: row.verificationHash,
  };
}

export function mapOrgSettings(row: Organisation): OrgSettingsDTO {
  return {
    id: row.id,
    orgName: row.orgName,
    gstin: row.gstin,
    pan: row.pan,
    fyLabel: row.fyLabel,
    autoMatchToleranceInr: row.autoMatchToleranceInr,
    tdsAutoReconcileEnabled: row.tdsAutoReconcileEnabled,
    approvalThresholdInr: row.approvalThresholdInr,
    duplicateDetectionWindowDays: row.duplicateDetectionWindowDays,
    trueForgePipelineEndpoint: row.trueForgePipelineEndpoint,
    erpConnector: row.erpConnector,
    bankFeedStatus: row.bankFeedStatus as OrgSettingsDTO['bankFeedStatus'],
    gstnSyncStatus: row.gstnSyncStatus as OrgSettingsDTO['gstnSyncStatus'],
  };
}
