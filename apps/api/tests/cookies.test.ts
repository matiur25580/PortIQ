import type { Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/config/env.js', () => ({
  env: {
    NODE_ENV: 'test',
    REFRESH_COOKIE_NAME: 'portiq_refresh',
    REFRESH_TOKEN_TTL_DAYS: 30,
  },
}));

import { clearRefreshCookie, readRefreshCookie, setRefreshCookie } from '../src/utils/cookies.js';

describe('refresh cookie helpers', () => {
  it('reads the exact cookie name and decodes its value', () => {
    const req = { headers: { cookie: 'other=value; portiq_refresh=abc%2F123' } } as Request;
    expect(readRefreshCookie(req)).toBe('abc/123');
  });

  it('does not match a cookie whose name merely shares the configured prefix', () => {
    const req = { headers: { cookie: 'portiq_refresh_extra=wrong' } } as Request;
    expect(readRefreshCookie(req)).toBeUndefined();
  });

  it('ignores malformed percent encoding instead of throwing', () => {
    const req = { headers: { cookie: 'portiq_refresh=%E0%A4%A' } } as Request;
    expect(readRefreshCookie(req)).toBeUndefined();
  });

  it('sets an HttpOnly, strict-same-site cookie scoped to auth routes', () => {
    const cookie = vi.fn();
    const res = { cookie } as unknown as Response;
    setRefreshCookie(res, 'opaque-token');
    expect(cookie).toHaveBeenCalledWith('portiq_refresh', 'opaque-token', expect.objectContaining({
      httpOnly: true,
      sameSite: 'strict',
      path: '/api/v1/auth',
      secure: false,
    }));
  });

  it('clears the cookie with matching security and path attributes', () => {
    const clearCookie = vi.fn();
    const res = { clearCookie } as unknown as Response;
    clearRefreshCookie(res);
    expect(clearCookie).toHaveBeenCalledWith('portiq_refresh', expect.objectContaining({
      httpOnly: true,
      sameSite: 'strict',
      path: '/api/v1/auth',
    }));
  });
});
