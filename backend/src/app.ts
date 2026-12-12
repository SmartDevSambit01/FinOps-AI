import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import { PrismaClient } from '@prisma/client';
import { ZodError } from 'zod';
import { loadBackendEnv } from './env.js';
import { createApiRouter } from './routes/api.js';
import { requireMcpBearerAuth } from './mcp/mcpAuth.js';
import { createMcpExpressHandler } from './mcp/finopsMcpServer.js';
import { DomainError } from './services/approvalStateMachine.js';

export function createApp(prisma: PrismaClient) {
  loadBackendEnv();
  const app = express();

  const allowedOrigins = (
    process.env.CORS_ORIGIN || 'http://127.0.0.1:5173,http://localhost:5173'
  )
    .split(',')
    .map((o) => o.trim());

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          callback(null, true); // Local dev convenience; tighten in production
        }
      },
    })
  );

  app.use(express.json({ limit: '1mb' }));

  app.use('/api', createApiRouter(prisma));

  const mcpHandler = createMcpExpressHandler(prisma);
  app.all('/mcp', requireMcpBearerAuth, (req, res, next) => {
    mcpHandler(req, res).catch(next);
  });

  app.use((_req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'API route not found.' } });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof DomainError) {
      res.status(err.statusCode).json({
        error: { code: err.code, message: err.message },
      });
      return;
    }

    if (err instanceof ZodError) {
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: err.errors.map((e) => `${e.path.join('.')}: ${e.message}`).join('; '),
        },
      });
      return;
    }

    console.error('Unhandled backend error:', err);
    res.status(500).json({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: err instanceof Error ? err.message : 'Unexpected server error.',
      },
    });
  });

  return app;
}
