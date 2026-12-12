import { randomUUID } from 'node:crypto';
import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { isInitializeRequest } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { DEFAULT_ORG_ID } from '../../prisma/seed.js';
import { PeriodFilter } from '../types/finops.js';
import {
  DomainError,
  executeApprovedRequest,
} from '../services/approvalStateMachine.js';
import { getReportsData } from '../services/analyticsService.js';
import { executeWithIdempotency } from '../services/idempotencyService.js';
import {
  getExceptionDossier,
  investigateDuplicates,
  prepareResolutionProposal,
  reverifyInvestigation,
  submitExceptionForApproval,
  verifyResolutionOutcome,
} from '../services/investigationService.js';
import {
  mapApproval,
  mapAuditLog,
  mapBankTransaction,
  mapException,
  mapPurchaseOrder,
  mapSupplierInvoice,
} from '../services/mappers.js';
import { executePersistentReconciliation } from '../services/reconciliationService.js';

const PeriodEnum = z.enum(['2026-12', '2026-11', 'Q3-FY27', 'all']).default('2026-12');

function inPeriod(p: string, filter: PeriodFilter): boolean {
  return filter === 'all' || filter === 'Q3-FY27' || p === filter;
}

function okResult(payload: unknown) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(payload, null, 2) }],
  };
}

function errorResult(err: unknown) {
  if (err instanceof DomainError) {
    return {
      isError: true,
      content: [
        {
          type: 'text' as const,
          text: JSON.stringify({
            error: {
              code: err.code,
              statusCode: err.statusCode,
              message: err.message,
            },
          }),
        },
      ],
    };
  }
  return {
    isError: true,
    content: [
      {
        type: 'text' as const,
        text: JSON.stringify({
          error: {
            code: 'TOOL_EXECUTION_ERROR',
            message: err instanceof Error ? err.message : 'Unexpected tool failure.',
          },
        }),
      },
    ],
  };
}

export function createFinOpsMcpServer(prisma: PrismaClient): McpServer {
  const server = new McpServer({
    name: 'finops-ai-mcp',
    version: '1.0.0',
  });

  // 1. Read-Only: Bank Transactions
  server.registerTool(
    'finops_list_transactions',
    {
      title: 'List Bank Transactions',
      description: 'Read-only: retrieve bank UTR transactions filtered by period, matching status, or search text.',
      inputSchema: {
        period: PeriodEnum.optional(),
        status: z.enum(['all', 'matched', 'partial', 'unmatched', 'duplicate']).optional(),
        search: z.string().max(120).optional(),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ period = '2026-12', status = 'all', search = '' }) => {
      try {
        const q = search.trim().toLowerCase();
        const rows = await prisma.bankTransaction.findMany({
          where: { organisationId: DEFAULT_ORG_ID },
          include: { invoiceLinks: true, purchaseOrderLinks: true },
          orderBy: { date: 'desc' },
        });
        const transactions = rows
          .map(mapBankTransaction)
          .filter((t) => inPeriod(t.period, period))
          .filter((t) => (status === 'all' ? true : t.status === status))
          .filter(
            (t) =>
              !q ||
              t.id.toLowerCase().includes(q) ||
              t.utr.toLowerCase().includes(q) ||
              t.supplierName.toLowerCase().includes(q)
          );
        return okResult({ count: transactions.length, transactions });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // 2. Read-Only: Supplier Invoices
  server.registerTool(
    'finops_list_invoices',
    {
      title: 'List Supplier Invoices',
      description: 'Read-only: retrieve GST supplier invoices filtered by period, status, or search text.',
      inputSchema: {
        period: PeriodEnum.optional(),
        status: z.enum(['all', 'matched', 'partial', 'unmatched', 'duplicate']).optional(),
        search: z.string().max(120).optional(),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ period = '2026-12', status = 'all', search = '' }) => {
      try {
        const q = search.trim().toLowerCase();
        const rows = await prisma.supplierInvoice.findMany({
          where: { organisationId: DEFAULT_ORG_ID },
          include: { transactionLinks: true },
          orderBy: { date: 'desc' },
        });
        const invoices = rows
          .map(mapSupplierInvoice)
          .filter((i) => inPeriod(i.period, period))
          .filter((i) => (status === 'all' ? true : i.status === status))
          .filter(
            (i) =>
              !q ||
              i.invoiceNumber.toLowerCase().includes(q) ||
              i.supplierName.toLowerCase().includes(q) ||
              i.supplierGstin.toLowerCase().includes(q)
          );
        return okResult({ count: invoices.length, invoices });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // 3. Read-Only: Purchase Orders
  server.registerTool(
    'finops_list_purchase_orders',
    {
      title: 'List Purchase Orders',
      description: 'Read-only: retrieve procurement purchase orders and GRN quantities filtered by period or status.',
      inputSchema: {
        period: PeriodEnum.optional(),
        status: z.enum(['all', 'matched', 'partial', 'unmatched', 'duplicate']).optional(),
        search: z.string().max(120).optional(),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ period = '2026-12', status = 'all', search = '' }) => {
      try {
        const q = search.trim().toLowerCase();
        const rows = await prisma.purchaseOrder.findMany({
          where: { organisationId: DEFAULT_ORG_ID },
          include: { invoices: { select: { id: true } } },
          orderBy: { date: 'desc' },
        });
        const purchaseOrders = rows
          .map(mapPurchaseOrder)
          .filter((p) => inPeriod(p.period, period))
          .filter((p) => (status === 'all' ? true : p.status === status))
          .filter(
            (p) =>
              !q ||
              p.poNumber.toLowerCase().includes(q) ||
              p.supplierName.toLowerCase().includes(q) ||
              p.grnNumber.toLowerCase().includes(q)
          );
        return okResult({ count: purchaseOrders.length, purchaseOrders });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // 4. Read-Only: Financial Exceptions
  server.registerTool(
    'finops_list_exceptions',
    {
      title: 'List Financial Exceptions',
      description: 'Read-only: list detected reconciliation exceptions filtered by period, status, or severity.',
      inputSchema: {
        period: PeriodEnum.optional(),
        status: z
          .enum(['all', 'open', 'investigating', 'pending_approval', 'resolved', 'rejected'])
          .optional(),
        severity: z.enum(['all', 'critical', 'high', 'medium', 'low']).optional(),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ period = '2026-12', status = 'all', severity = 'all' }) => {
      try {
        const rows = await prisma.financialException.findMany({
          where: { organisationId: DEFAULT_ORG_ID },
          include: {
            linkedBankTxns: { select: { id: true } },
            approvalRequests: { select: { id: true }, orderBy: { requestedAt: 'desc' } },
          },
          orderBy: { detectedAt: 'desc' },
        });
        const exceptions = rows
          .map(mapException)
          .filter((e) => inPeriod(e.period, period))
          .filter((e) => (status === 'all' ? true : e.status === status))
          .filter((e) => (severity === 'all' ? true : e.severity === severity));
        return okResult({ count: exceptions.length, exceptions });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // 5. Read-Only: Investigate Exception (Dossier + Duplicate Cluster Check)
  server.registerTool(
    'finops_investigate_exception',
    {
      title: 'Investigate Financial Exception',
      description:
        'Read-only (or optional evidence re-verify): retrieve full 3-way evidence dossier, linked bank UTRs, invoice, PO/GRN, and duplicate collision analysis for an exception.',
      inputSchema: {
        exceptionId: z.string().min(3),
        includeDuplicateScan: z.boolean().optional(),
        reverifySnapshot: z.boolean().optional(),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ exceptionId, includeDuplicateScan = true, reverifySnapshot = false }) => {
      try {
        if (reverifySnapshot) {
          await reverifyInvestigation(prisma, {
            organisationId: DEFAULT_ORG_ID,
            exceptionId,
          });
        }
        const dossier = await getExceptionDossier(prisma, DEFAULT_ORG_ID, exceptionId);
        const duplicateScan = includeDuplicateScan
          ? await investigateDuplicates(prisma, {
              organisationId: DEFAULT_ORG_ID,
              period: dossier.exception.period,
            })
          : null;
        return okResult({ ...dossier, duplicateScan });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // 6. Read-Only: Approval Requests
  server.registerTool(
    'finops_list_approvals',
    {
      title: 'List Approval Requests',
      description: 'Read-only: retrieve human approval requests and their state-machine status.',
      inputSchema: {
        period: PeriodEnum.optional(),
        status: z.string().optional(),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ period = '2026-12', status = 'all' }) => {
      try {
        const rows = await prisma.approvalRequest.findMany({
          where: { organisationId: DEFAULT_ORG_ID },
          orderBy: { requestedAt: 'desc' },
        });
        const approvals = rows
          .map(mapApproval)
          .filter((a) => inPeriod(a.period, period))
          .filter((a) => (status === 'all' ? true : a.status === status));
        return okResult({ count: approvals.length, approvals });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // 7. Read-Only: Audit History
  server.registerTool(
    'finops_list_audit_logs',
    {
      title: 'Retrieve Audit History',
      description: 'Read-only: retrieve SHA-256 chained audit trail entries.',
      inputSchema: {
        actorType: z.enum(['all', 'human', 'agent', 'system']).optional(),
        entityType: z.string().optional(),
        limit: z.number().int().min(1).max(200).optional(),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ actorType = 'all', entityType = 'all', limit = 50 }) => {
      try {
        const rows = await prisma.auditLogEntry.findMany({
          where: { organisationId: DEFAULT_ORG_ID },
          orderBy: { seq: 'desc' },
          take: limit,
        });
        const auditLogs = rows
          .map(mapAuditLog)
          .filter((a) => (actorType === 'all' ? true : a.actorType === actorType))
          .filter((a) => (entityType === 'all' ? true : a.entityType === entityType));
        return okResult({ count: auditLogs.length, auditLogs });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // 8. Read-Only: Prepare Resolution Proposal (Dry Run)
  server.registerTool(
    'finops_prepare_resolution_proposal',
    {
      title: 'Prepare Resolution Proposal',
      description:
        'Read-only dry run: computes proposed ledger/debit-note/block resolution payload for an exception without modifying database records.',
      inputSchema: {
        exceptionId: z.string().min(3),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ exceptionId }) => {
      try {
        const proposal = await prepareResolutionProposal(prisma, {
          organisationId: DEFAULT_ORG_ID,
          exceptionId,
        });
        return okResult(proposal);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // 9. Read-Only: Verify Executed Action & Generate Report
  server.registerTool(
    'finops_verify_resolution',
    {
      title: 'Verify Executed Resolution',
      description:
        'Read-only: independently checks ResolutionRecord status, zero residual discrepancy, and linked ledger record alignment for an approval.',
      inputSchema: {
        approvalId: z.string().min(3),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ approvalId }) => {
      try {
        const verification = await verifyResolutionOutcome(prisma, {
          organisationId: DEFAULT_ORG_ID,
          approvalId,
        });
        return okResult(verification);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  server.registerTool(
    'finops_generate_report',
    {
      title: 'Generate Reconciliation Report',
      description:
        'Read-only: returns authoritative reconciliation close metrics, exceptions disposition summary, and verification pass rate.',
      inputSchema: {
        period: PeriodEnum.optional(),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ period = '2026-12' }) => {
      try {
        const report = await getReportsData(prisma, DEFAULT_ORG_ID, period);
        return okResult({
          period: report.period,
          summary: report.summary,
          exceptionCount: report.exceptions.length,
          approvalCount: report.approvals.length,
          resolutionCount: report.resolutions.length,
        });
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // 10. Write (Idempotent): Run Authoritative Deterministic Reconciliation
  server.registerTool(
    'finops_run_reconciliation',
    {
      title: 'Run Deterministic Reconciliation',
      description:
        'Write: executes the backend authoritative deterministic 3-way reconciliation engine for a period and persists results idempotently.',
      inputSchema: {
        period: PeriodEnum.optional(),
        idempotencyKey: z.string().min(6).max(128),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ period = '2026-12', idempotencyKey }) => {
      try {
        const res = await executeWithIdempotency(prisma, {
          organisationId: DEFAULT_ORG_ID,
          idempotencyKey,
          toolName: 'finops_run_reconciliation',
          entityId: period,
          execute: () =>
            executePersistentReconciliation(prisma, {
              organisationId: DEFAULT_ORG_ID,
              period,
            }),
        });
        return okResult(res);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // 11. Write (Idempotent, Pending-Only): Stage Human Approval Request
  server.registerTool(
    'finops_request_approval',
    {
      title: 'Request Human Approval',
      description:
        'Write (Pending-Only): creates a PENDING ApprovalRequest attributed to Resolution Agent for Finance Manager/Controller review. Cannot self-approve or execute.',
      inputSchema: {
        exceptionId: z.string().min(3),
        idempotencyKey: z.string().min(6).max(128),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ exceptionId, idempotencyKey }) => {
      try {
        const res = await executeWithIdempotency(prisma, {
          organisationId: DEFAULT_ORG_ID,
          idempotencyKey,
          toolName: 'finops_request_approval',
          entityId: exceptionId,
          execute: () =>
            submitExceptionForApproval(prisma, {
              organisationId: DEFAULT_ORG_ID,
              exceptionId,
              requestedByUserId: 'USR-AGENT-RES',
              requestingAgent: 'Resolution Agent',
            }),
        });
        return okResult(res);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  // 12. Write (Sensitive, Dual-Gated, Idempotent): Execute ONLY Already-Human-Approved Action
  server.registerTool(
    'finops_execute_approved_action',
    {
      title: 'Execute Human-Approved Action',
      description:
        'Sensitive Write: executes ONLY an ApprovalRequest that has already been transition-approved to APPROVED by an authorized human approver (Finance Manager/Controller) distinct from the requester. Rejects PENDING/REJECTED requests and never accepts an agent-supplied approverUserId.',
      inputSchema: {
        approvalId: z.string().min(3),
        idempotencyKey: z.string().min(6).max(128),
        simulateExecutionFailure: z.boolean().optional(),
        simulateVerificationFailure: z.boolean().optional(),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({
      approvalId,
      idempotencyKey,
      simulateExecutionFailure,
      simulateVerificationFailure,
    }) => {
      try {
        const res = await executeWithIdempotency(prisma, {
          organisationId: DEFAULT_ORG_ID,
          idempotencyKey,
          toolName: 'finops_execute_approved_action',
          entityId: approvalId,
          execute: () =>
            executeApprovedRequest(prisma, {
              organisationId: DEFAULT_ORG_ID,
              approvalId,
              simulateExecutionFailure,
              simulateVerificationFailure,
            }),
        });
        return okResult(res);
      } catch (err) {
        return errorResult(err);
      }
    }
  );

  return server;
}

/**
 * Stateful Streamable HTTP transport handler compatible with TrueForge Remote MCP.
 * Supports POST (initialize + JSON-RPC requests), GET (SSE stream), and DELETE (session close).
 */
export function createMcpExpressHandler(prisma: PrismaClient) {
  const sessions = new Map<
    string,
    { server: McpServer; transport: StreamableHTTPServerTransport }
  >();

  return async (req: Request, res: Response): Promise<void> => {
    try {
      const sessionIdHeader = req.headers['mcp-session-id'];
      const sessionId = typeof sessionIdHeader === 'string' ? sessionIdHeader : undefined;

      if (req.method === 'POST') {
        if (sessionId && sessions.has(sessionId)) {
          const existing = sessions.get(sessionId)!;
          await existing.transport.handleRequest(req, res, req.body);
          return;
        }

        if (!sessionId && isInitializeRequest(req.body)) {
          const mcpServer = createFinOpsMcpServer(prisma);
          const transport = new StreamableHTTPServerTransport({
            sessionIdGenerator: () => randomUUID(),
            onsessioninitialized: (sid) => {
              sessions.set(sid, { server: mcpServer, transport });
            },
            onsessionclosed: (sid) => {
              sessions.delete(sid);
            },
          });

          transport.onclose = () => {
            const sid = transport.sessionId;
            if (sid) sessions.delete(sid);
          };

          await mcpServer.connect(transport);
          await transport.handleRequest(req, res, req.body);
          return;
        }

        res.status(400).json({
          jsonrpc: '2.0',
          error: {
            code: -32000,
            message: 'Bad Request: missing or invalid mcp-session-id for non-initialize request.',
          },
          id: null,
        });
        return;
      }

      if (req.method === 'GET' || req.method === 'DELETE') {
        if (!sessionId || !sessions.has(sessionId)) {
          res.status(400).json({
            jsonrpc: '2.0',
            error: {
              code: -32000,
              message: 'Bad Request: valid mcp-session-id header is required.',
            },
            id: null,
          });
          return;
        }

        const existing = sessions.get(sessionId)!;
        await existing.transport.handleRequest(req, res);
        return;
      }

      res.status(405).json({
        jsonrpc: '2.0',
        error: { code: -32000, message: `Method ${req.method} not allowed on /mcp.` },
        id: null,
      });
    } catch (err) {
      console.error('MCP transport error:', err);
      if (!res.headersSent) {
        res.status(500).json({
          jsonrpc: '2.0',
          error: { code: -32603, message: 'Internal MCP server error.' },
          id: null,
        });
      }
    }
  };
}
