import { describe, expect, it, vi } from 'vitest';

const { metricsToken } = vi.hoisted(() => ({ metricsToken: 'test-metrics-access-token-with-at-least-32-chars' }));
vi.mock('../src/config/env.js', () => ({
  env: { NODE_ENV: 'test', WEB_ORIGIN: 'http://localhost:5173', ACCESS_TOKEN_SECRET: 'test-secret-that-is-long-enough-for-jwt', ACCESS_TOKEN_TTL_SECONDS: 900, REFRESH_TOKEN_TTL_DAYS: 30, REFRESH_COOKIE_NAME: 'portiq_refresh', METRICS_ACCESS_TOKEN: metricsToken },
}));

import request from 'supertest';
import { app } from '../src/app.js';

describe('operational observability', () => {
  it('returns a generated request ID header for API requests', async () => {
    const response = await request(app).get('/api/v1/health/live');
    expect(response.status).toBe(200);
    expect(response.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/i);
  });

  it('denies metrics requests without a bearer token', async () => {
    const response = await request(app).get('/api/v1/metrics');
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });

  it('denies metrics requests with an invalid bearer token', async () => {
    const response = await request(app).get('/api/v1/metrics').set('Authorization', 'Bearer invalid-token');
    expect(response.status).toBe(401);
  });

  it('exposes Prometheus request and process metrics to an authorized scraper without cache', async () => {
    await request(app).get('/api/v1/health/live');
    const response = await request(app).get('/api/v1/metrics').set('Authorization', `Bearer ${metricsToken}`);

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toContain('text/plain');
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.text).toContain('# TYPE portiq_http_requests_total counter');
    expect(response.text).toMatch(/portiq_http_requests_total\\{method="GET",route="\\/api\\/v1\\/health\\/live",status_code="200"\\} [1-9]\\d*/);
    expect(response.text).toContain('portiq_http_request_duration_seconds_bucket');
    expect(response.text).toContain('portiq_process_uptime_seconds');
    expect(response.text).toContain('portiq_process_resident_memory_bytes');
  });
});
