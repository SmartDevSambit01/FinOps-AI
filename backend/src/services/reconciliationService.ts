import { PrismaClient } from '@prisma/client';
import { runReconciliationEngine } from '../engine/reconciliationEngine.js';
import { PeriodFilter } from '../types/finops.js';
import { appendAuditEntry } from './auditService.js';
import {
  mapBankTransaction,
  mapException,
  mapOrgSettings,
  mapPurchaseOrder,
  mapReconRun,
  mapSupplierInvoice,
} from './mappers.js';
import { DomainError } from './approvalStateMachine.js';

export async function executePersistentReconciliation(
  prisma: PrismaClient,
  params: {
    organisationId: string;
    period: PeriodFilter;
    triggeredByUserId?: string;
  }
) {
  const { organisationId, period, triggeredByUserId } = params;

  const org = await prisma.organisation.findUnique({ where: { id: organisationId } });
  if (!org) {
    throw new DomainError(404, 'ORG_NOT_FOUND', `Organisation ${organisationId} not found.`);
  }

  let triggeredBy = 'System Pipeline';
  if (triggeredByUserId) {
    const user = await prisma.user.findUnique({ where: { id: triggeredByUserId } });
    if (user) triggeredBy = `${user.name} (Manual Run)`;
  }

  const [dbTxns, dbInvs, dbPos, dbExcs, existingRunCount] = await Promise.all([
    prisma.bankTransaction.findMany({
      where: { organisationId },
      include: { invoiceLinks: true, purchaseOrderLinks: true },
    }),
    prisma.supplierInvoice.findMany({
      where: { organisationId },
      include: { transactionLinks: true },
    }),
    prisma.purchaseOrder.findMany({
      where: { organisationId },
      include: { invoices: { select: { id: true } } },
    }),
    prisma.financialException.findMany({
      where: { organisationId },
      include: {
        linkedBankTxns: { select: { id: true } },
        approvalRequests: { select: { id: true }, orderBy: { requestedAt: 'desc' } },
      },
    }),
    prisma.reconciliationRun.count({ where: { organisationId } }),
  ]);

  const ts = new Date().toISOString();
  const newRunId = `REC-2026-${1212 + existingRunCount}`;

  const result = runReconciliationEngine({
    runId: newRunId,
    timestamp: ts,
    period,
    triggeredBy,
    settings: mapOrgSettings(org),
    bankTransactions: dbTxns.map(mapBankTransaction),
    invoices: dbInvs.map(mapSupplierInvoice),
    purchaseOrders: dbPos.map(mapPurchaseOrder),
    exceptions: dbExcs.map(mapException),
  });

  await prisma.$transaction(async (tx) => {
    const persistedRun = await tx.reconciliationRun.create({
      data: {
        id: result.run.id,
        organisationId,
        startedAt: result.run.startedAt,
        completedAt: result.run.completedAt,
        period: result.run.period,
        triggeredByUserId: triggeredByUserId ?? null,
        triggeredBy: result.run.triggeredBy,
        recordsProcessed: result.run.recordsProcessed,
        matchedCount: result.run.matchedCount,
        partialCount: result.run.partialCount,
        unmatchedCount: result.run.unmatchedCount,
        duplicateCount: result.run.duplicateCount,
        totalVolumeInr: result.run.totalVolumeInr,
        matchedVolumeInr: result.run.matchedVolumeInr,
        status: result.run.status,
      },
    });

    for (const newExc of result.newExceptions) {
      await tx.financialException.create({
        data: {
          id: newExc.id,
          organisationId,
          reconciliationRunId: persistedRun.id,
          title: newExc.title,
          category: newExc.category,
          severity: newExc.severity,
          status: newExc.status,
          supplierName: newExc.supplierName,
          invoiceId: newExc.invoiceId ?? null,
          invoiceNumber: newExc.invoiceNumber ?? null,
          poNumber: newExc.poNumber ?? null,
          expectedAmount: newExc.expectedAmount,
          actualAmount: newExc.actualAmount,
          discrepancyAmount: newExc.discrepancyAmount,
          detectedAt: newExc.detectedAt,
          period: newExc.period,
          evidenceJson: JSON.stringify(newExc.evidence),
          suspectedRootCause: newExc.suspectedRootCause,
          agentConfidence: newExc.agentConfidence,
          confidenceExplanation: newExc.confidenceExplanation,
          proposedResolution: newExc.proposedResolution,
          proposedActionType: newExc.proposedActionType,
          timelineJson: JSON.stringify(newExc.timeline),
          verificationResult: newExc.verificationResult ?? null,
        },
      });
    }

    for (const exc of result.exceptions) {
      if (result.newExceptions.some((n) => n.id === exc.id)) continue;
      await tx.financialException.update({
        where: { id: exc.id },
        data: {
          status: exc.status,
          verificationResult: exc.verificationResult ?? null,
          timelineJson: JSON.stringify(exc.timeline),
        },
      });
    }

    for (const txn of result.bankTransactions) {
      await tx.bankTransaction.update({
        where: { id: txn.id },
        data: {
          status: txn.status,
          matchedAmount: txn.matchedAmount,
          exceptionId: txn.exceptionId ?? null,
        },
      });
    }

    for (const inv of result.invoices) {
      await tx.supplierInvoice.update({
        where: { id: inv.id },
        data: {
          status: inv.status,
          exceptionId: inv.exceptionId ?? null,
        },
      });
    }

    for (const po of result.purchaseOrders) {
      await tx.purchaseOrder.update({
        where: { id: po.id },
        data: { status: po.status },
      });
    }

    await tx.agentActivityEvent.createMany({
      data: [
        {
          id: `ACT-${Date.now()}-1`,
          organisationId,
          runId: newRunId,
          reconciliationRunId: persistedRun.id,
          timestamp: ts,
          agent: 'Orchestrator Agent',
          task: `Triggered Reconciliation Run ${newRunId}`,
          status: 'handoff',
          durationMs: 280,
          retries: 0,
          handoffTo: 'Reconciliation Agent',
          entityRef: newRunId,
          toolCallsJson: JSON.stringify([
            {
              name: 'pipeline.start',
              target: `period=${period}`,
              result: 'Run initialized cleanly',
              status: 'ok',
            },
          ]),
        },
        {
          id: `ACT-${Date.now()}-2`,
          organisationId,
          runId: newRunId,
          reconciliationRunId: persistedRun.id,
          timestamp: ts,
          agent: 'Reconciliation Agent',
          task: `Executed Deterministic 3-Way Match (${result.summary.newlyAutoMatched} newly matched, ${result.summary.duplicatesDetected} duplicate check hits)`,
          status: 'completed',
          durationMs: 1180,
          retries: 0,
          handoffTo: 'Reporting Agent',
          entityRef: newRunId,
          toolCallsJson: JSON.stringify([
            {
              name: 'recon_engine.run_batch',
              target: `tolerance=₹${org.autoMatchToleranceInr} | dupWindow=${org.duplicateDetectionWindowDays}d`,
              result: `${result.run.matchedCount}/${result.run.recordsProcessed} matched · ${result.summary.openExceptionsCount} open exceptions`,
              status: 'ok',
            },
          ]),
        },
        {
          id: `ACT-${Date.now()}-3`,
          organisationId,
          runId: newRunId,
          reconciliationRunId: persistedRun.id,
          timestamp: ts,
          agent: 'Reporting Agent',
          task: `Persisted Run ${newRunId} & Sealed Audit Checkpoint`,
          status: 'completed',
          durationMs: 390,
          retries: 0,
          entityRef: newRunId,
          toolCallsJson: JSON.stringify([
            {
              name: 'metrics.publish_run',
              target: newRunId,
              result: `Processed ${result.run.recordsProcessed} records`,
              status: 'ok',
            },
          ]),
        },
      ],
    });

    await appendAuditEntry(tx, {
      organisationId,
      actorUserId: triggeredByUserId,
      actor: triggeredBy,
      actorType: triggeredByUserId ? 'human' : 'system',
      action: 'RECON_RUN_TRIGGERED',
      entityType: 'ReconciliationRun',
      entityId: newRunId,
      summary: `Reconciliation run ${newRunId} processed ${result.run.recordsProcessed} records (${result.summary.newlyAutoMatched} newly auto-matched, ${result.summary.openExceptionsCount} open exceptions).`,
      afterState: `status=${result.run.status}`,
      timestamp: ts,
    });
  });

  return {
    run: mapReconRun(
      (await prisma.reconciliationRun.findUniqueOrThrow({ where: { id: newRunId } }))
    ),
    summary: result.summary,
  };
}
