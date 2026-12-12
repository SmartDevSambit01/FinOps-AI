export type NavPage =
  | 'overview'
  | 'reconciliation'
  | 'transactions'
  | 'exceptions'
  | 'investigations'
  | 'approvals'
  | 'agent-activity'
  | 'reports'
  | 'audit-log'
  | 'settings';

export type PeriodFilter = '2026-12' | '2026-11' | 'Q3-FY27' | 'all';

export type MatchStatus = 'matched' | 'partial' | 'unmatched' | 'duplicate';

export type ExceptionSeverity = 'critical' | 'high' | 'medium' | 'low';

export type ExceptionStatus =
  | 'open'
  | 'investigating'
  | 'pending_approval'
  | 'resolved'
  | 'rejected';

export type ApprovalStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'EXECUTING'
  | 'EXECUTED'
  | 'VERIFIED'
  | 'EXECUTION_FAILED'
  | 'VERIFICATION_FAILED'
  | 'CANCELLED';

export interface DemoUser {
  id: string;
  name: string;
  email: string;
  role: 'FINANCE_MANAGER' | 'FINOPS_ANALYST' | 'CONTROLLER' | 'SYSTEM_AGENT';
  title: string;
  avatarInitials: string;
  canApprove: boolean;
}

export type AgentName =
  | 'Orchestrator Agent'
  | 'Data Ingestion Agent'
  | 'Reconciliation Agent'
  | 'Investigation Agent'
  | 'Resolution Agent'
  | 'Reporting Agent';

export type AgentTaskStatus =
  | 'completed'
  | 'running'
  | 'retrying'
  | 'handoff'
  | 'failed';

export interface BankTransaction {
  id: string;
  utr: string;
  date: string;
  valueDate: string;
  bankAccount: string;
  channel: 'NEFT' | 'RTGS' | 'IMPS' | 'UPI' | 'BANK_FEE';
  supplierName: string;
  narration: string;
  amount: number;
  matchedAmount: number;
  status: MatchStatus;
  linkedInvoiceIds: string[];
  linkedPoIds: string[];
  exceptionId?: string;
  period: '2026-12' | '2026-11';
}

export interface SupplierInvoice {
  id: string;
  invoiceNumber: string;
  date: string;
  dueDate: string;
  supplierName: string;
  supplierGstin: string;
  poNumber?: string;
  baseAmount: number;
  gstAmount: number;
  totalAmount: number;
  tdsApplicable: number;
  status: MatchStatus;
  linkedBankTxnIds: string[];
  exceptionId?: string;
  hsnSac: string;
  period: '2026-12' | '2026-11';
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  date: string;
  deliveryDate: string;
  supplierName: string;
  category: string;
  orderedQty: number;
  receivedQty: number;
  unitRate: number;
  taxAmount: number;
  totalAmount: number;
  status: MatchStatus;
  linkedInvoiceIds: string[];
  grnNumber: string;
  period: '2026-12' | '2026-11';
}

export interface InvestigationStep {
  id: string;
  timestamp: string;
  agent: AgentName;
  action: string;
  detail: string;
  toolCall?: string;
  status: 'completed' | 'warning' | 'flagged';
}

export interface FinancialException {
  id: string;
  title: string;
  category:
    | 'TDS Mismatch'
    | 'Duplicate Invoice'
    | 'Short Supply'
    | 'Batch Split'
    | 'Bank Fee'
    | 'Rate Variance'
    | 'GST / ITC Mismatch';
  severity: ExceptionSeverity;
  status: ExceptionStatus;
  supplierName: string;
  invoiceId?: string;
  invoiceNumber?: string;
  bankTxnIds: string[];
  poNumber?: string;
  expectedAmount: number;
  actualAmount: number;
  discrepancyAmount: number;
  detectedAt: string;
  period: '2026-12' | '2026-11';
  evidence: string[];
  suspectedRootCause: string;
  agentConfidence: number;
  confidenceExplanation: string;
  proposedResolution: string;
  proposedActionType: string;
  timeline: InvestigationStep[];
  approvalId?: string;
  verificationResult?: string;
}

export interface ApprovalRequest {
  id: string;
  exceptionId: string;
  title: string;
  pendingAction: string;
  actionType:
    | 'TDS Ledger Adjustment'
    | 'Duplicate Payment Block'
    | 'Debit Note Issuance'
    | 'Multi-Invoice Allocation'
    | 'Bank Charge Booking'
    | 'Vendor Rate Hold';
  financialImpact: number;
  impactNote: string;
  supplierName: string;
  supportingEvidence: { label: string; value: string }[];
  reason: string;
  requestingAgent: AgentName;
  requestedByUserId?: string;
  requestedByName?: string;
  requestedAt: string;
  period: '2026-12' | '2026-11';
  status: ApprovalStatus;
  decidedBy?: string;
  decidedAt?: string;
  decisionNote?: string;
  rejectionReason?: string;
  executionOutcome?: string;
  verificationStatus?: 'verified' | 'pending' | 'failed';
}

export interface ToolCallTrace {
  name: string;
  target: string;
  result: string;
  status: 'ok' | 'retry' | 'error';
}

export interface AgentActivityEvent {
  id: string;
  runId: string;
  timestamp: string;
  agent: AgentName;
  task: string;
  status: AgentTaskStatus;
  durationMs: number;
  toolCalls: ToolCallTrace[];
  retries: number;
  handoffTo?: AgentName;
  errorMessage?: string;
  entityRef?: string;
}

export interface ReconciliationRun {
  id: string;
  startedAt: string;
  completedAt: string;
  period: '2026-12' | '2026-11';
  triggeredBy: string;
  recordsProcessed: number;
  matchedCount: number;
  partialCount: number;
  unmatchedCount: number;
  duplicateCount: number;
  totalVolumeInr: number;
  matchedVolumeInr: number;
  status: 'completed' | 'running' | 'completed_with_exceptions';
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  actorType: 'human' | 'agent' | 'system';
  action: string;
  entityType: 'ReconciliationRun' | 'Exception' | 'Approval' | 'Transaction' | 'Settings';
  entityId: string;
  summary: string;
  beforeState?: string;
  afterState?: string;
  verificationHash: string;
}

export interface OrgSettings {
  orgName: string;
  gstin: string;
  pan: string;
  fyLabel: string;
  autoMatchToleranceInr: number;
  tdsAutoReconcileEnabled: boolean;
  approvalThresholdInr: number;
  duplicateDetectionWindowDays: number;
  trueForgePipelineEndpoint: string;
  erpConnector: string;
  bankFeedStatus: 'Connected' | 'Syncing' | 'Degraded';
  gstnSyncStatus: 'Connected' | 'Degraded';
}
