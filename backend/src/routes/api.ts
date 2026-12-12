import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { DEFAULT_ORG_ID } from '../../prisma/seed.js';
import { PeriodFilter } from '../types/finops.js';
import {
  approveAndExecuteRequest,
  cancelApprovalRequest,
  DomainError,
  rejectApprovalRequest,
} from '../services/approvalStateMachine.js';
import {
  reverifyInvestigation,
  submitExceptionForApproval,
} from '../services/investigationService.js';
import { appendAuditEntry } from '../services/auditService.js';
import { getDashboardData, getReportsData } from '../services/analyticsService.js';
import {
  mapAgentActivity,
  mapApproval,
  mapAuditLog,
  mapBankTransaction,
  mapException,
  mapOrgSettings,
  mapPurchaseOrder,
  mapReconRun,
  mapSupplierInvoice,
} from '../services/mappers.js';
import { executePersistentReconciliation } from '../services/reconciliationService.js';

const periodSchema = z.enum(['2026-12', '2026-11', 'Q3-FY27', 'all']).default('2026-12');

function inPeriod(p: string, filter: PeriodFilter): boolean {
  return filter === 'all' || filter === 'Q3-FY27' || p === filter;
}

export function createApiRouter(prisma: PrismaClient): Router {
  const router = Router();

  // Healthcheck
  router.get('/health', async (_req, res, next) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ status: 'ok', database: 'connected', timestamp: new Date().toISOString() });
    } catch (err) {
      next(err);
    }
  });

  // Seeded Users
  router.get('/users', async (_req, res, next) => {
    try {
      const users = await prisma.user.findMany({
        where: { organisationId: DEFAULT_ORG_ID },
        orderBy: { id: 'asc' },
      });
      res.json({ users });
    } catch (err) {
      next(err);
    }
  });

  // Dashboard Statistics
  router.get('/dashboard', async (req, res, next) => {
    try {
      const period = periodSchema.parse(req.query.period);
      const data = await getDashboardData(prisma, DEFAULT_ORG_ID, period);
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  // Bank Transactions
  router.get('/transactions', async (req, res, next) => {
    try {
      const period = periodSchema.parse(req.query.period);
      const status = typeof req.query.status === 'string' ? req.query.status : 'all';
      const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

      const rows = await prisma.bankTransaction.findMany({
        where: { organisationId: DEFAULT_ORG_ID },
        include: { invoiceLinks: true, purchaseOrderLinks: true },
        orderBy: { date: 'desc' },
      });

      const items = rows
        .map(mapBankTransaction)
        .filter((t) => inPeriod(t.period, period))
        .filter((t) => (status === 'all' ? true : t.status === status))
        .filter(
          (t) =>
            !search ||
            t.id.toLowerCase().includes(search) ||
            t.utr.toLowerCase().includes(search) ||
            t.supplierName.toLowerCase().includes(search) ||
            t.narration.toLowerCase().includes(search)
        );

      res.json({ transactions: items });
    } catch (err) {
      next(err);
    }
  });

  // Supplier Invoices
  router.get('/invoices', async (req, res, next) => {
    try {
      const period = periodSchema.parse(req.query.period);
      const status = typeof req.query.status === 'string' ? req.query.status : 'all';
      const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

      const rows = await prisma.supplierInvoice.findMany({
        where: { organisationId: DEFAULT_ORG_ID },
        include: { transactionLinks: true },
        orderBy: { date: 'desc' },
      });

      const items = rows
        .map(mapSupplierInvoice)
        .filter((i) => inPeriod(i.period, period))
        .filter((i) => (status === 'all' ? true : i.status === status))
        .filter(
          (i) =>
            !search ||
            i.invoiceNumber.toLowerCase().includes(search) ||
            i.supplierName.toLowerCase().includes(search) ||
            (i.poNumber ?? '').toLowerCase().includes(search) ||
            i.supplierGstin.toLowerCase().includes(search)
        );

      res.json({ invoices: items });
    } catch (err) {
      next(err);
    }
  });

  // Purchase Orders
  router.get('/purchase-orders', async (req, res, next) => {
    try {
      const period = periodSchema.parse(req.query.period);
      const status = typeof req.query.status === 'string' ? req.query.status : 'all';
      const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

      const rows = await prisma.purchaseOrder.findMany({
        where: { organisationId: DEFAULT_ORG_ID },
        include: { invoices: { select: { id: true } } },
        orderBy: { date: 'desc' },
      });

      const items = rows
        .map(mapPurchaseOrder)
        .filter((p) => inPeriod(p.period, period))
        .filter((p) => (status === 'all' ? true : p.status === status))
        .filter(
          (p) =>
            !search ||
            p.poNumber.toLowerCase().includes(search) ||
            p.supplierName.toLowerCase().includes(search) ||
            p.grnNumber.toLowerCase().includes(search) ||
            p.category.toLowerCase().includes(search)
        );

      res.json({ purchaseOrders: items });
    } catch (err) {
      next(err);
    }
  });

  // Reconciliation Runs & Start Execution
  router.get('/reconciliation/runs', async (_req, res, next) => {
    try {
      const rows = await prisma.reconciliationRun.findMany({
        where: { organisationId: DEFAULT_ORG_ID },
        orderBy: { startedAt: 'desc' },
      });
      res.json({ runs: rows.map(mapReconRun) });
    } catch (err) {
      next(err);
    }
  });

  router.post('/reconciliation/start', async (req, res, next) => {
    try {
      const schema = z.object({
        period: periodSchema.optional(),
        triggeredByUserId: z.string().min(1).optional(),
      });
      const body = schema.parse(req.body ?? {});
      const result = await executePersistentReconciliation(prisma, {
        organisationId: DEFAULT_ORG_ID,
        period: body.period ?? '2026-12',
        triggeredByUserId: body.triggeredByUserId,
      });
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });

  // Exceptions
  router.get('/exceptions', async (req, res, next) => {
    try {
      const period = periodSchema.parse(req.query.period);
      const status = typeof req.query.status === 'string' ? req.query.status : 'all';
      const severity = typeof req.query.severity === 'string' ? req.query.severity : 'all';

      const rows = await prisma.financialException.findMany({
        where: { organisationId: DEFAULT_ORG_ID },
        include: {
          linkedBankTxns: { select: { id: true } },
          approvalRequests: { select: { id: true }, orderBy: { requestedAt: 'desc' } },
        },
        orderBy: { detectedAt: 'desc' },
      });

      const items = rows
        .map(mapException)
        .filter((e) => inPeriod(e.period, period))
        .filter((e) => (status === 'all' ? true : e.status === status))
        .filter((e) => (severity === 'all' ? true : e.severity === severity));

      res.json({ exceptions: items });
    } catch (err) {
      next(err);
    }
  });

  // Investigations (Single Exception Dossier + Actions)
  router.get('/investigations/:id', async (req, res, next) => {
    try {
      const exc = await prisma.financialException.findFirst({
        where: { id: req.params.id, organisationId: DEFAULT_ORG_ID },
        include: {
          linkedBankTxns: { select: { id: true } },
          approvalRequests: { select: { id: true }, orderBy: { requestedAt: 'desc' } },
        },
      });
      if (!exc) {
        throw new DomainError(404, 'EXCEPTION_NOT_FOUND', `Exception ${req.params.id} not found.`);
      }
      res.json({ exception: mapException(exc) });
    } catch (err) {
      next(err);
    }
  });

  router.post('/investigations/:id/reverify', async (req, res, next) => {
    try {
      const schema = z.object({ actorUserId: z.string().optional() });
      const body = schema.parse(req.body ?? {});
      const exception = await reverifyInvestigation(prisma, {
        organisationId: DEFAULT_ORG_ID,
        exceptionId: req.params.id,
        actorUserId: body.actorUserId,
      });
      res.json({ exception });
    } catch (err) {
      next(err);
    }
  });

  router.post('/investigations/:id/submit-approval', async (req, res, next) => {
    try {
      const schema = z.object({
        requestedByUserId: z.string().min(1),
      });
      const body = schema.parse(req.body ?? {});
      const approval = await submitExceptionForApproval(prisma, {
        organisationId: DEFAULT_ORG_ID,
        exceptionId: req.params.id,
        requestedByUserId: body.requestedByUserId,
      });
      res.status(201).json({ approval });
    } catch (err) {
      next(err);
    }
  });

  // Approvals & Server-Side State Machine
  router.get('/approvals', async (req, res, next) => {
    try {
      const period = periodSchema.parse(req.query.period);
      const status = typeof req.query.status === 'string' ? req.query.status : 'all';

      const rows = await prisma.approvalRequest.findMany({
        where: { organisationId: DEFAULT_ORG_ID },
        orderBy: { requestedAt: 'desc' },
      });

      const items = rows
        .map(mapApproval)
        .filter((a) => inPeriod(a.period, period))
        .filter((a) => (status === 'all' ? true : a.status === status));

      res.json({ approvals: items });
    } catch (err) {
      next(err);
    }
  });

  router.post('/approvals/:id/approve', async (req, res, next) => {
    try {
      const schema = z.object({
        approverUserId: z.string().min(1),
        note: z.string().max(500).optional(),
        deferExecution: z.boolean().optional(),
        simulateExecutionFailure: z.boolean().optional(),
        simulateVerificationFailure: z.boolean().optional(),
      });
      const body = schema.parse(req.body ?? {});
      const approval = await approveAndExecuteRequest(prisma, {
        organisationId: DEFAULT_ORG_ID,
        approvalId: req.params.id,
        approverUserId: body.approverUserId,
        note: body.note,
        deferExecution: body.deferExecution,
        simulateExecutionFailure: body.simulateExecutionFailure,
        simulateVerificationFailure: body.simulateVerificationFailure,
      });
      res.json({ approval });
    } catch (err) {
      next(err);
    }
  });

  router.post('/approvals/:id/reject', async (req, res, next) => {
    try {
      const schema = z.object({
        approverUserId: z.string().min(1),
        reason: z.string().trim().min(3, 'Rejection reason must be at least 3 characters.'),
      });
      const body = schema.parse(req.body ?? {});
      const approval = await rejectApprovalRequest(prisma, {
        organisationId: DEFAULT_ORG_ID,
        approvalId: req.params.id,
        approverUserId: body.approverUserId,
        reason: body.reason,
      });
      res.json({ approval });
    } catch (err) {
      next(err);
    }
  });

  router.post('/approvals/:id/cancel', async (req, res, next) => {
    try {
      const schema = z.object({
        userId: z.string().min(1),
        reason: z.string().optional(),
      });
      const body = schema.parse(req.body ?? {});
      const approval = await cancelApprovalRequest(prisma, {
        organisationId: DEFAULT_ORG_ID,
        approvalId: req.params.id,
        userId: body.userId,
        reason: body.reason,
      });
      res.json({ approval });
    } catch (err) {
      next(err);
    }
  });

  // Agent Activity
  router.get('/agent-activity', async (req, res, next) => {
    try {
      const agent = typeof req.query.agent === 'string' ? req.query.agent : 'all';
      const status = typeof req.query.status === 'string' ? req.query.status : 'all';

      const rows = await prisma.agentActivityEvent.findMany({
        where: { organisationId: DEFAULT_ORG_ID },
        orderBy: { timestamp: 'desc' },
      });

      const items = rows
        .map(mapAgentActivity)
        .filter((e) => (agent === 'all' ? true : e.agent === agent))
        .filter((e) => (status === 'all' ? true : e.status === status));

      res.json({ activities: items });
    } catch (err) {
      next(err);
    }
  });

  // Reports
  router.get('/reports', async (req, res, next) => {
    try {
      const period = periodSchema.parse(req.query.period);
      const report = await getReportsData(prisma, DEFAULT_ORG_ID, period);
      res.json(report);
    } catch (err) {
      next(err);
    }
  });

  // Audit History
  router.get('/audit-logs', async (req, res, next) => {
    try {
      const actorType = typeof req.query.actorType === 'string' ? req.query.actorType : 'all';
      const entityType = typeof req.query.entityType === 'string' ? req.query.entityType : 'all';
      const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

      const rows = await prisma.auditLogEntry.findMany({
        where: { organisationId: DEFAULT_ORG_ID },
        orderBy: { seq: 'desc' },
      });

      const items = rows
        .map(mapAuditLog)
        .filter((a) => (actorType === 'all' ? true : a.actorType === actorType))
        .filter((a) => (entityType === 'all' ? true : a.entityType === entityType))
        .filter(
          (a) =>
            !search ||
            a.id.toLowerCase().includes(search) ||
            a.actor.toLowerCase().includes(search) ||
            a.action.toLowerCase().includes(search) ||
            a.entityId.toLowerCase().includes(search) ||
            a.summary.toLowerCase().includes(search)
        );

      res.json({ auditLogs: items });
    } catch (err) {
      next(err);
    }
  });

  // Organisation Settings
  router.get('/settings', async (_req, res, next) => {
    try {
      const org = await prisma.organisation.findUniqueOrThrow({
        where: { id: DEFAULT_ORG_ID },
      });
      res.json({ settings: mapOrgSettings(org) });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/settings', async (req, res, next) => {
    try {
      const schema = z.object({
        orgName: z.string().trim().min(2).max(120).optional(),
        gstin: z.string().trim().min(15).max(15).optional(),
        pan: z.string().trim().min(10).max(10).optional(),
        fyLabel: z.string().trim().min(3).max(40).optional(),
        autoMatchToleranceInr: z.number().min(0).max(100000).optional(),
        tdsAutoReconcileEnabled: z.boolean().optional(),
        approvalThresholdInr: z.number().min(0).max(10000000).optional(),
        duplicateDetectionWindowDays: z.number().int().min(1).max(365).optional(),
        trueForgePipelineEndpoint: z.string().url().optional(),
        erpConnector: z.string().trim().min(2).max(120).optional(),
        updatedByUserId: z.string().optional(),
      });

      const parsed = schema.parse(req.body ?? {});
      const { updatedByUserId, ...fields } = parsed;

      let actor = 'Ananya Deshmukh (Finance Manager)';
      if (updatedByUserId) {
        const u = await prisma.user.findUnique({ where: { id: updatedByUserId } });
        if (u) actor = `${u.name} (${u.title})`;
      }

      const updated = await prisma.$transaction(async (tx) => {
        const org = await tx.organisation.update({
          where: { id: DEFAULT_ORG_ID },
          data: fields,
        });

        await appendAuditEntry(tx, {
          organisationId: DEFAULT_ORG_ID,
          actorUserId: updatedByUserId,
          actor,
          actorType: 'human',
          action: 'SETTINGS_UPDATED',
          entityType: 'Settings',
          entityId: DEFAULT_ORG_ID,
          summary: `Updated FinOps policy settings (${Object.keys(fields).join(', ')}).`,
        });

        return org;
      });

      res.json({ settings: mapOrgSettings(updated) });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
