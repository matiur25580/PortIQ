import { app } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';

async function start(): Promise<void> {
  await connectDatabase();
  const server = app.listen(env.API_PORT, () => {
    console.info(`PortIQ API listening on port ${env.API_PORT}`);
  });

  let shuttingDown = false;
  const shutdown = (signal: string): void => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.info(`${signal} received; draining HTTP connections`);

    const forceClose = setTimeout(() => {
      console.error('Graceful shutdown timed out; forcing remaining connections closed');
      server.closeAllConnections();
      void disconnectDatabase().finally(() => process.exit(1));
    }, 10_000);
    forceClose.unref();

    server.close(() => {
      clearTimeout(forceClose);
      void disconnectDatabase()
        .then(() => process.exit(0))
        .catch((error: unknown) => {
          console.error('Database disconnect failed during shutdown', error);
          process.exit(1);
        });
    });
    server.closeIdleConnections();
  };

  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((error: unknown) => {
  console.error('Failed to start PortIQ API', error);
  process.exit(1);
});
