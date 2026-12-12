import { PrismaClient } from '@prisma/client';
import { PeriodFilter } from '../types/finops.js';
import {
  mapAgentActivity,
  mapApproval,
  mapBankTransaction,
  mapException,
  mapPurchaseOrder,
  mapReconRun,
  mapSupplierInvoice,
} from './mappers.js';

function inPeriod(p: string, filter: PeriodFilter): boolean {
  return filter === 'all' || filter === 'Q3-FY27' || p === filter;
}

export async function getDashboardData(
  prisma: PrismaClient,
  organisationId: string,
  period: PeriodFilter
) {
  const [txns, invs, pos, excs, aprs, runs, acts] = await Promise.all([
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
    prisma.approvalRequest.findMany({
      where: { organisationId },
      orderBy: { requestedAt: 'desc' },
    }),
    prisma.reconciliationRun.findMany({
      where: { organisationId },
      orderBy: { startedAt: 'desc' },
      take: 10,
    }),
    prisma.agentActivityEvent.findMany({
      where: { organisationId },
      orderBy: { timestamp: 'desc' },
      take: 10,
    }),
  ]);

  const pTxns = txns.map(mapBankTransaction).filter((t) => inPeriod(t.period, period));
  const pInvs = invs.map(mapSupplierInvoice).filter((i) => inPeriod(i.period, period));
  const pPos = pos.map(mapPurchaseOrder).filter((p) => inPeriod(p.period, period));
  const pExcs = excs.map(mapException).filter((e) => inPeriod(e.period, period));
  const pAprs = aprs.map(mapApproval).filter((a) => inPeriod(a.period, period));

  const totalRecords = pTxns.length + pInvs.length + pPos.length;
  const matchedRecords =
    pTxns.filter((t) => t.status === 'matched').length +
    pInvs.filter((i) => i.status === 'matched').length +
    pPos.filter((p) => p.status === 'matched').length;

  const openExceptions = pExcs.filter(
    (e) => e.status !== 'resolved' && e.status !== 'rejected'
  );
  const pendingApprovals = pAprs.filter((a) => a.status === 'PENDING');

  const totalBankVolume = pTxns.reduce((s, t) => s + t.amount, 0);
  const reconciledAmount = pTxns
    .filter((t) => t.status === 'matched')
    .reduce((s, t) => s + t.amount, 0);

  const totalUnmatchedAmount = openExceptions.reduce((sum, e) => {
    if (e.discrepancyAmount > 0) return sum + e.discrepancyAmount;
    if (e.category === 'Batch Split') {
      const matched = pTxns
        .filter((t) => e.bankTxnIds.includes(t.id))
        .reduce((s, t) => s + t.matchedAmount, 0);
      return sum + Math.max(0, e.actualAmount - matched);
    }
    return sum + e.actualAmount;
  }, 0);

  return {
    period,
    kpis: {
      totalRecords,
      matchedRecords,
      reconRatePct: totalRecords > 0 ? Math.round((matchedRecords / totalRecords) * 100) : 0,
      openExceptionsCount: openExceptions.length,
      pendingApprovalsCount: pendingApprovals.length,
      totalBankVolume,
      reconciledAmount,
      totalUnmatchedAmount,
      pendingApprovalImpact: pendingApprovals.reduce((s, a) => s + a.financialImpact, 0),
    },
    recentRuns: runs.map(mapReconRun),
    recentActivity: acts.map(mapAgentActivity),
  };
}

export async function getReportsData(
  prisma: PrismaClient,
  organisationId: string,
  period: PeriodFilter
) {
  const [txns, invs, excs, aprs, resolutions] = await Promise.all([
    prisma.bankTransaction.findMany({
      where: { organisationId },
      include: { invoiceLinks: true, purchaseOrderLinks: true },
    }),
    prisma.supplierInvoice.findMany({
      where: { organisationId },
      include: { transactionLinks: true },
    }),
    prisma.financialException.findMany({
      where: { organisationId },
      include: {
        linkedBankTxns: { select: { id: true } },
        approvalRequests: { select: { id: true }, orderBy: { requestedAt: 'desc' } },
      },
    }),
    prisma.approvalRequest.findMany({
      where: { organisationId },
      orderBy: { requestedAt: 'desc' },
    }),
    prisma.resolutionRecord.findMany({
      where: { organisationId },
      orderBy: { executedAt: 'desc' },
    }),
  ]);

  const pTxns = txns.map(mapBankTransaction).filter((t) => inPeriod(t.period, period));
  const pInvs = invs.map(mapSupplierInvoice).filter((i) => inPeriod(i.period, period));
  const pExcs = excs.map(mapException).filter((e) => inPeriod(e.period, period));
  const pAprs = aprs.map(mapApproval).filter((a) => inPeriod(a.period, period));

  const totalBankVolume = pTxns.reduce((s, t) => s + t.amount, 0);
  const reconciledVolume = pTxns
    .filter((t) => t.status === 'matched')
    .reduce((s, t) => s + t.amount, 0);

  const resolvedExceptions = pExcs.filter((e) => e.status === 'resolved');
  const unresolvedExceptions = pExcs.filter(
    (e) => e.status !== 'resolved' && e.status !== 'rejected'
  );
  const rejectedExceptions = pExcs.filter((e) => e.status === 'rejected');

  const decided = pAprs.filter((a) => a.status !== 'PENDING');
  const verified = decided.filter((a) => a.status === 'VERIFIED' || a.verificationStatus === 'verified');

  return {
    period,
    summary: {
      totalBankVolume,
      reconciledVolume,
      resolvedCount: resolvedExceptions.length,
      unresolvedCount: unresolvedExceptions.length,
      rejectedCount: rejectedExceptions.length,
      decidedApprovalsCount: decided.length,
      verifiedApprovalsCount: verified.length,
      verificationPassRatePct:
        decided.length > 0 ? Math.round((verified.length / decided.length) * 100) : 0,
    },
    exceptions: pExcs,
    approvals: pAprs,
    resolutions,
    invoices: pInvs,
    transactions: pTxns,
  };
}
