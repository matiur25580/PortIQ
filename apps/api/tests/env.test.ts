import { describe, expect, it } from 'vitest';
import { envSchema } from '../src/config/env.js';

const validProductionConfig = {
  NODE_ENV: 'production',
  WEB_ORIGIN: 'https://console.portiq.example',
  ACCESS_TOKEN_SECRET: 'unique-production-secret-value-with-more-than-32-characters',
  MONGODB_URI: 'mongodb://portiq:secret@mongo.example:27017/portiq?replicaSet=rs0&tls=true',
  METRICS_ACCESS_TOKEN: 'unique-production-metrics-token-with-at-least-32-characters',
};

describe('environment configuration', () => {
  it('accepts production configuration with HTTPS, a unique secret and TLS replica-set MongoDB', () => {
    expect(envSchema.safeParse(validProductionConfig).success).toBe(true);
  });

  it('rejects production configuration without a metrics access token', () => {
    const withoutMetricsToken = Object.fromEntries(Object.entries(validProductionConfig).filter(([key]) => key !== 'METRICS_ACCESS_TOKEN'));
    expect(envSchema.safeParse(withoutMetricsToken).success).toBe(false);
  });

  it('rejects a metrics access token shorter than 32 characters', () => {
    expect(envSchema.safeParse({ ...validProductionConfig, METRICS_ACCESS_TOKEN: 'too-short' }).success).toBe(false);
  });

  it('rejects the documented placeholder access-token secret in production', () => {
    const result = envSchema.safeParse({
      ...validProductionConfig,
      ACCESS_TOKEN_SECRET: 'replace-with-a-random-secret-at-least-32-characters',
    });
    expect(result.success).toBe(false);
  });

  it('rejects production HTTP origins', () => {
    const result = envSchema.safeParse({ ...validProductionConfig, WEB_ORIGIN: 'http://console.portiq.example' });
    expect(result.success).toBe(false);
  });

  it('rejects production MongoDB connections without replica-set and TLS requirements', () => {
    const result = envSchema.safeParse({
      ...validProductionConfig,
      MONGODB_URI: 'mongodb://mongo.example:27017/portiq',
    });
    expect(result.success).toBe(false);
  });

  it('accepts mongodb+srv connections with TLS and replica-set discovery', () => {
    const result = envSchema.safeParse({
      ...validProductionConfig,
      MONGODB_URI: 'mongodb+srv://portiq:secret@cluster.example/portiq',
    });
    expect(result.success).toBe(true);
  });

  it('rejects mongodb+srv URIs that explicitly disable TLS', () => {
    const result = envSchema.safeParse({
      ...validProductionConfig,
      MONGODB_URI: 'mongodb+srv://portiq:secret@cluster.example/portiq?tls=false',
    });
    expect(result.success).toBe(false);
  });

  it('rejects WEB_ORIGIN values containing a path or query', () => {
    const result = envSchema.safeParse({
      ...validProductionConfig,
      WEB_ORIGIN: 'https://console.portiq.example/dashboard?tab=home',
    });
    expect(result.success).toBe(false);
  });

  it('rejects cookie names containing unsafe characters', () => {
    const result = envSchema.safeParse({ ...validProductionConfig, REFRESH_COOKIE_NAME: 'portiq; Path=/' });
    expect(result.success).toBe(false);
  });
});
