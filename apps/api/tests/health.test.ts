import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/config/env.js', () => ({
  env: { NODE_ENV: 'test', WEB_ORIGIN: 'http://localhost:5173', ACCESS_TOKEN_SECRET: 'test-secret-that-is-long-enough-for-jwt', ACCESS_TOKEN_TTL_SECONDS: 900, REFRESH_TOKEN_TTL_DAYS: 30, REFRESH_COOKIE_NAME: 'portiq_refresh' },
}));

import request from 'supertest';
import mongoose from 'mongoose';
import { app } from '../src/app.js';

describe('health endpoints', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns liveness without requiring database connectivity', async () => {
    const response = await request(app).get('/api/v1/health/live');
    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe('alive');
  });

  it('reports readiness as unavailable when MongoDB is disconnected', async () => {
    vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(0);
    const response = await request(app).get('/api/v1/health/ready');
    expect(response.status).toBe(503);
    expect(response.body.data.status).toBe('not_ready');
  });

  it('uses a consistent JSON envelope for unknown routes', async () => {
    const response = await request(app).get('/api/v1/does-not-exist');
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });
});
