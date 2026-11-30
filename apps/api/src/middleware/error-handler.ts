import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { env } from '../config/env.js';

export const notFoundHandler = (req: Express.Request, res: Express.Response): void => {
  res.status(404).json({
    error: { code: 'NOT_FOUND', message: `Route not found: ${req.method} ${req.path}` },
  });
};

export const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
  if (error instanceof ZodError) {
    res.status(400).json({
      error: { code: 'VALIDATION_ERROR', message: 'Request validation failed', details: zodDetails(error) },
    });
    return;
  }

  const status = typeof error === 'object' && error !== null && 'statusCode' in error
    ? Number(error.statusCode)
    : 500;
  const message = error instanceof Error ? error.message : 'Unexpected server error';

  if (env.NODE_ENV !== 'production') console.error(error);

  res.status(status >= 400 && status < 600 ? status : 500).json({
    error: {
      code: status >= 400 && status < 600 ? 'REQUEST_ERROR' : 'INTERNAL_ERROR',
      message: env.NODE_ENV === 'production' && status === 500 ? 'Internal server error' : message,
    },
  });
};

function zodDetails(error: ZodError): unknown {
  return error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message }));
}
