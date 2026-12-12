# FinOps AI — Backend & Database Architecture

**Stack:** Node.js · Express · TypeScript · Prisma ORM · SQLite (development) / PostgreSQL-ready  
**Backend Root:** `backend/`  
**Frontend Root:** `./` (Vite + React + TypeScript, proxying `/api/*` → `http://127.0.0.1:4000`)

---

## 1. Architecture Overview

The FinOps AI backend separates HTTP transport, Zod request validation, domain state machines, authoritative deterministic financial matching, and Prisma persistence into modular layers so SQLite can be swapped for PostgreSQL with minimal schema configuration changes:

```text
React Frontend (src/api/finopsClient.ts + src/store/finopsStore.tsx)
        │  HTTP JSON (/api/*)
        ▼
Express App & Validation (backend/src/app.ts, backend/src/routes/api.ts)
        │
        ├──▶ Analytics Services (backend/src/services/analyticsService.ts)
        ├──▶ Reconciliation Service (backend/src/services/reconciliationService.ts)
        │         └──▶ Deterministic Engine (backend/src/engine/reconciliationEngine.ts)
        ├──▶ Approval State Machine (backend/src/services/approvalStateMachine.ts)
        └──▶ Chained Audit Service (backend/src/services/auditService.ts)
                  │
                  ▼
        Prisma ORM (backend/src/prisma/client.ts, backend/prisma/schema.prisma)
                  │
                  ▼
        SQLite Database (backend/prisma/dev.db)
```

### PostgreSQL Migration Readiness
- All schema columns use portable Prisma primitives (`String`, `Int`, `Float`, `Boolean`, `DateTime`) rather than SQLite-specific extensions.
- Moving to PostgreSQL requires updating `datasource db { provider = "postgresql" url = env("DATABASE_URL") }` in `backend/prisma/schema.prisma` and generating a PostgreSQL migration.

---

## 2. Database Schema (`backend/prisma/schema.prisma`)

### Core Entities & Relationships
- **`Organisation`**: Company profile (`Aarav Industrial Supplies Pvt. Ltd.`, unique `gstin`, `pan`, `fyLabel`) and reconciliation policy guardrails (`autoMatchToleranceInr`, `tdsAutoReconcileEnabled`, `approvalThresholdInr`, `duplicateDetectionWindowDays`, `trueForgePipelineEndpoint`, `erpConnector`).
- **`User`**: Seeded operators and automated system roles (`FINANCE_MANAGER`, `FINOPS_ANALYST`, `CONTROLLER`, `SYSTEM_AGENT`) with `canApprove` authorization flags and unique `email`.
- **`PurchaseOrder`**: Contracted PO headers, ordered vs GRN-received quantities, unit rates, tax, and status. Unique `(organisationId, poNumber)`; indexed on `(organisationId, period, status)`.
- **`SupplierInvoice`**: Tax invoices with `supplierGstin`, taxable base, GST, TDS, HSN/SAC, optional FK `poId → PurchaseOrder`, and optional FK `exceptionId → FinancialException`. Unique `(organisationId, invoiceNumber)`; indexed on `(supplierGstin, poNumber, totalAmount)` for duplicate detection.
- **`BankTransaction`**: Bank UTR settlements, channel, narration, `amount`, `matchedAmount`, and optional FK `exceptionId → FinancialException`. Unique `(organisationId, utr)`; indexed on `(organisationId, period, status)`.
- **`TransactionInvoiceLink` & `TransactionPurchaseOrderLink`**: Relational join tables linking bank settlements to one or more invoices (supporting batch split UTRs) and purchase orders with uniqueness constraints.
- **`ReconciliationRun`**: Immutable execution snapshot (`recordsProcessed`, `matchedCount`, `partialCount`, `unmatchedCount`, `duplicateCount`, `totalVolumeInr`, `matchedVolumeInr`, `status`) linked to triggering `User`.
- **`FinancialException`**: Exception dossiers with evidence JSON, suspected root cause, confidence score/explanation, proposed resolution, chronological agent timeline JSON, and verification outcome.
- **`ApprovalRequest`**: Server-enforced approval workflow records linked to `FinancialException`, `requestedByUser` (for maker-checker enforcement), and `decidedByUser`.
- **`ResolutionRecord`**: 1:1 execution ledger linked to `ApprovalRequest` (`approvalRequestId` unique FK) and `FinancialException`, storing execution payload, `outcomeSummary`, and `verificationNotes`.
- **`AgentActivityEvent`**: Telemetry log across all 6 FinOps agents (`Orchestrator`, `Data Ingestion`, `Reconciliation`, `Investigation`, `Resolution`, `Reporting`) with tool call traces, retries, handoffs, and errors.
- **`AuditLogEntry`**: Monotonic `seq`-ordered audit trail (`@@unique([organisationId, seq])`) with SHA-256 hash chaining (`verificationHash` derived from `previousHash + payload`).

---

## 3. Approval Security & State Machine

Enforced server-side in `backend/src/services/approvalStateMachine.ts`:

### Supported States & Allowed Transitions
- `PENDING` → `APPROVED` | `REJECTED` | `CANCELLED`
- `APPROVED` → `EXECUTING` | `CANCELLED`
- `EXECUTING` → `EXECUTED` | `EXECUTION_FAILED`
- `EXECUTED` → `VERIFIED` | `VERIFICATION_FAILED`
- Terminal states: `REJECTED`, `VERIFIED`, `EXECUTION_FAILED`, `VERIFICATION_FAILED`, `CANCELLED`

### Controls
1. **Execution Guard:** Execution only runs inside `approveAndExecuteRequest` after validating `PENDING → APPROVED → EXECUTING`. Invalid transitions return `409 Conflict` (`INVALID_STATE_TRANSITION`).
2. **RBAC Check:** Only users with `canApprove = true` (`Finance Manager`, `Financial Controller`) can approve or reject. Unauthorized attempts are blocked with `403 Forbidden` and audited (`APPROVAL_UNAUTHORIZED_ATTEMPT`).
3. **Maker-Checker Segregation of Duties:** A requester (`requestedByUserId` / `requestedByName`) cannot approve their own escalated action. Self-approval attempts are blocked with `403 Forbidden` (`SELF_APPROVAL_PROHIBITED`) and audited (`APPROVAL_SELF_APPROVAL_BLOCKED`).
4. **Mandatory Rejection Reason:** `POST /api/approvals/:id/reject` validates a non-empty `reason` (minimum 3 characters, returning `400 Bad Request` otherwise). Rejections block execution (`ResolutionRecord` is not created and ledger records remain untouched).
5. **Audit Coverage:** Every decision, self-approval block, execution start/outcome, verification pass/fail, and cancellation writes a chained SHA-256 `AuditLogEntry`.

---

## 4. REST API Endpoints (`/api`)

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Backend + SQLite connectivity check |
| `GET` | `/api/users` | List seeded demo users & roles |
| `GET` | `/api/dashboard?period=...` | Authoritative KPIs, recent runs, recent agent activity |
| `GET` | `/api/transactions?period=...&status=...&search=...` | Bank transactions with linked invoice & PO IDs |
| `GET` | `/api/invoices?period=...&status=...&search=...` | Supplier tax invoices with linked bank txn IDs |
| `GET` | `/api/purchase-orders?period=...&status=...&search=...` | Purchase orders with GRN & linked invoice IDs |
| `GET` | `/api/reconciliation/runs` | Historical reconciliation runs |
| `POST` | `/api/reconciliation/start` | Executes deterministic 3-way engine & persists DB state |
| `GET` | `/api/exceptions?period=...&status=...&severity=...` | Filterable exceptions list |
| `GET` | `/api/investigations/:id` | Single exception investigation dossier |
| `POST` | `/api/investigations/:id/reverify` | Re-verifies evidence & logs audit + agent activity |
| `POST` | `/api/investigations/:id/submit-approval` | Creates `PENDING` `ApprovalRequest` linked to requester |
| `GET` | `/api/approvals?period=...&status=...` | Approval requests queue & decided history |
| `POST` | `/api/approvals/:id/approve` | Runs state machine (`APPROVED → EXECUTING → EXECUTED → VERIFIED`) |
| `POST` | `/api/approvals/:id/reject` | Validates rejection reason & transitions to `REJECTED` |
| `POST` | `/api/approvals/:id/cancel` | Transitions `PENDING`/`APPROVED` request to `CANCELLED` |
| `GET` | `/api/agent-activity?agent=...&status=...` | Multi-agent telemetry & tool call logs |
| `GET` | `/api/reports?period=...` | Period close metrics, approvals, resolutions & exceptions |
| `GET` | `/api/audit-logs?actorType=...&entityType=...&search=...` | Chained audit trail |
| `GET` | `/api/settings` | Read organisation tolerances & connector settings |
| `PATCH` | `/api/settings` | Validate, persist & audit policy changes |

---

## 5. Setup & Run Commands

### Start the Backend
```powershell
cd backend
npm.cmd install
npx.cmd prisma generate
npx.cmd prisma migrate deploy
npm.cmd run prisma:seed
npm.cmd run dev
```
The API server starts on `http://127.0.0.1:4000`.

### Seed Synthetic Data (Idempotent)
```powershell
cd backend
npm.cmd run prisma:seed
```
Safe to run repeatedly; uses `upsert` on deterministic IDs for **Aarav Industrial Supplies Pvt. Ltd.**

### Start the Frontend
From the repository root (`c:\Users\sambi\Downloads\FinSaathi`):
```powershell
npm.cmd install
npm.cmd run dev
```
The React app starts on `http://127.0.0.1:5173` and proxies `/api/*` requests to `http://127.0.0.1:4000`.

### Run Tests & Validation
```powershell
# Backend integration tests, typecheck, and build
cd backend
npm.cmd test
npm.cmd run typecheck
npm.cmd run build

# Frontend typecheck and production build
cd ..
npm.cmd run typecheck
npm.cmd run build
```
