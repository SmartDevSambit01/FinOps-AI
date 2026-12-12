import { PrismaClient } from '@prisma/client';
import { DomainError } from './approvalStateMachine.js';

export interface IdempotentExecutionResult<T> {
  idempotentReplay: boolean;
  data: T;
}

/**
 * Enforces idempotency for sensitive MCP write operations and prevents
 * blind retries after an in-flight timeout or failed execution.
 */
export async function executeWithIdempotency<T>(
  prisma: PrismaClient,
  params: {
    organisationId: string;
    idempotencyKey: string;
    toolName: string;
    entityId: string;
    execute: () => Promise<T>;
  }
): Promise<IdempotentExecutionResult<T>> {
  const { organisationId, toolName, entityId, execute } = params;
  const key = params.idempotencyKey.trim();
  if (key.length < 6 || key.length > 128) {
    throw new DomainError(
      400,
      'INVALID_IDEMPOTENCY_KEY',
      'idempotencyKey must be between 6 and 128 characters.'
    );
  }

  const existing = await prisma.mcpIdempotencyRecord.findUnique({
    where: { idempotencyKey: key },
  });

  if (existing) {
    if (existing.toolName !== toolName || existing.entityId !== entityId) {
      throw new DomainError(
        409,
        'IDEMPOTENCY_KEY_CONFLICT',
        `Idempotency key "${key}" was already used for ${existing.toolName}:${existing.entityId}.`
      );
    }

    if (existing.status === 'SUCCEEDED' && existing.responseJson) {
      return {
        idempotentReplay: true,
        data: JSON.parse(existing.responseJson) as T,
      };
    }

    throw new DomainError(
      409,
      'NO_BLIND_RETRY',
      `Previous execution for idempotencyKey "${key}" ended in state ${existing.status}${existing.errorMessage ? ` (${existing.errorMessage})` : ''}. Blind retry is blocked; inspect ledger state and obtain a fresh key if needed.`
    );
  }

  await prisma.mcpIdempotencyRecord.create({
    data: {
      organisationId,
      idempotencyKey: key,
      toolName,
      entityId,
      status: 'IN_PROGRESS',
    },
  });

  try {
    const result = await execute();
    await prisma.mcpIdempotencyRecord.update({
      where: { idempotencyKey: key },
      data: {
        status: 'SUCCEEDED',
        responseJson: JSON.stringify(result),
      },
    });
    return { idempotentReplay: false, data: result };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Execution failed.';
    await prisma.mcpIdempotencyRecord.update({
      where: { idempotencyKey: key },
      data: {
        status: 'FAILED',
        errorMessage: msg,
      },
    });
    throw err;
  }
}
