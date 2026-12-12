import { loadBackendEnv } from './env.js';
import { prisma } from './prisma/client.js';
import { createApp } from './app.js';

loadBackendEnv();

const PORT = Number(process.env.PORT || 4000);
const app = createApp(prisma);

const server = app.listen(PORT, '127.0.0.1', () => {
  console.log(`FinOps AI Backend listening on http://127.0.0.1:${PORT}`);
});

const shutdown = async () => {
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
