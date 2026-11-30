import { app } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';

async function start(): Promise<void> {
  await connectDatabase();
  const server = app.listen(env.API_PORT, () => {
    console.info(`PortIQ API listening on port ${env.API_PORT}`);
  });

  const shutdown = (signal: string): void => {
    console.info(`${signal} received; shutting down gracefully`);
    server.close(() => {
      void disconnectDatabase().finally(() => process.exit(0));
    });
  };

  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((error: unknown) => {
  console.error('Failed to start PortIQ API', error);
  process.exit(1);
});
