import { Router } from 'express';
import mongoose from 'mongoose';

export const healthRouter = Router();

healthRouter.get('/live', (_req, res) => {
  res.status(200).json({ data: { status: 'alive' } });
});

healthRouter.get('/ready', (_req, res) => {
  const databaseReady = mongoose.connection.readyState === 1;
  res.status(databaseReady ? 200 : 503).json({
    data: { status: databaseReady ? 'ready' : 'not_ready', dependencies: { database: databaseReady ? 'connected' : 'disconnected' } },
  });
});
