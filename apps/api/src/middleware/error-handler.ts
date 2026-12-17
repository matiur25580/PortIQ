import type { ErrorRequestHandler, Request, Response } from 'express';
import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

export const notFoundHandler = (req: Request, res: Response): void => {
  res.status(404).json({
    error: { code: 'NOT_FOUND', message: `Route not found: ${req.method} ${req.path}` },
  });
};

export const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
  if (ZodError && error instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed',
        details: error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
      },
    });
    return;
  }

  const status = error instanceof AppError
    ? error.statusCode
    : typeof error === 'object' && error !== null && 'statusCode' in error
      ? Number(error.statusCode)
      : 500;
  const validStatus = status >= 400 && status < 600 ? status : 500;
  const code = error instanceof AppError ? error.code : validStatus >= 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR';
  const message = error instanceof AppError
    ? error.message
    : env.NODE_ENV === 'production'
      ? 'Request could not be completed'
      : error instanceof Error ? error.message : 'Unexpected server error';

  if (env.NODE_ENV !== 'production') console.error(error);

  res.status(validStatus).json({ error: { code, message } });
};
