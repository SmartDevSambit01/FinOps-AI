import crypto from 'node:crypto';
import { NextFunction, Request, Response } from 'express';

function constantTimeTokenMatch(presented: string, expected: string): boolean {
  const hashA = crypto.createHash('sha256').update(presented, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(expected, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

/**
 * Fail-closed Bearer token authentication for the /mcp endpoint.
 * Never logs or reflects secret values in responses.
 */
export function requireMcpBearerAuth(req: Request, res: Response, next: NextFunction): void {
  const configuredToken = process.env.FINOPS_MCP_INTERNAL_TOKEN?.trim() ?? '';

  // Fail closed when token is unset or empty
  if (configuredToken.length === 0) {
    res.status(401).json({
      jsonrpc: '2.0',
      error: {
        code: -32001,
        message: 'Unauthorized: MCP server authentication token is not configured.',
      },
      id: null,
    });
    return;
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      jsonrpc: '2.0',
      error: {
        code: -32001,
        message: 'Unauthorized: Authorization Bearer token is required.',
      },
      id: null,
    });
    return;
  }

  const presentedToken = authHeader.slice('Bearer '.length).trim();
  if (presentedToken.length === 0 || !constantTimeTokenMatch(presentedToken, configuredToken)) {
    res.status(401).json({
      jsonrpc: '2.0',
      error: {
        code: -32001,
        message: 'Unauthorized: invalid Bearer token.',
      },
      id: null,
    });
    return;
  }

  next();
}
