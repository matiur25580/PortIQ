import compression from 'compression';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { randomUUID } from 'node:crypto';
import { pinoHttp } from 'pino-http';
import { env } from './config/env.js';
import { MongoRateLimitStore } from './observability/mongo-rate-limit-store.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { healthRouter } from './routes/health.routes.js';
import { metricsRouter } from './routes/metrics.routes.js';
import { httpMetricsMiddleware } from './observability/http-metrics.js';
import { authRouter } from './routes/auth.routes.js';
import { organizationsRouter } from './routes/organizations.routes.js';
import { registryRouter } from './routes/registry.routes.js';
import { operationsRouter } from './routes/operations.routes.js';
import { cargoRouter } from './routes/cargo.routes.js';
import { cargoExceptionsRouter } from './routes/cargo-exceptions.routes.js';
import { cargoDeliveriesRouter } from './routes/cargo-deliveries.routes.js';
import { marineServicesRouter } from './routes/marine-services.routes.js';
import { performanceRouter } from './routes/performance.routes.js';
import { organizationAuditRouter } from './routes/organization-audit.routes.js';

export const app = express();
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: env.WEB_ORIGIN, credentials: true }));
app.use(compression());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));
app.use(pinoHttp({
  redact: ['req.headers.authorization', 'req.headers.cookie'],
  genReqId: (_req, res) => {
    const requestId = randomUUID();
    res.setHeader('X-Request-Id', requestId);
    return requestId;
  },
}));
app.use(httpMetricsMiddleware);
app.use('/api', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  ...(env.NODE_ENV === 'production' ? { store: new MongoRateLimitStore('api', 15 * 60 * 1000) } : {}),
}));
app.get('/', (_req, res) => res.json({ data: { name: 'PortIQ API', version: '0.1.0' } }));
app.use('/api/v1/health', healthRouter);
app.use('/api/v1/metrics', metricsRouter);
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/organizations', organizationsRouter);
app.use('/api/v1/organizations', organizationAuditRouter);
app.use('/api/v1/registry', registryRouter);
app.use('/api/v1/operations', operationsRouter);
app.use('/api/v1/cargo', cargoRouter);
app.use('/api/v1/cargo', cargoExceptionsRouter);
app.use('/api/v1/cargo', cargoDeliveriesRouter);
app.use('/api/v1/marine-services', marineServicesRouter);
app.use('/api/v1/performance', performanceRouter);
app.use(notFoundHandler);
app.use(errorHandler);
