import { describe, expect, it } from 'vitest';
import { MongoRateLimitStore } from '../src/observability/mongo-rate-limit-store.js';

interface Counter {
  _id: string;
  totalHits: number;
  expiresAt: Date;
}

function createSharedCollection() {
  const counters = new Map<string, Counter>();
  return {
    async findOneAndUpdate(filter: Record<string, unknown>) {
      const key = String(filter._id);
      const now = new Date();
      const current = counters.get(key);
      const expired = !current || current.expiresAt.getTime() <= now.getTime();
      const next: Counter = {
        _id: key,
        totalHits: expired ? 1 : current.totalHits + 1,
        expiresAt: expired ? new Date(now.getTime() + 60_000) : current.expiresAt,
      };
      counters.set(key, next);
      return { ...next };
    },
    async findOne(filter: Record<string, unknown>) {
      const counter = counters.get(String(filter._id));
      return counter ? { ...counter } : null;
    },
    async updateOne(filter: Record<string, unknown>) {
      const key = String(filter._id);
      const counter = counters.get(key);
      if (counter) counters.set(key, { ...counter, totalHits: Math.max(0, counter.totalHits - 1) });
    },
    async deleteOne(filter: Record<string, unknown>) {
      counters.delete(String(filter._id));
    },
    async createIndex() {
      return 'ttl_rate_limit_expiry';
    },
  };
}

describe('MongoDB distributed rate-limit store', () => {
  it('shares counters between store instances using the same namespace', async () => {
    const collection = createSharedCollection();
    const firstInstance = new MongoRateLimitStore('api', 60_000, collection as never);
    const secondInstance = new MongoRateLimitStore('api', 60_000, collection as never);

    expect((await firstInstance.increment('client-a')).totalHits).toBe(1);
    expect((await secondInstance.increment('client-a')).totalHits).toBe(2);
    expect((await firstInstance.get('client-a'))?.totalHits).toBe(2);
  });

  it('isolates independent limiter namespaces', async () => {
    const collection = createSharedCollection();
    const apiLimiter = new MongoRateLimitStore('api', 60_000, collection as never);
    const authLimiter = new MongoRateLimitStore('auth', 60_000, collection as never);

    await apiLimiter.increment('client-a');
    expect((await authLimiter.increment('client-a')).totalHits).toBe(1);
    expect((await apiLimiter.get('client-a'))?.totalHits).toBe(1);
  });

  it('supports decrement and reset operations', async () => {
    const collection = createSharedCollection();
    const store = new MongoRateLimitStore('api', 60_000, collection as never);

    await store.increment('client-a');
    await store.increment('client-a');
    await store.decrement('client-a');
    expect((await store.get('client-a'))?.totalHits).toBe(1);
    await store.resetKey('client-a');
    expect(await store.get('client-a')).toBeUndefined();
  });

  it('returns a reset time for a new counter', async () => {
    const store = new MongoRateLimitStore('api', 60_000, createSharedCollection() as never);
    const result = await store.increment('client-a');

    expect(result.resetTime).toBeInstanceOf(Date);
    expect(result.resetTime!.getTime()).toBeGreaterThan(Date.now());
  });
});
