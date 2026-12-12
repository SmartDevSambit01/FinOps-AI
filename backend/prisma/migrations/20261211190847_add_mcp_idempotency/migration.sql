-- CreateTable
CREATE TABLE "McpIdempotencyRecord" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "organisationId" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "toolName" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "responseJson" TEXT,
    "errorMessage" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "McpIdempotencyRecord_idempotencyKey_key" ON "McpIdempotencyRecord"("idempotencyKey");

-- CreateIndex
CREATE INDEX "McpIdempotencyRecord_organisationId_toolName_entityId_idx" ON "McpIdempotencyRecord"("organisationId", "toolName", "entityId");
