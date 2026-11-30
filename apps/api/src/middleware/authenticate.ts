import type { RequestHandler } from 'express';
import { verifyAccessToken } from '../services/auth.service.js';
import { AppError } from '../utils/AppError.js';

export const authenticate: RequestHandler = async (req, _res, next) => {
  try {
    const authorization = req.header('authorization');
    if (!authorization?.startsWith('Bearer ')) throw new AppError(401, 'UNAUTHENTICATED', 'Authentication is required');
    req.auth = { userId: await verifyAccessToken(authorization.slice(7)) };
    next();
  } catch (error) {
    next(error);
  }
};

export const requireTrustedOrigin: RequestHandler = (req, _res, next) => {
  const origin = req.header('origin');
  if (origin !== undefined && origin !== new URL(process.env.WEB_ORIGIN ?? 'http://localhost:5173').origin) {
    next(new AppError(403, 'UNTRUSTED_ORIGIN', 'Request origin is not allowed'));
    return;
  }
  next();
};
