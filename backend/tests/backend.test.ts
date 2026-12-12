import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { AddressInfo } from 'node:net';
import { execSync } from 'node:child_process';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../src/app.js';
import { DEFAULT_ORG_ID, seedDatabase } from '../prisma/seed.js';

const backendDir = path.resolve(import.meta.dirname, '..');
const testDbPath = path.join(backendDir, 'prisma', 'test_audit.db');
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

async function startTestServer(prisma: PrismaClient) {
  const app = createApp(prisma);
  const server = await new Promise<import('node:http').Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const port = (server.address() as AddressInfo).port;
  return { server, baseUrl: `http://127.0.0.1:${port}` };
}

test('FinOps AI Backend Full Integration, State Machine & Persistence Suite', async (t) => {
  resetTestDb();
  let prisma = new PrismaClient({ datasources: { db: { url: testDbUrl } } });
  let srv = await startTestServer(prisma);

  t.after(async () => {
    await new Promise<void>((r) => srv.server.close(() => r()));
    await prisma.$disconnect();
    for (const suffix of ['', '-journal', '-wal', '-shm']) {
      const p = `${testDbPath}${suffix}`;
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
  });

  await t.test('1. Idempotent database seeding & referential counts', async () => {
    await seedDatabase(prisma);
    await seedDatabase(prisma); // Second run must not create duplicates

    assert.equal(await prisma.organisation.count(), 1);
    assert.equal(await prisma.user.count(), 5);
    assert.equal(await prisma.purchaseOrder.count(), 15);
    assert.equal(await prisma.supplierInvoice.count(), 17);
    assert.equal(await prisma.bankTransaction.count(), 14);
    assert.equal(await prisma.financialException.count(), 8);
    assert.equal(await prisma.approvalRequest.count(), 6);
    assert.equal(await prisma.reconciliationRun.count(), 3);
    assert.equal(await prisma.auditLogEntry.count(), 7);
  });

  await t.test('2. All core GET API endpoints return seeded domain data', async () => {
    const endpoints = [
      '/api/health',
      '/api/users',
      '/api/dashboard?period=2026-12',
      '/api/transactions?period=2026-12',
      '/api/invoices?period=2026-12',
      '/api/purchase-orders?period=2026-12',
      '/api/reconciliation/runs',
      '/api/exceptions?period=2026-12',
      '/api/investigations/EXC-2026-0418',
      '/api/approvals?period=2026-12',
      '/api/agent-activity',
      '/api/reports?period=2026-12',
      '/api/audit-logs',
      '/api/settings',
    ];

    for (const ep of endpoints) {
      const res = await fetch(`${srv.baseUrl}${ep}`);
      assert.equal(res.status, 200, `Expected 200 on ${ep}`);
    }

    const dashRes = await fetch(`${srv.baseUrl}/api/dashboard?period=2026-12`);
    const dash = (await dashRes.json()) as {
      kpis: { totalRecords: number; totalBankVolume: number; pendingApprovalsCount: number };
    };
    assert.equal(dash.kpis.totalRecords, 35);
    assert.equal(dash.kpis.totalBankVolume, 6437320);
    assert.equal(dash.kpis.pendingApprovalsCount, 4);
  });

  await t.test('3. Persistent deterministic reconciliation execution', async () => {
    const res = await fetch(`${srv.baseUrl}/api/reconciliation/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ period: '2026-12', triggeredByUserId: 'USR-FIN-MGR-01' }),
    });
    assert.equal(res.status, 201);
    const body = (await res.json()) as {
      run: { id: string; recordsProcessed: number; totalVolumeInr: number };
    };
    assert.equal(body.run.recordsProcessed, 35);
    assert.equal(body.run.totalVolumeInr, 6437320);

    const runsRes = await fetch(`${srv.baseUrl}/api/reconciliation/runs`);
    const runsBody = (await runsRes.json()) as { runs: Array<{ id: string }> };
    assert.equal(runsBody.runs.length, 4);
  });

  let createdAprId = '';

  await t.test('4. Maker-checker prevents requester from approving own action & blocks non-approvers', async () => {
    // Ananya Deshmukh submits EXC-2026-0414 for approval
    const subRes = await fetch(`${srv.baseUrl}/api/investigations/EXC-2026-0414/submit-approval`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requestedByUserId: 'USR-FIN-MGR-01' }),
    });
    assert.equal(subRes.status, 201);
    const subBody = (await subRes.json()) as { approval: { id: string; status: string } };
    createdAprId = subBody.approval.id;
    assert.equal(subBody.approval.status, 'PENDING');

    // Same requester Ananya attempts to self-approve -> 403 SELF_APPROVAL_PROHIBITED
    const selfRes = await fetch(`${srv.baseUrl}/api/approvals/${createdAprId}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approverUserId: 'USR-FIN-MGR-01', note: 'Self approve attempt' }),
    });
    assert.equal(selfRes.status, 403);
    const selfErr = (await selfRes.json()) as { error: { code: string } };
    assert.equal(selfErr.error.code, 'SELF_APPROVAL_PROHIBITED');

    // FinOps Analyst Vikram (canApprove=false) attempts to approve -> 403 APPROVAL_FORBIDDEN
    const anaRes = await fetch(`${srv.baseUrl}/api/approvals/${createdAprId}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approverUserId: 'USR-FIN-ANA-02', note: 'Analyst attempt' }),
    });
    assert.equal(anaRes.status, 403);
    const anaErr = (await anaRes.json()) as { error: { code: string } };
    assert.equal(anaErr.error.code, 'APPROVAL_FORBIDDEN');

    // Controller Rohan (different user, canApprove=true) approves -> VERIFIED!
    const okRes = await fetch(`${srv.baseUrl}/api/approvals/${createdAprId}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approverUserId: 'USR-CTRL-03', note: 'Verified bank fee advice' }),
    });
    assert.equal(okRes.status, 200);
    const okBody = (await okRes.json()) as { approval: { status: string; verificationStatus: string } };
    assert.equal(okBody.approval.status, 'VERIFIED');
    assert.equal(okBody.approval.verificationStatus, 'verified');

    // Re-approving VERIFIED approval -> 409 INVALID_STATE_TRANSITION
    const dupRes = await fetch(`${srv.baseUrl}/api/approvals/${createdAprId}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approverUserId: 'USR-CTRL-03', note: 'Replay' }),
    });
    assert.equal(dupRes.status, 409);

    // Check TXN-DEC-007 & EXC-2026-0414 & ResolutionRecord updated
    const txn = await prisma.bankTransaction.findUniqueOrThrow({ where: { id: 'TXN-DEC-007' } });
    assert.equal(txn.status, 'matched');
    const resRec = await prisma.resolutionRecord.findUnique({
      where: { approvalRequestId: createdAprId },
    });
    assert.ok(resRec);
    assert.equal(resRec.status, 'VERIFIED');
  });

  await t.test('5. Rejection requires reason & prevents execution', async () => {
    // Missing/short reason -> 400
    const badRej = await fetch(`${srv.baseUrl}/api/approvals/APR-2026-0190/reject`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approverUserId: 'USR-FIN-MGR-01', reason: 'no' }),
    });
    assert.equal(badRej.status, 400);

    // Valid rejection
    const rejRes = await fetch(`${srv.baseUrl}/api/approvals/APR-2026-0190/reject`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        approverUserId: 'USR-FIN-MGR-01',
        reason: 'Await physical credit note from Apex Pneumatics before ledger write-off.',
      }),
    });
    assert.equal(rejRes.status, 200);
    const rejBody = (await rejRes.json()) as { approval: { status: string } };
    assert.equal(rejBody.approval.status, 'REJECTED');

    // No ResolutionRecord created; TXN-DEC-006 remains partial
    const resRec = await prisma.resolutionRecord.findUnique({
      where: { approvalRequestId: 'APR-2026-0190' },
    });
    assert.equal(resRec, null);
    const txn = await prisma.bankTransaction.findUniqueOrThrow({ where: { id: 'TXN-DEC-006' } });
    assert.equal(txn.status, 'partial');
  });

  await t.test('6. Simulated Execution Failure & Verification Failure states + Cancellation', async () => {
    const failExecRes = await fetch(`${srv.baseUrl}/api/approvals/APR-2026-0192/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        approverUserId: 'USR-FIN-MGR-01',
        simulateExecutionFailure: true,
      }),
    });
    assert.equal(failExecRes.status, 200);
    const failExecBody = (await failExecRes.json()) as { approval: { status: string } };
    assert.equal(failExecBody.approval.status, 'EXECUTION_FAILED');

    const failVerRes = await fetch(`${srv.baseUrl}/api/approvals/APR-2026-0189/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        approverUserId: 'USR-FIN-MGR-01',
        simulateVerificationFailure: true,
      }),
    });
    assert.equal(failVerRes.status, 200);
    const failVerBody = (await failVerRes.json()) as { approval: { status: string } };
    assert.equal(failVerBody.approval.status, 'VERIFICATION_FAILED');

    const cancelRes = await fetch(`${srv.baseUrl}/api/approvals/APR-2026-0191/cancel`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: 'USR-FIN-MGR-01',
        reason: 'Superseded by vendor confirmation',
      }),
    });
    assert.equal(cancelRes.status, 200);
    const cancelBody = (await cancelRes.json()) as { approval: { status: string } };
    assert.equal(cancelBody.approval.status, 'CANCELLED');
  });

  await t.test('7. Settings update & data persistence across full server + Prisma restart', async () => {
    const patchRes = await fetch(`${srv.baseUrl}/api/settings`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        autoMatchToleranceInr: 125,
        updatedByUserId: 'USR-FIN-MGR-01',
      }),
    });
    assert.equal(patchRes.status, 200);

    // Simulate full backend restart
    await new Promise<void>((r) => srv.server.close(() => r()));
    await prisma.$disconnect();

    prisma = new PrismaClient({ datasources: { db: { url: testDbUrl } } });
    srv = await startTestServer(prisma);

    const settingsRes = await fetch(`${srv.baseUrl}/api/settings`);
    const settingsBody = (await settingsRes.json()) as {
      settings: { autoMatchToleranceInr: number; id: string };
    };
    assert.equal(settingsBody.settings.id, DEFAULT_ORG_ID);
    assert.equal(settingsBody.settings.autoMatchToleranceInr, 125);

    const auditRes = await fetch(`${srv.baseUrl}/api/audit-logs`);
    const auditBody = (await auditRes.json()) as {
      auditLogs: Array<{ action: string }>;
    };
    const actions = new Set(auditBody.auditLogs.map((a) => a.action));
    assert(actions.has('RECON_RUN_TRIGGERED'));
    assert(actions.has('APPROVAL_SELF_APPROVAL_BLOCKED'));
    assert(actions.has('APPROVAL_UNAUTHORIZED_ATTEMPT'));
    assert(actions.has('APPROVAL_GRANTED'));
    assert(actions.has('RESOLUTION_VERIFIED'));
    assert(actions.has('APPROVAL_REJECTED'));
    assert(actions.has('RESOLUTION_EXECUTION_FAILED'));
    assert(actions.has('VERIFICATION_FAILED'));
    assert(actions.has('APPROVAL_CANCELLED'));
    assert(actions.has('SETTINGS_UPDATED'));
  });
});
