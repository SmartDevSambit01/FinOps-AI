import crypto from 'node:crypto';
import { Prisma } from '@prisma/client';

export interface AppendAuditInput {
  organisationId: string;
  actorUserId?: string;
  actor: string;
  actorType: 'human' | 'agent' | 'system';
  action: string;
  entityType: 'ReconciliationRun' | 'Exception' | 'Approval' | 'Transaction' | 'Settings' | 'Resolution';
  entityId: string;
  summary: string;
  beforeState?: string;
  afterState?: string;
  timestamp?: string;
}

export function computeSha256Chain(payload: string, previousHash: string): string {
  const digest = crypto
    .createHash('sha256')
    .update(`${previousHash}|${payload}`)
    .digest('hex');
  return `0x${digest.slice(0, 6)}...${digest.slice(-6)}`;
}

export async function appendAuditEntry(
  tx: Prisma.TransactionClient,
  input: AppendAuditInput
) {
  const latest = await tx.auditLogEntry.findFirst({
    where: { organisationId: input.organisationId },
    orderBy: { seq: 'desc' },
  });

  const nextSeq = (latest?.seq ?? 0) + 1;
  const previousHash = latest?.verificationHash ?? '0x000000...000000';
  const id = `AUD-2026-${1000 + nextSeq}`;
  const timestamp = input.timestamp ?? new Date().toISOString();

  const verificationHash = computeSha256Chain(
    `${id}|${nextSeq}|${timestamp}|${input.actor}|${input.action}|${input.entityType}|${input.entityId}|${input.afterState ?? ''}`,
    previousHash
  );

  return tx.auditLogEntry.create({
    data: {
      id,
      organisationId: input.organisationId,
      seq: nextSeq,
      timestamp,
      actorUserId: input.actorUserId ?? null,
      actor: input.actor,
      actorType: input.actorType,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      summary: input.summary,
      beforeState: input.beforeState ?? null,
      afterState: input.afterState ?? null,
      verificationHash,
      previousHash,
    },
  });
}
