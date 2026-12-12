-- CreateTable
CREATE TABLE "Organisation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "orgName" TEXT NOT NULL,
    "gstin" TEXT NOT NULL,
    "pan" TEXT NOT NULL,
    "fyLabel" TEXT NOT NULL,
    "autoMatchToleranceInr" REAL NOT NULL DEFAULT 50,
    "tdsAutoReconcileEnabled" BOOLEAN NOT NULL DEFAULT true,
    "approvalThresholdInr" REAL NOT NULL DEFAULT 25000,
    "duplicateDetectionWindowDays" INTEGER NOT NULL DEFAULT 45,
    "trueForgePipelineEndpoint" TEXT NOT NULL,
    "erpConnector" TEXT NOT NULL,
    "bankFeedStatus" TEXT NOT NULL DEFAULT 'Connected',
    "gstnSyncStatus" TEXT NOT NULL DEFAULT 'Connected',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "organisationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "avatarInitials" TEXT NOT NULL,
    "canApprove" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "User_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "Organisation" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PurchaseOrder" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "organisationId" TEXT NOT NULL,
    "poNumber" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "deliveryDate" TEXT NOT NULL,
    "supplierName" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "orderedQty" INTEGER NOT NULL,
    "receivedQty" INTEGER NOT NULL,
    "unitRate" REAL NOT NULL,
    "taxAmount" REAL NOT NULL,
    "totalAmount" REAL NOT NULL,
    "status" TEXT NOT NULL,
    "grnNumber" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "PurchaseOrder_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "Organisation" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SupplierInvoice" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "organisationId" TEXT NOT NULL,
    "invoiceNumber" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "dueDate" TEXT NOT NULL,
    "supplierName" TEXT NOT NULL,
    "supplierGstin" TEXT NOT NULL,
    "poId" TEXT,
    "poNumber" TEXT,
    "baseAmount" REAL NOT NULL,
    "gstAmount" REAL NOT NULL,
    "totalAmount" REAL NOT NULL,
    "tdsApplicable" REAL NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL,
    "hsnSac" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "exceptionId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SupplierInvoice_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "Organisation" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SupplierInvoice_poId_fkey" FOREIGN KEY ("poId") REFERENCES "PurchaseOrder" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "SupplierInvoice_exceptionId_fkey" FOREIGN KEY ("exceptionId") REFERENCES "FinancialException" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "BankTransaction" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "organisationId" TEXT NOT NULL,
    "utr" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "valueDate" TEXT NOT NULL,
    "bankAccount" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "supplierName" TEXT NOT NULL,
    "narration" TEXT NOT NULL,
    "amount" REAL NOT NULL,
    "matchedAmount" REAL NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "exceptionId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "BankTransaction_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "Organisation" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "BankTransaction_exceptionId_fkey" FOREIGN KEY ("exceptionId") REFERENCES "FinancialException" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TransactionInvoiceLink" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "bankTransactionId" TEXT NOT NULL,
    "supplierInvoiceId" TEXT NOT NULL,
    "allocatedAmount" REAL NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TransactionInvoiceLink_bankTransactionId_fkey" FOREIGN KEY ("bankTransactionId") REFERENCES "BankTransaction" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "TransactionInvoiceLink_supplierInvoiceId_fkey" FOREIGN KEY ("supplierInvoiceId") REFERENCES "SupplierInvoice" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TransactionPurchaseOrderLink" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "bankTransactionId" TEXT NOT NULL,
    "purchaseOrderId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TransactionPurchaseOrderLink_bankTransactionId_fkey" FOREIGN KEY ("bankTransactionId") REFERENCES "BankTransaction" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "TransactionPurchaseOrderLink_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES "PurchaseOrder" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ReconciliationRun" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "organisationId" TEXT NOT NULL,
    "startedAt" TEXT NOT NULL,
    "completedAt" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "triggeredByUserId" TEXT,
    "triggeredBy" TEXT NOT NULL,
    "recordsProcessed" INTEGER NOT NULL,
    "matchedCount" INTEGER NOT NULL,
    "partialCount" INTEGER NOT NULL,
    "unmatchedCount" INTEGER NOT NULL,
    "duplicateCount" INTEGER NOT NULL,
    "totalVolumeInr" REAL NOT NULL,
    "matchedVolumeInr" REAL NOT NULL,
    "status" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ReconciliationRun_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "Organisation" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ReconciliationRun_triggeredByUserId_fkey" FOREIGN KEY ("triggeredByUserId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "FinancialException" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "organisationId" TEXT NOT NULL,
    "reconciliationRunId" TEXT,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "supplierName" TEXT NOT NULL,
    "invoiceId" TEXT,
    "invoiceNumber" TEXT,
    "poNumber" TEXT,
    "expectedAmount" REAL NOT NULL,
    "actualAmount" REAL NOT NULL,
    "discrepancyAmount" REAL NOT NULL,
    "detectedAt" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "evidenceJson" TEXT NOT NULL,
    "suspectedRootCause" TEXT NOT NULL,
    "agentConfidence" INTEGER NOT NULL,
    "confidenceExplanation" TEXT NOT NULL,
    "proposedResolution" TEXT NOT NULL,
    "proposedActionType" TEXT NOT NULL,
    "timelineJson" TEXT NOT NULL,
    "verificationResult" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "FinancialException_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "Organisation" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "FinancialException_reconciliationRunId_fkey" FOREIGN KEY ("reconciliationRunId") REFERENCES "ReconciliationRun" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ApprovalRequest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "organisationId" TEXT NOT NULL,
    "exceptionId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "pendingAction" TEXT NOT NULL,
    "actionType" TEXT NOT NULL,
    "financialImpact" REAL NOT NULL,
    "impactNote" TEXT NOT NULL,
    "supplierName" TEXT NOT NULL,
    "supportingEvidenceJson" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "requestingAgent" TEXT NOT NULL,
    "requestedByUserId" TEXT,
    "requestedByName" TEXT,
    "requestedAt" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "decidedByUserId" TEXT,
    "decidedByName" TEXT,
    "decidedAt" TEXT,
    "decisionNote" TEXT,
    "rejectionReason" TEXT,
    "executionOutcome" TEXT,
    "verificationStatus" TEXT DEFAULT 'pending',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ApprovalRequest_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "Organisation" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ApprovalRequest_exceptionId_fkey" FOREIGN KEY ("exceptionId") REFERENCES "FinancialException" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ApprovalRequest_requestedByUserId_fkey" FOREIGN KEY ("requestedByUserId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "ApprovalRequest_decidedByUserId_fkey" FOREIGN KEY ("decidedByUserId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ResolutionRecord" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "organisationId" TEXT NOT NULL,
    "approvalRequestId" TEXT NOT NULL,
    "exceptionId" TEXT NOT NULL,
    "actionType" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "executedByUserId" TEXT,
    "executedByAgent" TEXT NOT NULL,
    "ledgerPayloadJson" TEXT NOT NULL,
    "outcomeSummary" TEXT NOT NULL,
    "verificationNotes" TEXT,
    "executedAt" TEXT NOT NULL,
    "verifiedAt" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ResolutionRecord_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "Organisation" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ResolutionRecord_approvalRequestId_fkey" FOREIGN KEY ("approvalRequestId") REFERENCES "ApprovalRequest" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ResolutionRecord_exceptionId_fkey" FOREIGN KEY ("exceptionId") REFERENCES "FinancialException" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ResolutionRecord_executedByUserId_fkey" FOREIGN KEY ("executedByUserId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AgentActivityEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "organisationId" TEXT NOT NULL,
    "runId" TEXT NOT NULL,
    "reconciliationRunId" TEXT,
    "timestamp" TEXT NOT NULL,
    "agent" TEXT NOT NULL,
    "task" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "durationMs" INTEGER NOT NULL,
    "toolCallsJson" TEXT NOT NULL,
    "retries" INTEGER NOT NULL DEFAULT 0,
    "handoffTo" TEXT,
    "errorMessage" TEXT,
    "entityRef" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AgentActivityEvent_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "Organisation" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AgentActivityEvent_reconciliationRunId_fkey" FOREIGN KEY ("reconciliationRunId") REFERENCES "ReconciliationRun" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AuditLogEntry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "organisationId" TEXT NOT NULL,
    "seq" INTEGER NOT NULL,
    "timestamp" TEXT NOT NULL,
    "actorUserId" TEXT,
    "actor" TEXT NOT NULL,
    "actorType" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "beforeState" TEXT,
    "afterState" TEXT,
    "verificationHash" TEXT NOT NULL,
    "previousHash" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AuditLogEntry_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "Organisation" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AuditLogEntry_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Organisation_gstin_key" ON "Organisation"("gstin");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_organisationId_role_idx" ON "User"("organisationId", "role");

-- CreateIndex
CREATE INDEX "PurchaseOrder_organisationId_period_status_idx" ON "PurchaseOrder"("organisationId", "period", "status");

-- CreateIndex
CREATE UNIQUE INDEX "PurchaseOrder_organisationId_poNumber_key" ON "PurchaseOrder"("organisationId", "poNumber");

-- CreateIndex
CREATE INDEX "SupplierInvoice_organisationId_period_status_idx" ON "SupplierInvoice"("organisationId", "period", "status");

-- CreateIndex
CREATE INDEX "SupplierInvoice_supplierGstin_poNumber_totalAmount_idx" ON "SupplierInvoice"("supplierGstin", "poNumber", "totalAmount");

-- CreateIndex
CREATE INDEX "SupplierInvoice_exceptionId_idx" ON "SupplierInvoice"("exceptionId");

-- CreateIndex
CREATE UNIQUE INDEX "SupplierInvoice_organisationId_invoiceNumber_key" ON "SupplierInvoice"("organisationId", "invoiceNumber");

-- CreateIndex
CREATE INDEX "BankTransaction_organisationId_period_status_idx" ON "BankTransaction"("organisationId", "period", "status");

-- CreateIndex
CREATE INDEX "BankTransaction_exceptionId_idx" ON "BankTransaction"("exceptionId");

-- CreateIndex
CREATE UNIQUE INDEX "BankTransaction_organisationId_utr_key" ON "BankTransaction"("organisationId", "utr");

-- CreateIndex
CREATE INDEX "TransactionInvoiceLink_supplierInvoiceId_idx" ON "TransactionInvoiceLink"("supplierInvoiceId");

-- CreateIndex
CREATE UNIQUE INDEX "TransactionInvoiceLink_bankTransactionId_supplierInvoiceId_key" ON "TransactionInvoiceLink"("bankTransactionId", "supplierInvoiceId");

-- CreateIndex
CREATE INDEX "TransactionPurchaseOrderLink_purchaseOrderId_idx" ON "TransactionPurchaseOrderLink"("purchaseOrderId");

-- CreateIndex
CREATE UNIQUE INDEX "TransactionPurchaseOrderLink_bankTransactionId_purchaseOrderId_key" ON "TransactionPurchaseOrderLink"("bankTransactionId", "purchaseOrderId");

-- CreateIndex
CREATE INDEX "ReconciliationRun_organisationId_startedAt_idx" ON "ReconciliationRun"("organisationId", "startedAt");

-- CreateIndex
CREATE INDEX "FinancialException_organisationId_period_status_idx" ON "FinancialException"("organisationId", "period", "status");

-- CreateIndex
CREATE INDEX "FinancialException_severity_idx" ON "FinancialException"("severity");

-- CreateIndex
CREATE INDEX "ApprovalRequest_organisationId_status_period_idx" ON "ApprovalRequest"("organisationId", "status", "period");

-- CreateIndex
CREATE INDEX "ApprovalRequest_exceptionId_idx" ON "ApprovalRequest"("exceptionId");

-- CreateIndex
CREATE INDEX "ApprovalRequest_requestedByUserId_idx" ON "ApprovalRequest"("requestedByUserId");

-- CreateIndex
CREATE UNIQUE INDEX "ResolutionRecord_approvalRequestId_key" ON "ResolutionRecord"("approvalRequestId");

-- CreateIndex
CREATE INDEX "ResolutionRecord_organisationId_exceptionId_idx" ON "ResolutionRecord"("organisationId", "exceptionId");

-- CreateIndex
CREATE INDEX "AgentActivityEvent_organisationId_timestamp_idx" ON "AgentActivityEvent"("organisationId", "timestamp");

-- CreateIndex
CREATE INDEX "AgentActivityEvent_agent_idx" ON "AgentActivityEvent"("agent");

-- CreateIndex
CREATE INDEX "AgentActivityEvent_runId_idx" ON "AgentActivityEvent"("runId");

-- CreateIndex
CREATE INDEX "AuditLogEntry_organisationId_timestamp_idx" ON "AuditLogEntry"("organisationId", "timestamp");

-- CreateIndex
CREATE INDEX "AuditLogEntry_entityType_entityId_idx" ON "AuditLogEntry"("entityType", "entityId");

-- CreateIndex
CREATE UNIQUE INDEX "AuditLogEntry_organisationId_seq_key" ON "AuditLogEntry"("organisationId", "seq");
