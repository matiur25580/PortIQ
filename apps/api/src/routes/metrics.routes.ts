import { timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import { env } from '../config/env.js';
import { renderPrometheusMetrics } from '../observability/http-metrics.js';

export const metricsRouter = Router();

metricsRouter.use((req, res, next) => {
  const expectedToken = env.METRICS_ACCESS_TOKEN;
  if (!expectedToken && env.NODE_ENV !== 'production') {
    next();
    return;
  }

  const authorization = req.get('authorization') ?? '';
  const match = /^Bearer ([^\s]+)$/.exec(authorization);
  const suppliedToken = match?.[1];
  if (!suppliedToken) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Metrics access denied' } });
    return;
  }

  const expected = Buffer.from(expectedToken ?? '');
  const supplied = Buffer.from(suppliedToken);
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Metrics access denied' } });
    return;
  }

  next();
});

metricsRouter.get('/', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.type('text/plain; version=0.0.4; charset=utf-8').status(200).send(renderPrometheusMetrics());
});
