import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { AddressInfo } from 'node:net';
import { execSync } from 'node:child_process';
import { PrismaClient } from '@prisma/client';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { createApp } from '../src/app.js';
import { seedDatabase } from '../prisma/seed.js';

const backendDir = path.resolve(import.meta.dirname, '..');
const testDbPath = path.join(backendDir, 'prisma', 'test_mcp.db');
const testDbUrl = `file:${testDbPath.replace(/\\/g, '/')}`;

function resetTestDb() {
  for (const suffix of ['', '-journal', '-wal', '-shm']) {
    const p = `${testDbPath}${suffix}`;
    if (fs.existsSync(p)) fs.unlinkSync(p);
  }
  execSync('npx prisma migrate deploy', {
    cwd: backendDir,
    env: { ...process.env, DATABASE_URL: testDbUrl },
    stdio: 'pipe',
  });
}

function parseToolText(result: { content: Array<{ type: string; text?: string }> }) {
  const first = result.content[0];
  assert(first && first.type === 'text' && typeof first.text === 'string');
  return JSON.parse(first.text);
}

test('FinOps AI Streamable HTTP MCP Server Security, Tools & Idempotency Suite', async (t) => {
  resetTestDb();
  const ephemeralTestToken = `test-mcp-token-${randomUUID()}`;
  const prevEnvToken = process.env.FINOPS_MCP_INTERNAL_TOKEN;
  process.env.FINOPS_MCP_INTERNAL_TOKEN = ephemeralTestToken;

  const prisma = new PrismaClient({ datasources: { db: { url: testDbUrl } } });
  await seedDatabase(prisma);

  const app = createApp(prisma);
  const server = await new Promise<import('node:http').Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;
  const mcpUrl = new URL(`${baseUrl}/mcp`);

  let mcpClient: Client | null = null;

  t.after(async () => {
    if (mcpClient) {
      await mcpClient.close().catch(() => undefined);
    }
    await new Promise<void>((r) => server.close(() => r()));
    await prisma.$disconnect();
    if (prevEnvToken === undefined) {
      delete process.env.FINOPS_MCP_INTERNAL_TOKEN;
    } else {
      process.env.FINOPS_MCP_INTERNAL_TOKEN = prevEnvToken;
    }
    for (const suffix of ['', '-journal', '-wal', '-shm']) {
      const p = `${testDbPath}${suffix}`;
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
  });

  await t.test('1. Rejects missing, invalid, and unset Bearer tokens (fail-closed 401)', async () => {
    const missingAuth = await fetch(mcpUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }),
    });
    assert.equal(missingAuth.status, 401);

    const wrongAuth = await fetch(mcpUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer wrong-token-value',
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }),
    });
    assert.equal(wrongAuth.status, 401);

    const getUnauth = await fetch(mcpUrl, { method: 'GET' });
    assert.equal(getUnauth.status, 401);

    // Fail closed when FINOPS_MCP_INTERNAL_TOKEN is unset
    process.env.FINOPS_MCP_INTERNAL_TOKEN = '';
    const failClosed = await fetch(mcpUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ephemeralTestToken}`,
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }),
    });
    assert.equal(failClosed.status, 401);
    process.env.FINOPS_MCP_INTERNAL_TOKEN = ephemeralTestToken;
  });

  await t.test('2. Authenticates via Bearer token, initializes MCP session, and discovers all 12 tools', async () => {
    const transport = new StreamableHTTPClientTransport(mcpUrl, {
      requestInit: {
        headers: {
          Authorization: `Bearer ${ephemeralTestToken}`,
        },
      },
    });

    mcpClient = new Client({ name: 'trueforge-harness-sim', version: '1.0.0' });
    await mcpClient.connect(transport);

    const listed = await mcpClient.listTools();
    const names = listed.tools.map((tool) => tool.name);

    const expectedTools = [
      'finops_list_transactions',
      'finops_list_invoices',
      'finops_list_purchase_orders',
      'finops_list_exceptions',
      'finops_investigate_exception',
      'finops_list_approvals',
      'finops_list_audit_logs',
      'finops_prepare_resolution_proposal',
      'finops_verify_resolution',
      'finops_generate_report',
      'finops_run_reconciliation',
      'finops_request_approval',
      'finops_execute_approved_action',
    ];

    for (const expected of expectedTools) {
      assert(names.includes(expected), `Missing MCP tool ${expected}`);
    }

    const execTool = listed.tools.find((x) => x.name === 'finops_execute_approved_action');
    assert.equal(execTool?.annotations?.readOnlyHint, false);
    assert.equal(execTool?.annotations?.destructiveHint, true);

    const listTool = listed.tools.find((x) => x.name === 'finops_list_transactions');
    assert.equal(listTool?.annotations?.readOnlyHint, true);
  });

  await t.test('3. Read-only MCP tools return real Prisma records without mutating DB', async () => {
    assert(mcpClient);
    const auditBefore = await prisma.auditLogEntry.count();

    const txnsRes = await mcpClient.callTool({
      name: 'finops_list_transactions',
      arguments: { period: '2026-12' },
    });
    const txnsData = parseToolText(txnsRes as never);
    assert.equal(txnsData.count, 11);

    const invRes = await mcpClient.callTool({
      name: 'finops_list_invoices',
      arguments: { period: '2026-12' },
    });
    assert.equal(parseToolText(invRes as never).count, 13);

    const poRes = await mcpClient.callTool({
      name: 'finops_list_purchase_orders',
      arguments: { period: '2026-12' },
    });
    assert.equal(parseToolText(poRes as never).count, 11);

    const excRes = await mcpClient.callTool({
      name: 'finops_list_exceptions',
      arguments: { period: '2026-12' },
    });
    assert.equal(parseToolText(excRes as never).count, 6);

    const invstRes = await mcpClient.callTool({
      name: 'finops_investigate_exception',
      arguments: { exceptionId: 'EXC-2026-0417', includeDuplicateScan: true },
    });
    const invstData = parseToolText(invstRes as never);
    assert.equal(invstData.exception.id, 'EXC-2026-0417');
    assert.equal(invstData.duplicateScan.collisionCount, 1);

    const aprRes = await mcpClient.callTool({
      name: 'finops_list_approvals',
      arguments: { period: '2026-12' },
    });
    assert.equal(parseToolText(aprRes as never).count, 4);

    const propRes = await mcpClient.callTool({
      name: 'finops_prepare_resolution_proposal',
      arguments: { exceptionId: 'EXC-2026-0414' },
    });
    const propData = parseToolText(propRes as never);
    assert.equal(propData.dryRun, true);
    assert.equal(propData.requiresHumanApproval, true);
    assert.equal(propData.proposedActionType, 'Bank Charge Booking');

    const reportRes = await mcpClient.callTool({
      name: 'finops_generate_report',
      arguments: { period: '2026-12' },
    });
    assert.equal(parseToolText(reportRes as never).summary.totalBankVolume, 6437320);

    const auditRes = await mcpClient.callTool({
      name: 'finops_list_audit_logs',
      arguments: { limit: 10 },
    });
    assert.equal(parseToolText(auditRes as never).count, auditBefore);
    assert.equal(await prisma.auditLogEntry.count(), auditBefore);
  });

  await t.test('4. Reconciliation tool persists run and prevents duplicate runs via idempotencyKey', async () => {
    assert(mcpClient);
    const key = `recon-dec-${randomUUID()}`;
    const runsBefore = await prisma.reconciliationRun.count();

    const first = await mcpClient.callTool({
      name: 'finops_run_reconciliation',
      arguments: { period: '2026-12', idempotencyKey: key },
    });
    const firstData = parseToolText(first as never);
    assert.equal(firstData.idempotentReplay, false);
    assert.equal(firstData.data.run.recordsProcessed, 35);
    assert.equal(await prisma.reconciliationRun.count(), runsBefore + 1);

    // Replay same idempotencyKey -> returns cached result, no duplicate run
    const replay = await mcpClient.callTool({
      name: 'finops_run_reconciliation',
      arguments: { period: '2026-12', idempotencyKey: key },
    });
    const replayData = parseToolText(replay as never);
    assert.equal(replayData.idempotentReplay, true);
    assert.equal(replayData.data.run.id, firstData.data.run.id);
    assert.equal(await prisma.reconciliationRun.count(), runsBefore + 1);
  });

  await t.test('5. Safe pending-approval workflow blocks unapproved execution & enforces replay prevention', async () => {
    assert(mcpClient);

    // Agent requests approval for EXC-2026-0414 -> creates PENDING request attributed to Resolution Agent
    const reqKey = `req-apr-${randomUUID()}`;
    const reqRes = await mcpClient.callTool({
      name: 'finops_request_approval',
      arguments: { exceptionId: 'EXC-2026-0414', idempotencyKey: reqKey },
    });
    const reqData = parseToolText(reqRes as never);
    assert.equal(reqData.idempotentReplay, false);
    const aprId = reqData.data.id as string;
    assert.equal(reqData.data.status, 'PENDING');
    assert.equal(reqData.data.requestedByUserId, 'USR-AGENT-RES');

    // Attempt to execute PENDING approval via MCP -> MUST BE BLOCKED (403 APPROVAL_REQUIRED)
    const blockedRes = await mcpClient.callTool({
      name: 'finops_execute_approved_action',
      arguments: {
        approvalId: aprId,
        idempotencyKey: `exec-blocked-${randomUUID()}`,
      },
    });
    assert.equal((blockedRes as { isError?: boolean }).isError, true);
    const blockedErr = parseToolText(blockedRes as never);
    assert.equal(blockedErr.error.code, 'APPROVAL_REQUIRED');

    // Confirm TXN-DEC-007 was NOT modified
    const txnBefore = await prisma.bankTransaction.findUniqueOrThrow({ where: { id: 'TXN-DEC-007' } });
    assert.equal(txnBefore.status, 'unmatched');

    // Non-approver analyst cannot approve via REST API either
    const anaApprove = await fetch(`${baseUrl}/api/approvals/${aprId}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approverUserId: 'USR-FIN-ANA-02', deferExecution: true }),
    });
    assert.equal(anaApprove.status, 403);

    // Human Finance Manager Ananya approves (deferExecution=true -> status=APPROVED)
    const mgrApprove = await fetch(`${baseUrl}/api/approvals/${aprId}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        approverUserId: 'USR-FIN-MGR-01',
        note: 'Verified HDFC monthly advice',
        deferExecution: true,
      }),
    });
    assert.equal(mgrApprove.status, 200);
    const mgrBody = (await mgrApprove.json()) as { approval: { status: string } };
    assert.equal(mgrBody.approval.status, 'APPROVED');

    // Now MCP executes the human-approved action cleanly with an idempotencyKey
    const execKey = `exec-ok-${randomUUID()}`;
    const execRes = await mcpClient.callTool({
      name: 'finops_execute_approved_action',
      arguments: { approvalId: aprId, idempotencyKey: execKey },
    });
    assert.notEqual((execRes as { isError?: boolean }).isError, true);
    const execData = parseToolText(execRes as never);
    assert.equal(execData.idempotentReplay, false);
    assert.equal(execData.data.status, 'VERIFIED');

    // Verify independent verification tool confirms invariant checks pass
    const verRes = await mcpClient.callTool({
      name: 'finops_verify_resolution',
      arguments: { approvalId: aprId },
    });
    const verData = parseToolText(verRes as never);
    assert.equal(verData.verified, true);
    assert.equal(verData.checks.bankTxnsMatched, true);

    // Replay same idempotencyKey -> idempotent cached response
    const replayExec = await mcpClient.callTool({
      name: 'finops_execute_approved_action',
      arguments: { approvalId: aprId, idempotencyKey: execKey },
    });
    assert.equal(parseToolText(replayExec as never).idempotentReplay, true);

    // Different idempotencyKey attempting duplicate execution -> rejected (INVALID_STATE_TRANSITION)
    const dupExec = await mcpClient.callTool({
      name: 'finops_execute_approved_action',
      arguments: {
        approvalId: aprId,
        idempotencyKey: `exec-dup-${randomUUID()}`,
      },
    });
    assert.equal((dupExec as { isError?: boolean }).isError, true);
    assert.equal(parseToolText(dupExec as never).error.code, 'INVALID_STATE_TRANSITION');
  });

  await t.test('6. Execution failure & verification failure prevent blind retry (NO_BLIND_RETRY)', async () => {
    assert(mcpClient);

    // Human approves APR-2026-0192 with deferExecution=true
    const apr192 = await fetch(`${baseUrl}/api/approvals/APR-2026-0192/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approverUserId: 'USR-FIN-MGR-01', deferExecution: true }),
    });
    assert.equal(apr192.status, 200);

    // Simulated execution failure -> EXECUTION_FAILED
    const failExecKey = `exec-fail-${randomUUID()}`;
    const failExec = await mcpClient.callTool({
      name: 'finops_execute_approved_action',
      arguments: {
        approvalId: 'APR-2026-0192',
        idempotencyKey: failExecKey,
        simulateExecutionFailure: true,
      },
    });
    const failExecData = parseToolText(failExec as never);
    assert.equal(failExecData.data.status, 'EXECUTION_FAILED');

    // Simulate an interrupted/FAILED idempotency entry (e.g., timeout during previous call) and confirm blind retry is blocked
    await prisma.mcpIdempotencyRecord.create({
      data: {
        organisationId: 'ORG-AARAV-01',
        idempotencyKey: 'timeout-key-001',
        toolName: 'finops_execute_approved_action',
        entityId: 'APR-2026-0189',
        status: 'IN_PROGRESS',
      },
    });
    const blindRetry = await mcpClient.callTool({
      name: 'finops_execute_approved_action',
      arguments: {
        approvalId: 'APR-2026-0189',
        idempotencyKey: 'timeout-key-001',
      },
    });
    assert.equal((blindRetry as { isError?: boolean }).isError, true);
    assert.equal(parseToolText(blindRetry as never).error.code, 'NO_BLIND_RETRY');

    // Human approves APR-2026-0189 with deferExecution=true, then simulate verification failure
    const apr189 = await fetch(`${baseUrl}/api/approvals/APR-2026-0189/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approverUserId: 'USR-FIN-MGR-01', deferExecution: true }),
    });
    assert.equal(apr189.status, 200);

    const failVer = await mcpClient.callTool({
      name: 'finops_execute_approved_action',
      arguments: {
        approvalId: 'APR-2026-0189',
        idempotencyKey: `ver-fail-${randomUUID()}`,
        simulateVerificationFailure: true,
      },
    });
    assert.equal(parseToolText(failVer as never).data.status, 'VERIFICATION_FAILED');

    const verCheck = await mcpClient.callTool({
      name: 'finops_verify_resolution',
      arguments: { approvalId: 'APR-2026-0189' },
    });
    assert.equal(parseToolText(verCheck as never).verified, false);
  });
});
