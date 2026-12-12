import {
  BankTransactionDTO,
  FinancialExceptionDTO,
  OrgSettingsDTO,
  PeriodFilter,
  PurchaseOrderDTO,
  SupplierInvoiceDTO,
} from '../types/finops.js';

export interface ReconciliationRunDTO {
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

export interface ReconciliationEngineInput {
  runId: string;
  timestamp: string;
  period: PeriodFilter;
  triggeredBy: string;
  settings: OrgSettingsDTO;
  bankTransactions: BankTransactionDTO[];
  invoices: SupplierInvoiceDTO[];
  purchaseOrders: PurchaseOrderDTO[];
  exceptions: FinancialExceptionDTO[];
}

export interface ReconciliationEngineOutput {
  bankTransactions: BankTransactionDTO[];
  invoices: SupplierInvoiceDTO[];
  purchaseOrders: PurchaseOrderDTO[];
  exceptions: FinancialExceptionDTO[];
  newExceptions: FinancialExceptionDTO[];
  run: ReconciliationRunDTO;
  summary: {
    newlyAutoMatched: number;
    duplicatesDetected: number;
    openExceptionsCount: number;
  };
}

function inSelectedPeriod(itemPeriod: string, filter: PeriodFilter): boolean {
  return filter === 'all' || filter === 'Q3-FY27' || itemPeriod === filter;
}

function daysBetween(dateA: string, dateB: string): number {
  const msA = new Date(dateA).getTime();
  const msB = new Date(dateB).getTime();
  if (Number.isNaN(msA) || Number.isNaN(msB)) return Infinity;
  return Math.abs(msA - msB) / (1000 * 60 * 60 * 24);
}

function isTdsMatch(baseAmount: number, variance: number): boolean {
  if (baseAmount <= 0 || variance <= 0) return false;
  const tdsRates = [0.01, 0.02, 0.1];
  return tdsRates.some((rate) => Math.abs(baseAmount * rate - variance) <= 2);
}

/**
 * Authoritative deterministic three-way reconciliation engine executed on the backend.
 */
export function runReconciliationEngine(
  input: ReconciliationEngineInput
): ReconciliationEngineOutput {
  const {
    runId,
    timestamp,
    period,
    triggeredBy,
    settings,
    bankTransactions,
    invoices,
    purchaseOrders,
    exceptions,
  } = input;

  const nextTxns = bankTransactions.map((t) => ({ ...t }));
  const nextInvs = invoices.map((i) => ({ ...i }));
  const nextPos = purchaseOrders.map((p) => ({ ...p }));
  const nextExceptions = exceptions.map((e) => ({ ...e, timeline: [...e.timeline] }));
  const newExceptions: FinancialExceptionDTO[] = [];

  const excById = new Map(nextExceptions.map((e) => [e.id, e]));
  const invById = new Map(nextInvs.map((i) => [i.id, i]));
  const poByNumber = new Map(nextPos.map((p) => [p.poNumber, p]));
  const txnById = new Map(nextTxns.map((t) => [t.id, t]));

  let newlyAutoMatched = 0;
  let duplicatesDetected = 0;

  // 1. Relationship-based Duplicate Invoice detection within configured window
  const activeInvoicesInPeriod = nextInvs.filter((inv) => inSelectedPeriod(inv.period, period));
  const seenKeys = new Map<string, SupplierInvoiceDTO>();

  for (const inv of activeInvoicesInPeriod) {
    const linkedExc = inv.exceptionId ? excById.get(inv.exceptionId) : undefined;
    if (linkedExc && (linkedExc.status === 'resolved' || linkedExc.status === 'rejected')) {
      continue;
    }

    const key = `${inv.supplierGstin}|${inv.poNumber || 'NO_PO'}|${inv.totalAmount.toFixed(2)}`;
    const prior = seenKeys.get(key);
    if (
      prior &&
      daysBetween(prior.date, inv.date) <= settings.duplicateDetectionWindowDays
    ) {
      inv.status = 'duplicate';
      duplicatesDetected += 1;

      if (!inv.exceptionId) {
        const newExcId = `EXC-2026-${420 + nextExceptions.length}`;
        inv.exceptionId = newExcId;
        const created: FinancialExceptionDTO = {
          id: newExcId,
          title: `Duplicate Invoice Detected: ${inv.invoiceNumber} mirrors ${prior.invoiceNumber}`,
          category: 'Duplicate Invoice',
          severity: 'critical',
          status: 'open',
          supplierName: inv.supplierName,
          invoiceId: inv.id,
          invoiceNumber: inv.invoiceNumber,
          bankTxnIds: prior.linkedBankTxnIds,
          poNumber: inv.poNumber,
          expectedAmount: prior.totalAmount,
          actualAmount: prior.totalAmount + inv.totalAmount,
          discrepancyAmount: inv.totalAmount,
          detectedAt: timestamp,
          period: inv.period,
          evidence: [
            `Duplicate fingerprint matched ${prior.invoiceNumber} within ${settings.duplicateDetectionWindowDays}-day window.`,
            `Shared GSTIN ${inv.supplierGstin}, PO ${inv.poNumber || 'N/A'}, and gross total ₹${inv.totalAmount.toLocaleString('en-IN')}.`,
          ],
          suspectedRootCause:
            'Potential duplicate invoice ingestion sharing identical vendor GSTIN, PO, and value.',
          agentConfidence: 96,
          confidenceExplanation:
            'Exact GSTIN + PO + Gross Amount collision within configured duplicate detection window.',
          proposedResolution: `Quarantine ${inv.invoiceNumber} and place payment block in ERP.`,
          proposedActionType: 'Duplicate Payment Block',
          timeline: [
            {
              id: `ST-${Date.now()}-${inv.id}`,
              timestamp,
              agent: 'Reconciliation Agent',
              action: `Detected Duplicate Fingerprint Collision (${inv.invoiceNumber})`,
              detail: `Collided with ${prior.invoiceNumber} under ${settings.duplicateDetectionWindowDays}d window.`,
              toolCall: `dup_guard.check_collision(po="${inv.poNumber || ''}", amt=${inv.totalAmount})`,
              status: 'flagged',
            },
          ],
        };
        nextExceptions.unshift(created);
        newExceptions.push(created);
        excById.set(created.id, created);
      }
    } else {
      seenKeys.set(key, inv);
    }
  }

  // 2. Three-way matching pass on Bank Transactions in scope
  for (const txn of nextTxns) {
    if (!inSelectedPeriod(txn.period, period)) continue;

    const linkedExc = txn.exceptionId ? excById.get(txn.exceptionId) : undefined;
    if (linkedExc && (linkedExc.status === 'resolved' || linkedExc.status === 'rejected')) {
      continue;
    }

    const activeLinkedInvs = txn.linkedInvoiceIds
      .map((id) => invById.get(id))
      .filter((i): i is SupplierInvoiceDTO => i !== undefined && i.status !== 'duplicate');

    if (activeLinkedInvs.length === 0) {
      txn.status = 'unmatched';
      txn.matchedAmount = 0;
      continue;
    }

    const invoicedSum = activeLinkedInvs.reduce((s, i) => s + i.totalAmount, 0);
    const diff = Math.abs(txn.amount - invoicedSum);

    const poNumbers = Array.from(
      new Set(activeLinkedInvs.map((i) => i.poNumber).filter((p): p is string => Boolean(p)))
    );
    const linkedPos = poNumbers
      .map((num) => poByNumber.get(num))
      .filter((p): p is PurchaseOrderDTO => Boolean(p));

    const hasShortSupply = linkedPos.some((po) => po.receivedQty < po.orderedQty);
    const poTotalSum = linkedPos.reduce((s, p) => s + p.totalAmount, 0);
    const poMatches =
      linkedPos.length === 0 ||
      Math.abs(invoicedSum - poTotalSum) <= settings.autoMatchToleranceInr;

    if (
      activeLinkedInvs.length === 1 &&
      diff <= settings.autoMatchToleranceInr &&
      !hasShortSupply &&
      poMatches
    ) {
      if (txn.status !== 'matched') {
        newlyAutoMatched += 1;
      }
      txn.status = 'matched';
      txn.matchedAmount = txn.amount;
      activeLinkedInvs[0].status = 'matched';
      linkedPos.forEach((po) => {
        po.status = 'matched';
      });
      if (linkedExc && linkedExc.status !== 'resolved') {
        linkedExc.status = 'resolved';
        linkedExc.verificationResult = `Auto-matched within ₹${settings.autoMatchToleranceInr} tolerance in run ${runId}.`;
      }
      continue;
    }

    if (activeLinkedInvs.length > 1 && diff <= settings.autoMatchToleranceInr) {
      if (txn.amount <= settings.approvalThresholdInr) {
        if (txn.status !== 'matched') newlyAutoMatched += 1;
        txn.status = 'matched';
        txn.matchedAmount = txn.amount;
        activeLinkedInvs.forEach((i) => {
          i.status = 'matched';
        });
        linkedPos.forEach((po) => {
          po.status = 'matched';
        });
      } else {
        txn.status = 'partial';
        txn.matchedAmount = activeLinkedInvs[0].totalAmount;
        activeLinkedInvs.forEach((i) => {
          i.status = 'partial';
        });
      }
      continue;
    }

    const singleInv = activeLinkedInvs[0];
    if (
      settings.tdsAutoReconcileEnabled &&
      activeLinkedInvs.length === 1 &&
      isTdsMatch(singleInv.baseAmount, singleInv.totalAmount - txn.amount)
    ) {
      txn.status = 'partial';
      txn.matchedAmount = txn.amount;
      singleInv.status = 'partial';
      continue;
    }

    txn.status = 'partial';
    txn.matchedAmount = Math.min(txn.amount, invoicedSum);
    activeLinkedInvs.forEach((i) => {
      if (i.status !== 'duplicate') i.status = 'partial';
    });
  }

  // 3. Check unlinked or rate-mismatched Invoices against POs
  for (const inv of nextInvs) {
    if (!inSelectedPeriod(inv.period, period)) continue;
    if (inv.status === 'duplicate') continue;
    const linkedExc = inv.exceptionId ? excById.get(inv.exceptionId) : undefined;
    if (linkedExc && (linkedExc.status === 'resolved' || linkedExc.status === 'rejected')) {
      continue;
    }
    const hasBankPayment = inv.linkedBankTxnIds.some((id) => txnById.has(id));
    if (!hasBankPayment) {
      inv.status = 'unmatched';
      if (inv.poNumber) {
        const po = poByNumber.get(inv.poNumber);
        if (po && Math.abs(inv.totalAmount - po.totalAmount) > settings.autoMatchToleranceInr) {
          po.status = 'unmatched';
        }
      }
    }
  }

  // 4. Compute run summary strictly for the active period
  const scopeTxns = nextTxns.filter((t) => inSelectedPeriod(t.period, period));
  const scopeInvs = nextInvs.filter((i) => inSelectedPeriod(i.period, period));
  const scopePos = nextPos.filter((p) => inSelectedPeriod(p.period, period));
  const scopeExcs = nextExceptions.filter((e) => inSelectedPeriod(e.period, period));

  const matchedCount =
    scopeTxns.filter((t) => t.status === 'matched').length +
    scopeInvs.filter((i) => i.status === 'matched').length +
    scopePos.filter((p) => p.status === 'matched').length;

  const partialCount =
    scopeTxns.filter((t) => t.status === 'partial').length +
    scopeInvs.filter((i) => i.status === 'partial').length +
    scopePos.filter((p) => p.status === 'partial').length;

  const unmatchedCount =
    scopeTxns.filter((t) => t.status === 'unmatched').length +
    scopeInvs.filter((i) => i.status === 'unmatched').length +
    scopePos.filter((p) => p.status === 'unmatched').length;

  const duplicateCount =
    scopeTxns.filter((t) => t.status === 'duplicate').length +
    scopeInvs.filter((i) => i.status === 'duplicate').length +
    scopePos.filter((p) => p.status === 'duplicate').length;

  const totalVolumeInr = scopeTxns.reduce((s, t) => s + t.amount, 0);
  const matchedVolumeInr = scopeTxns
    .filter((t) => t.status === 'matched')
    .reduce((s, t) => s + t.amount, 0);

  const openExceptionsCount = scopeExcs.filter(
    (e) => e.status !== 'resolved' && e.status !== 'rejected'
  ).length;

  const run: ReconciliationRunDTO = {
    id: runId,
    startedAt: timestamp,
    completedAt: timestamp,
    period: period === '2026-11' ? '2026-11' : '2026-12',
    triggeredBy,
    recordsProcessed: scopeTxns.length + scopeInvs.length + scopePos.length,
    matchedCount,
    partialCount,
    unmatchedCount,
    duplicateCount,
    totalVolumeInr,
    matchedVolumeInr,
    status: openExceptionsCount > 0 ? 'completed_with_exceptions' : 'completed',
  };

  return {
    bankTransactions: nextTxns,
    invoices: nextInvs,
    purchaseOrders: nextPos,
    exceptions: nextExceptions,
    newExceptions,
    run,
    summary: {
      newlyAutoMatched,
      duplicatesDetected,
      openExceptionsCount,
    },
  };
}
