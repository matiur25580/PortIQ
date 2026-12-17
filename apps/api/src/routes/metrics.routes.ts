import { Router } from 'express';
import { renderPrometheusMetrics } from '../observability/http-metrics.js';

export const metricsRouter = Router();

metricsRouter.get('/', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.type('text/plain; version=0.0.4; charset=utf-8').status(200).send(renderPrometheusMetrics());
});
