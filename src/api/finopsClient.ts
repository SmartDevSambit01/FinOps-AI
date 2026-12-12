import {
  AgentActivityEvent,
  ApprovalRequest,
  AuditLogEntry,
  BankTransaction,
  DemoUser,
  FinancialException,
  OrgSettings,
  PeriodFilter,
  PurchaseOrder,
  ReconciliationRun,
  SupplierInvoice,
} from '../types/finops';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    const code = payload?.error?.code ?? `HTTP_${res.status}`;
    const message = payload?.error?.message ?? res.statusText ?? 'The request to the server failed.';
    throw new ApiError(res.status, code, message);
  }
  return payload as T;
}

export interface WorkspaceBootstrapPayload {
  users: DemoUser[];
  settings: OrgSettings;
  bankTransactions: BankTransaction[];
  invoices: SupplierInvoice[];
  purchaseOrders: PurchaseOrder[];
  exceptions: FinancialException[];
  approvals: ApprovalRequest[];
  reconRuns: ReconciliationRun[];
  agentActivity: AgentActivityEvent[];
  auditLog: AuditLogEntry[];
}

export async function fetchWorkspaceBootstrap(): Promise<WorkspaceBootstrapPayload> {
  const [
    usersRes,
    settingsRes,
    txnsRes,
    invsRes,
    posRes,
    excsRes,
    aprsRes,
    runsRes,
    actRes,
    auditRes,
  ] = await Promise.all([
    request<{ users: DemoUser[] }>('/users'),
    request<{ settings: OrgSettings }>('/settings'),
    request<{ transactions: BankTransaction[] }>('/transactions?period=all'),
    request<{ invoices: SupplierInvoice[] }>('/invoices?period=all'),
    request<{ purchaseOrders: PurchaseOrder[] }>('/purchase-orders?period=all'),
    request<{ exceptions: FinancialException[] }>('/exceptions?period=all'),
    request<{ approvals: ApprovalRequest[] }>('/approvals?period=all'),
    request<{ runs: ReconciliationRun[] }>('/reconciliation/runs'),
    request<{ activities: AgentActivityEvent[] }>('/agent-activity'),
    request<{ auditLogs: AuditLogEntry[] }>('/audit-logs'),
  ]);

  return {
    users: usersRes.users,
    settings: settingsRes.settings,
    bankTransactions: txnsRes.transactions,
    invoices: invsRes.invoices,
    purchaseOrders: posRes.purchaseOrders,
    exceptions: excsRes.exceptions,
    approvals: aprsRes.approvals,
    reconRuns: runsRes.runs,
    agentActivity: actRes.activities,
    auditLog: auditRes.auditLogs,
  };
}

export function apiStartReconciliation(period: PeriodFilter, triggeredByUserId?: string) {
  return request<{
    run: ReconciliationRun;
    summary: { newlyAutoMatched: number; duplicatesDetected: number; openExceptionsCount: number };
  }>('/reconciliation/start', {
    method: 'POST',
    body: JSON.stringify({ period, triggeredByUserId }),
  });
}

export function apiApproveRequest(approvalId: string, approverUserId: string, note: string) {
  return request<{ approval: ApprovalRequest }>(`/approvals/${encodeURIComponent(approvalId)}/approve`, {
    method: 'POST',
    body: JSON.stringify({ approverUserId, note }),
  });
}

export function apiRejectRequest(approvalId: string, approverUserId: string, reason: string) {
  return request<{ approval: ApprovalRequest }>(`/approvals/${encodeURIComponent(approvalId)}/reject`, {
    method: 'POST',
    body: JSON.stringify({ approverUserId, reason }),
  });
}

export function apiSubmitExceptionForApproval(exceptionId: string, requestedByUserId: string) {
  return request<{ approval: ApprovalRequest }>(
    `/investigations/${encodeURIComponent(exceptionId)}/submit-approval`,
    {
      method: 'POST',
      body: JSON.stringify({ requestedByUserId }),
    }
  );
}

export function apiReverifyInvestigation(exceptionId: string, actorUserId?: string) {
  return request<{ exception: FinancialException }>(
    `/investigations/${encodeURIComponent(exceptionId)}/reverify`,
    {
      method: 'POST',
      body: JSON.stringify({ actorUserId }),
    }
  );
}

export function apiUpdateSettings(
  next: Partial<OrgSettings> & { updatedByUserId?: string }
) {
  return request<{ settings: OrgSettings }>('/settings', {
    method: 'PATCH',
    body: JSON.stringify(next),
  });
}
