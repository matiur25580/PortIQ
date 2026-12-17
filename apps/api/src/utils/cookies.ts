import type { Request, Response } from 'express';
import { env } from '../config/env.js';

export function readRefreshCookie(req: Request): string | undefined {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return undefined;
  const prefix = `${env.REFRESH_COOKIE_NAME}=`;
  const part = cookieHeader.split(';').map((value) => value.trim()).find((value) => value.startsWith(prefix));
  if (!part) return undefined;

  try {
    const token = decodeURIComponent(part.slice(prefix.length));
    return token.length > 0 ? token : undefined;
  } catch {
    return undefined;
  }
}

export function setRefreshCookie(res: Response, token: string): void {
  const maxAge = env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60;
  res.cookie(env.REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/api/v1/auth',
    maxAge: maxAge * 1000,
  });
}

export function clearRefreshCookie(res: Response): void {
  res.clearCookie(env.REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/api/v1/auth',
  });
}
