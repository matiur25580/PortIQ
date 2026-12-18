import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { User } from '../models/User.js';
import { authenticate, requireTrustedOrigin } from '../middleware/authenticate.js';
import {
  loginUser, registerUser, revokeAllSessions, revokeRefreshToken, rotateRefreshToken, toPublicUser,
} from '../services/auth.service.js';
import { clearRefreshCookie, readRefreshCookie, setRefreshCookie } from '../utils/cookies.js';
import { AppError } from '../utils/AppError.js';
import { env } from '../config/env.js';
import { MongoRateLimitStore } from '../observability/mongo-rate-limit-store.js';

export const authRouter = Router();
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  // Browser E2E provisions several isolated identities in one test process.
  limit: env.NODE_ENV === 'test' ? 100 : 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  ...(env.NODE_ENV === 'production' ? { store: new MongoRateLimitStore('auth', 15 * 60 * 1000) } : {}),
});

const registerSchema = z.object({
  email: z.string().trim().email().max(254),
  displayName: z.string().trim().min(2).max(100),
  password: z.string().min(12).max(128),
});
const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
});

authRouter.post('/register', authLimiter, async (req, res, next) => {
  try {
    const input = registerSchema.parse(req.body);
    const result = await registerUser(input);
    setRefreshCookie(res, result.session.refreshToken);
    res.status(201).json({ data: { user: result.user, accessToken: result.session.accessToken } });
  } catch (error) { next(error); }
});

authRouter.post('/login', authLimiter, async (req, res, next) => {
  try {
    const input = loginSchema.parse(req.body);
    const result = await loginUser(input);
    setRefreshCookie(res, result.session.refreshToken);
    res.status(200).json({ data: { user: result.user, accessToken: result.session.accessToken } });
  } catch (error) { next(error); }
});

authRouter.post('/refresh', authLimiter, requireTrustedOrigin, async (req, res, next) => {
  try {
    const token = readRefreshCookie(req);
    if (!token) throw new AppError(401, 'INVALID_SESSION', 'Refresh session is missing');
    const result = await rotateRefreshToken(token);
    setRefreshCookie(res, result.refreshToken);
    res.status(200).json({ data: { user: result.user, accessToken: result.accessToken } });
  } catch (error) { clearRefreshCookie(res); next(error); }
});

authRouter.post('/logout', requireTrustedOrigin, async (req, res, next) => {
  try {
    const token = readRefreshCookie(req);
    if (token) await revokeRefreshToken(token);
    clearRefreshCookie(res);
    res.status(204).send();
  } catch (error) { next(error); }
});

authRouter.post('/logout-all', authenticate, async (req, res, next) => {
  try {
    await revokeAllSessions(req.auth!.userId);
    clearRefreshCookie(res);
    res.status(204).send();
  } catch (error) { next(error); }
});

authRouter.get('/me', authenticate, async (req, res, next) => {
  try {
    const user = await User.findById(req.auth!.userId);
    if (!user || user.status !== 'active') throw new AppError(401, 'ACCOUNT_UNAVAILABLE', 'Account is unavailable');
    res.status(200).json({ data: { user: toPublicUser(user) } });
  } catch (error) { next(error); }
});
