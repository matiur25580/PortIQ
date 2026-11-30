import type { RequestHandler } from 'express';
import { verifyAccessToken } from '../services/auth.service.js';
import { AppError } from '../utils/AppError.js';
import { env } from '../config/env.js';
import { User } from '../models/User.js';

export const authenticate: RequestHandler = async (req, _res, next) => {
  try {
    const authorization = req.header('authorization');
    if (!authorization?.startsWith('Bearer ')) throw new AppError(401, 'UNAUTHENTICATED', 'Authentication is required');
    const userId = await verifyAccessToken(authorization.slice(7));
    const user = await User.findById(userId).select('_id status');
    if (!user || user.status !== 'active') throw new AppError(401, 'ACCOUNT_UNAVAILABLE', 'Account is unavailable');
    req.auth = { userId };
    next();
  } catch (error) {
    next(error);
  }
};

export const requireTrustedOrigin: RequestHandler = (req, _res, next) => {
  const origin = req.header('origin');
  if (origin !== undefined && origin !== new URL(env.WEB_ORIGIN).origin) {
    next(new AppError(403, 'UNTRUSTED_ORIGIN', 'Request origin is not allowed'));
    return;
  }
  next();
};
