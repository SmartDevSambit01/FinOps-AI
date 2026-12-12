# FinOps AI — Phase 3A: TrueForge Agent Harness Integration Plan

**Target Repository:** `c:\Users\sambi\Downloads\FinSaathi`  
**Official TrueForge Documentation & Source:** `https://github.com/truefoundry/trueforge` · `https://trueforge.dev`  
**Status:** Design & Setup Specification (Implementation deferred to Phase 3B)

---

## 1. Verified TrueForge Environment & Installation (Windows)

All package versions, CLI flags, runtime defaults, and SDK methods below were verified directly against `@truefoundry/trueforge@0.189.0`, `@truefoundry/trueforge-sdk@0.189.0`, and `truefoundry/trueforge` (`main` branch).

### 1.1 System Requirements & Packages
| Component | Verified Requirement / Version | Purpose |
| --- | --- | --- |
| **Node.js** | `>= 22.14.0` (`engines.node` on `@truefoundry/trueforge`; host runs `v24.19.0`) | Runs TrueForge harness, MCP server, and FinOps backend |
| **`@truefoundry/trueforge`** | `0.189.0` (`bin.trueforge = ./dist/cli.js`) | Self-hosted TrueForge agent harness server & bundled UI |
| **`@truefoundry/trueforge-sdk`** | `0.189.0` (0 external runtime deps) | Official TypeScript HTTP/SSE SDK for `backend/` |
| **`@truefoundry/trueforge-core`** | `0.189.0` | Core runtime abstractions (bundled internally by server) |
| **`@modelcontextprotocol/sdk`** | Standard MCP TypeScript SDK (installed in `backend/` in Phase 3B) | Exposes FinOps Express/Prisma tools as a scoped Remote MCP server |

*(Note: `@truefoundry/trueforge-ui` is available if embedding TrueForge chat components, but per Phase 2 constraints we preserve the existing FinOps AI React enterprise UI and integrate via our Express backend.)*

### 1.2 Local Standalone Startup on Windows (Localhost Only)
TrueForge supports a single-process standalone mode (`STANDALONE=true`, default when launched via CLI) backed by SQLite, binding `localhost` (`127.0.0.1`) on port `8790`:

```powershell
# Run TrueForge locally on Windows (default port 8790, standalone SQLite mode)
npx.cmd @truefoundry/trueforge@0.189.0 --port 8790
```

- **Default Port:** `8790` (`http://127.0.0.1:8790`) — **never** set `HOST=0.0.0.0` during development so TrueForge is never exposed beyond `localhost`.
- **SQLite Persistence (Windows):** Defaults to `%LOCALAPPDATA%\trueforge\Data\db\db.sqlite` (overridable via `SQLITE_PATH`).
- **Swagger / OpenAPI Docs:** Available locally at `http://127.0.0.1:8790/api/v1/docs` (`SWAGGER_ENABLED=true` by default).

### 1.3 LLM Provider Configuration
In TrueForge, LLM provider keys are **not** hardcoded in source code or required as separate top-level `.env` keys per vendor; they are registered via TrueForge's Settings API (`PUT /api/v1/settings/model-providers/:name` or `client.settings.modelProviders`) or the local Settings UI at `http://127.0.0.1:8790`:
- Supported catalog provider types (`CatalogWellKnownModelProviderType`): `"openai"`, `"anthropic"`, `"google-gemini"`, `"fireworks"`, `"together"`, `"moonshot"`, `"alibaba"`, `"zai"`, plus custom OpenAI-compatible endpoints (`CatalogCustomModelProvider`).
- Example for **Google Gemini** (`GoogleGeminiModelProvider`) or **OpenAI / Anthropic**: configure the provider once in TrueForge Settings with your API key held inside TrueForge's encrypted/server-side store, then reference it in agent definitions as:
  ```ts
  model: {
    type: "fixed",
    name: "google-gemini/gemini-2.5-pro" // or "openai/gpt-4.1", "anthropic/claude-sonnet-4"
  }
  ```

### 1.4 TypeScript SDK Communication & Streaming
In `backend/`, `@truefoundry/trueforge-sdk` communicates with the TrueForge server over HTTP JSON + Server-Sent Events (SSE):

1. **Client Initialization:**
   ```ts
   import { TrueForge, TrueForgeError } from "@truefoundry/trueforge-sdk";

   const tf = new TrueForge({
     baseUrl: process.env.TRUEFORGE_BASE_URL ?? "http://127.0.0.1:8790",
     token: process.env.TRUEFORGE_TOKEN, // Optional in standalone mode; Bearer token when auth enabled
   });
   ```
2. **Agent Registration & Session Creation:**
   - `tf.agents.create({ name, description, manifest })` creates/registers an `AgentSpec` with `instructions`, `model`, `mcpServers`, `skills`, and `config` (`RuntimeConfig`).
   - `tf.sessions.create({ agent: { name: "finops-orchestrator" }, metadata })` creates a durable session (`Session`).
3. **Turn Execution & Real-Time Streaming (`POST /api/v1/sessions/:session_id/turns`):**
   - `const stream = await tf.sessions.createTurnStream(sessionId, { input: [{ type: "user.message", content }] });`
   - Iterating `for await (const event of stream)` yields typed `TurnStreamingEvent` items:
     - `turn.created` / `thread.created` / `turn.update` / `turn.done`
     - `model.message.delta` / `model.message`
     - `tool.approval_required` (`ToolApprovalRequiredEvent`: `id`, `threadId`, `toolCalls: PendingApprovalToolCall[]`)
     - `tool.response` (`ToolResponseEvent`)
     - `sandbox.created` (`SandboxCreatedEvent`)
     - `thread.context_compaction.started` / `thread.context_compaction.finished`
4. **Resuming Paused Tool Approvals:**
   - When `tool.approval_required` is emitted, execution pauses. The Express backend relays the checkpoint to the UI / approval flow and resumes the session turn by passing a `UserToolApprovalInputEvent`:
     ```ts
     {
       type: "user.tool_approval",
       threadId: event.threadId,
       toolCallId: pendingCall.id,
       approval: { status: "allow" } // or { status: "deny", reason: "..." }
     }
     ```
5. **Subagent Execution:**
   - TrueForge supports dynamic subagent spawning (`RuntimeConfig.dynamicSubAgents: { enabled: true }`, bounded server-side by `MAX_PARALLEL_SUB_AGENTS=10`) which launches isolated child threads (`AgentParent` with `threadId` + `toolCallId`, `AgentInfo` with `type: "dynamic"`) so child context windows stay lean and independent from the parent orchestrator transcript.

---

## 2. Target Integration Architecture

```text
┌────────────────────────────────────────────────────────────────────────────┐
│ React + TypeScript Frontend (http://127.0.0.1:5173)                        │
│  - Existing 10 FinOps UI screens preserved                                 │
│  - Consumes Express REST + SSE (/api/agent-runs/:id/stream)                │
└────────────────────────────────────┬───────────────────────────────────────┘
                                     │ HTTP / SSE (Vite proxy /api -> :4000)
                                     ▼
┌────────────────────────────────────────────────────────────────────────────┐
│ Existing Express + TypeScript Backend (http://127.0.0.1:4000)             │
│  ├── REST API & Auth / Maker-Checker RBAC (src/routes/api.ts)              │
│  ├── TrueForge Orchestration Adapter (NEW: src/services/trueforgeService)  │
│  │     └─ @truefoundry/trueforge-sdk -> HTTP/SSE to 127.0.0.1:8790         │
│  ├── Scoped FinOps MCP Server (NEW: /mcp with Bearer token auth)           │
│  │     ├─ Read-Only Tools (@read-only)                                     │
│  │     └─ Gated Write Tools (@write -> requireApprovalForTools)            │
│  ├── Deterministic Reconciliation Engine (backend/src/engine/)             │
│  ├── Approval State Machine (backend/src/services/approvalStateMachine.ts) │
│  └── SHA-256 Chained Audit Logger (backend/src/services/auditService.ts)   │
└──────────────┬─────────────────────────────────────────┬───────────────────┘
               │ TrueForge SDK (HTTP/SSE)                │ Prisma ORM
               ▼                                         ▼
┌──────────────────────────────────────────┐   ┌─────────────────────────────┐
│ TrueForge Server (http://127.0.0.1:8790) │   │ SQLite DB (prisma/dev.db)   │
│  - Standalone SQLite session store       │   │  - Organisation, Users        │
│  - LLM Provider (Gemini / OpenAI / etc.) │   │  - BankTxns, Invoices, POs  │
│  - Orchestrator + 5 Specialist Subagents │   │  - Exceptions, Approvals    │
│  - Context Compaction + Memory + Skills  │   │  - ResolutionRecord, Audit  │
│  - Sandboxed Code Mode                   │   └─────────────────────────────┘
│  - Tool Approval Checkpoints             │
│  ──▶ Calls ONLY FinOps MCP /mcp ─────────┘ (NO direct SQLite file/DB access)
└──────────────────────────────────────────┘
```

### Architectural Invariants
1. **Strict DB Isolation:** TrueForge has **zero** filesystem or Prisma access to `backend/prisma/dev.db`. Its standalone SQLite database stores only TrueForge agent sessions, turn transcripts, and harness state.
2. **Authoritative Financial Logic Stays Deterministic:** All matching math, tolerance comparisons, duplicate detection, and state transitions run inside Express (`reconciliationEngine.ts` + `approvalStateMachine.ts`), exposed to TrueForge solely via typed MCP tools.
3. **Authenticated Local MCP Bridge:** Express mounts a Remote MCP endpoint (`http://127.0.0.1:4000/mcp`) protected by `McpServerHeaderAuth` (`Authorization: Bearer <FINOPS_MCP_INTERNAL_TOKEN>`), registered in TrueForge via `RemoteMcpServerManifest` (`type: "remote"`).

---

## 3. Six Specialist Agent Specifications

The **Orchestrator Agent** runs as the primary registered TrueForge agent (`name: "finops-orchestrator"`), configured with `dynamicSubAgents: { enabled: true }` and specialist subagent instruction packs (`SKILL.md` / role prompts) for the five specialist stages.

### 3.1 Orchestrator Agent
- **System Instructions:** Coordinate the end-to-end FinOps reconciliation pipeline for Aarav Industrial Supplies Pvt. Ltd. Delegate ingestion, matching, investigation, resolution staging, and reporting to specialist subagents in sequence. Never compute ledger totals manually or skip human approval gates.
- **Responsibilities:** Acquire run context, sequence specialist subagents, handle retries/fallbacks, aggregate structured JSON outcomes, and stream progress to Express.
- **Permitted Tools:** Subagent delegation (`dynamicSubAgents`), `finops_get_settings` (`@read-only`).
- **Inputs / Outputs:**
  - Input: `{ period: "2026-12" | "2026-11" | "Q3-FY27" | "all", triggeredByUserId: string }`
  - Output (JSON): `{ runId, period, stagesCompleted[], exceptionIds[], pendingApprovalIds[], status }`
- **Handoff Format:** `{ targetAgent, correlationRunId, period, payloadSummary, constraints }`
- **Failure Handling:** Retry transient subagent/tool failures once; if unrecoverable, emit structured `error` status and record fallback telemetry without mutating ledger state.
- **Approval Requirements:** None (delegation only; no write tools).

### 3.2 Data Ingestion Agent
- **System Instructions:** Retrieve and validate bank transactions, supplier invoices, and purchase orders for the requested period. Flag missing references, malformed GSTINs, or empty datasets before matching begins.
- **Responsibilities:** Fetch normalized ledger slices via read-only MCP tools and summarize record completeness and gross INR volume.
- **Permitted Tools:** `finops_list_transactions`, `finops_list_invoices`, `finops_list_purchase_orders` (`@read-only` only).
- **Inputs / Outputs:**
  - Input: `{ period, runId }`
  - Output (JSON): `{ bankTxnCount, invoiceCount, poCount, totalBankVolumeInr, integrityWarnings[] }`
- **Handoff Format:** Passes `{ runId, period, recordCounts, integrityWarnings }` to **Reconciliation Agent**.
- **Failure Handling:** If an MCP read fails, retry once; if still failing, abort pipeline cleanly with `INGESTION_FAILED` before any writes occur.
- **Approval Requirements:** None (strictly `@read-only`).

### 3.3 Reconciliation Agent
- **System Instructions:** Execute the backend's authoritative deterministic 3-way matching engine for the target period. Never override or invent match statuses outside the deterministic engine output.
- **Responsibilities:** Trigger `finops_run_reconciliation`, summarize newly matched records, duplicate collisions, partial/TDS mismatches, and hand off open exceptions.
- **Permitted Tools:** `finops_run_reconciliation` (`@write`, non-destructive run creation), `finops_list_exceptions` (`@read-only`).
- **Inputs / Outputs:**
  - Input: `{ period, triggeredByUserId }`
  - Output (JSON): `{ runId, recordsProcessed, matchedCount, partialCount, unmatchedCount, duplicateCount, openExceptionIds[] }`
- **Handoff Format:** Passes `{ runId, openExceptionIds[] }` to **Investigation Agent**.
- **Failure Handling:** On engine error, return structured error code to Orchestrator; Prisma transaction guarantees zero partial DB writes.
- **Approval Requirements:** Automated execution allowed for deterministic matching run (`requireApprovalForTools` does not block `finops_run_reconciliation`, or can be policy-gated if manual-only).

### 3.4 Investigation Agent
- **System Instructions:** For each open exception, gather 3-way evidence (bank UTR, supplier invoice, PO/GRN), check duplicate payment collisions, and optionally use Sandboxed Code Mode for GST/TDS 194C/194J arithmetic verification. Produce a transparent confidence score (0–100) and root-cause explanation.
- **Responsibilities:** Analyze discrepancies, verify duplicate risks, compute statutory tax/quantity deltas in sandbox, and produce evidence-backed root-cause dossiers.
- **Permitted Tools:** `finops_get_exception_evidence`, `finops_investigate_duplicates`, `finops_reverify_investigation` (`@read-only` + audit annotation), plus **Sandbox Code Mode** (Python arithmetic verification only, zero network).
- **Inputs / Outputs:**
  - Input: `{ exceptionId }`
  - Output (JSON): `{ exceptionId, category, suspectedRootCause, evidence[], agentConfidence, confidenceExplanation, recommendedActionType, discrepancyInr }`
- **Handoff Format:** Passes investigation JSON dossier to **Resolution Agent**.
- **Failure Handling:** If external/sandbox verification fails, downgrade `agentConfidence` and mark `investigation_incomplete` rather than fabricating evidence.
- **Approval Requirements:** None for read-only analysis; cannot mutate financial statuses or approve resolutions.

### 3.5 Resolution Agent
- **System Instructions:** Draft resolution proposals (TDS journal voucher, duplicate payment block, short-supply debit note, multi-invoice split, bank fee booking, or vendor rate hold) and submit an approval request for human Finance Manager/Controller review. You are strictly prohibited from approving or self-executing any proposal.
- **Responsibilities:** Prepare structured resolution payloads and invoke `finops_request_approval`. Execute `finops_execute_approved_action` **only** after both TrueForge tool approval (`allow`) AND backend `ApprovalRequest.status === "APPROVED"` are satisfied.
- **Permitted Tools:** `finops_prepare_resolution_proposal` (`@read-only`), `finops_request_approval` (`@write`), `finops_execute_approved_action` (`@write` — gated by `requireApprovalForTools`).
- **Inputs / Outputs:**
  - Input: `{ exceptionId, investigationDossier }`
  - Output (JSON): `{ approvalId, exceptionId, actionType, financialImpactInr, state: "PENDING" | "VERIFIED" | "EXECUTION_FAILED" }`
- **Handoff Format:** Passes `{ approvalId, exceptionId, resolutionOutcome }` to **Reporting Agent**.
- **Failure Handling:** If approval is denied (`ApprovalDeny`) or maker-checker returns `403`, halt execution cleanly, record denial in timeline, and notify Orchestrator.
- **Approval Requirements:** **Mandatory dual approval:**
  1. TrueForge `requireApprovalForTools` pauses on `finops_execute_approved_action` (`tool.approval_required`).
  2. FinOps backend `approvalStateMachine.ts` enforces `PENDING → APPROVED → EXECUTING → EXECUTED → VERIFIED` and rejects self-approval (`403 SELF_APPROVAL_PROHIBITED`).

### 3.6 Reporting Agent
- **System Instructions:** Verify completed resolutions for zero residual discrepancy, compile period close reconciliation reports, and publish human-readable audit summaries.
- **Responsibilities:** Run independent verification checks on executed resolutions and generate reconciliation close summaries.
- **Permitted Tools:** `finops_verify_resolution`, `finops_generate_report`, `finops_list_audit_logs` (`@read-only` + verification checkpoint).
- **Inputs / Outputs:**
  - Input: `{ period, runId?, resolutionId? }`
  - Output (JSON): `{ period, reconciledAmountInr, unmatchedExposureInr, resolvedCount, unresolvedCount, verificationPassRatePct }`
- **Handoff Format:** Terminal summary returned to **Orchestrator Agent**.
- **Failure Handling:** If post-execution verification detects residual variance, report `VERIFICATION_FAILED` immediately for Finance Manager review.
- **Approval Requirements:** None (verification and reporting only).

---

## 4. Financial MCP Tool Contracts (`http://127.0.0.1:4000/mcp`)

All MCP tools execute inside the Express backend against Prisma/SQLite and carry MCP `annotations.readOnlyHint` / `destructiveHint` so TrueForge selectors (`@read-only`, `@write`, `@destructive`) classify them accurately.

### 4.1 Read-Only Tools (`enableTools: ["@read-only"]` or explicit names; no approval pause)

| Tool Name | Input Schema (Zod) | Output Summary | Backend Service Called |
| --- | --- | --- | --- |
| `finops_list_transactions` | `{ period, status?, search? }` | `{ transactions: BankTransactionDTO[] }` | `prisma.bankTransaction` |
| `finops_list_invoices` | `{ period, status?, search? }` | `{ invoices: SupplierInvoiceDTO[] }` | `prisma.supplierInvoice` |
| `finops_list_purchase_orders` | `{ period, status?, search? }` | `{ purchaseOrders: PurchaseOrderDTO[] }` | `prisma.purchaseOrder` |
| `finops_get_exception_evidence` | `{ exceptionId }` | Full `FinancialExceptionDTO` + linked UTR/Invoice/PO | `prisma.financialException` |
| `finops_investigate_duplicates` | `{ period, windowDays? }` | Candidate duplicate clusters by `(supplierGstin, poNumber, totalAmount)` | `reconciliationEngine` duplicate check |
| `finops_prepare_resolution_proposal` | `{ exceptionId }` | Dry-run journal/debit-note/block payload without DB mutation | Read-only proposal builder |
| `finops_verify_resolution` | `{ approvalId }` | Verifies `ResolutionRecord`, zero residual, and linked statuses | `prisma.resolutionRecord` |
| `finops_generate_report` | `{ period }` | Authoritative close metrics, approvals, and exceptions summary | `getReportsData()` |

### 4.2 State-Changing / Write Tools (Scoped & Gated)

| Tool Name | Classification | TrueForge Approval Gate | Backend Enforcement |
| --- | --- | --- | --- |
| `finops_run_reconciliation` | `@write` | Allowed per policy (creates `ReconciliationRun`) | `executePersistentReconciliation()` |
| `finops_request_approval` | `@write` | Allowed (creates `PENDING` `ApprovalRequest` only; moves no money) | Inserts `PENDING` row + `ESCALATED_TO_APPROVAL` audit |
| `finops_execute_approved_action` | `@write`, `@destructive` | **Mandatory `requireApprovalForTools`** (`tool.approval_required`) | Calls `approveAndExecuteRequest()` — checks `canApprove`, `requestedByUserId !== approverUserId`, and `PENDING → APPROVED → EXECUTING → EXECUTED → VERIFIED` |

---

## 5. Safety & Dual-Checkpoint Architecture

1. **No Direct Database Access:** TrueForge runs in a separate process (`:8790`) and never receives `DATABASE_URL` to `backend/prisma/dev.db`.
2. **Two-Layer Approval Gate (TrueForge + Express):**
   - **Layer 1 (TrueForge Harness):** `McpServer.requireApprovalForTools: ["@write", "@destructive"]` (or `["finops_execute_approved_action"]`) intercepts sensitive MCP tool calls before execution, emitting `tool.approval_required` and suspending the turn until `user.tool_approval` (`allow` / `deny`) arrives.
   - **Layer 2 (Express State Machine):** Even if an MCP tool were invoked out-of-band, `approvalStateMachine.ts` blocks execution unless `ApprovalRequest.status === 'PENDING'`, `approver.canApprove === true`, and `approver.id !== requestedByUserId` (`403 SELF_APPROVAL_PROHIBITED`), and requires a non-empty rejection reason on denials.
3. **Resolution Agent Cannot Self-Approve:** `USR-AGENT-RES` has `canApprove: false` in SQLite (`User` table), and `requestedByUserId` tracks the initiating user/agent so neither the Resolution Agent nor the escalating analyst can approve their own proposal.
4. **Simulated Operations Only:** All actions operate strictly on synthetic seeded records for **Aarav Industrial Supplies Pvt. Ltd.** — no real banking APIs, payment rails, or GSTN write credentials exist.

---

## 6. TrueForge Capability Mapping for Hackathon Demo

| TrueForge Capability | Official SDK / Config Mechanism | Hackathon Demonstration in FinOps AI |
| --- | --- | --- |
| **Tool Approval** | `McpServer.requireApprovalForTools`, `ToolApprovalRequiredEvent` (`tool.approval_required`), `UserToolApprovalInputEvent` (`user.tool_approval`) | Resolution Agent attempts `finops_execute_approved_action` on `EXC-2026-0418`; TrueForge pauses turn, FinOps Approval Centre presents the request to `Ananya Deshmukh` (while blocking `Vikram Mehta` / self-approval), and resuming sends `allow`/`deny` back to TrueForge. |
| **Sub-Agents** | `RuntimeConfig.dynamicSubAgents: { enabled: true }` | Orchestrator spawns isolated child agent runs (`Data Ingestion`, `Reconciliation`, `Investigation`, `Resolution`, `Reporting`) visible in `Agent Activity`, keeping each agent's prompt context focused. |
| **Memory** | `RuntimeConfig.memory: { enabled: true }` (+ optional `MemoryProviderManifest` `type: "zep"`) paired with Prisma history | Retains recurring supplier patterns (e.g., HDFC ₹1,180 monthly bank charge pattern and Bharat Precision 2% TDS u/s 194C pattern) across reconciliation sessions. |
| **Context Engineering** | `RuntimeConfig.contextManagement` (`compaction: { enabled: true }`, `largeToolResponse: { enabled: true }`) + `McpServer.preload: false` (deferred tool loading) | Deferred MCP tool loading keeps token overhead low; large transaction lists offload cleanly to sandbox files without overflowing prompt limits. |
| **MCP Tools & Skills** | `RemoteMcpServerManifest` (`PUT /api/v1/settings/mcp-servers`) + `AgentSpec.skills` (`SKILL.md` packs) | Domain-specific `finops-indian-gst-tds` `SKILL.md` (Section 194C/194J, GSTR-2B, GRN 3-way rules) loaded on demand alongside controlled FinOps MCP tools. |
| **Sandboxed Code Execution** | `RuntimeConfig.sandbox: { enabled: true }` + TrueForge Code Mode (`CatalogSandboxProvider`) | Investigation Agent runs deterministic Python verification scripts inside the isolated sandbox to double-check GST (18%), TDS (2% of base), and pro-rata GRN unit math without touching host filesystem or DB. |

---

## 7. Environment Variables (No Secrets in Source Code)

### TrueForge Server (`http://127.0.0.1:8790`)
```env
PORT=8790
STANDALONE=true
APP_DATA_DIR_SUFFIX=finops-dev
SWAGGER_ENABLED=true
MAX_PARALLEL_SUB_AGENTS=10
# Optional custom path on Windows (defaults to %LOCALAPPDATA%\trueforge\Data\db\db.sqlite)
# SQLITE_PATH=
```
*(LLM API key is entered via TrueForge's local UI or Settings API `PUT /api/v1/settings/model-providers/:name` — never committed to Git.)*

### Express Backend (`backend/.env`)
```env
DATABASE_URL="file:./dev.db"
PORT=4000
CORS_ORIGIN="http://127.0.0.1:5173,http://localhost:5173"
TRUEFORGE_BASE_URL="http://127.0.0.1:8790"
# Required only if auth is enabled on TrueForge
# TRUEFORGE_TOKEN=""
# Shared bearer secret protecting /mcp between TrueForge -> Express
FINOPS_MCP_INTERNAL_TOKEN="<generate-local-random-secret>"
```

---

## 8. Phased Implementation Sequence (Phase 3B)

1. **Install SDK & MCP Server Packages in `backend/`:**
   `npm install @truefoundry/trueforge-sdk@0.189.0 @modelcontextprotocol/sdk zod`
2. **Build Authenticated `/mcp` Endpoint (`backend/src/mcp/finopsMcpServer.ts`):**
   Register the 8 read-only tools and 3 gated write tools backed by existing Prisma/engine/approval services, protected by `Authorization: Bearer ${FINOPS_MCP_INTERNAL_TOKEN}`.
3. **Create TrueForge Bootstrap & Adapter (`backend/src/services/trueforgeService.ts`):**
   Initialize `new TrueForge({ baseUrl })`, register the remote MCP server (`finops-mcp`), register `finops-orchestrator` (`AgentSpec`), start turns via `createTurnStream`, forward SSE events to `AgentActivityEvent` + frontend SSE endpoint `GET /api/reconciliation/stream`, and handle `tool.approval_required` ↔ `user.tool_approval`.
4. **Integrate Frontend Stream & Dual-Checkpoint Hook (`src/api/finopsClient.ts`, `src/store/finopsStore.tsx`):**
   Stream live TrueForge agent progress into the existing Reconciliation progress bar and Agent Activity timeline, and bridge Approval Centre `Approve`/`Reject` actions to resume paused TrueForge turns.
5. **Preserve Deterministic Fallback:**
   Keep the Phase 2 deterministic reconciliation engine (`POST /api/reconciliation/start`) functional if TrueForge (`:8790`) is offline.

---

## 9. Phase 3B Verification & Test Plan

1. **Harness Health & Catalog Connectivity:** Verify `npx.cmd @truefoundry/trueforge@0.189.0 --port 8790` boots cleanly on localhost and responds to `tf.agents.list()`.
2. **MCP Isolation Test:** Confirm TrueForge MCP tools succeed via Bearer auth and reject unauthenticated requests to `/mcp` with `401`.
3. **End-to-End Streaming Test:** Trigger a TrueForge reconciliation session and verify `turn.created`, `model.message.delta`, `tool.response`, and `turn.done` events persist to `AgentActivityEvent`.
4. **Dual-Checkpoint Safety Test:**
   - Trigger `finops_execute_approved_action` → assert TrueForge pauses with `tool.approval_required`.
   - Test `user.tool_approval` with `{ status: "deny" }` → assert DB records remain unchanged and `ApprovalRequest` stays blocked.
   - Test maker-checker self-approval attempt → assert Express returns `403 SELF_APPROVAL_PROHIBITED` even if TrueForge tool approval was sent.
   - Test valid Controller approval → assert `APPROVED → EXECUTING → EXECUTED → VERIFIED`, `ResolutionRecord` persisted, and chained SHA-256 `AuditLogEntry` written.
5. **Regression Check:** Re-run existing `backend/tests/backend.test.ts`, backend/frontend `tsc --noEmit`, and production builds.
