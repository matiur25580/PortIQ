import mongoose from 'mongoose';
import type { ClientRateLimitInfo, IncrementResponse, Options, Store } from 'express-rate-limit';

interface CounterDocument {
  _id: string;
  totalHits: number;
  expiresAt: Date;
}

interface CounterCollection {
  createIndex(keys: Record<string, 1>, options: Record<string, unknown>): Promise<unknown>;
  findOne(filter: Record<string, unknown>): Promise<CounterDocument | null>;
  findOneAndUpdate(
    filter: Record<string, unknown>,
    update: Record<string, unknown>[],
    options: Record<string, unknown>,
  ): Promise<CounterDocument | null>;
  updateOne(filter: Record<string, unknown>, update: Record<string, unknown>[]): Promise<unknown>;
  deleteOne(filter: Record<string, unknown>): Promise<unknown>;
}

function getCounterCollection(): CounterCollection {
  const db = mongoose.connection.db;
  if (!db) throw new Error('MongoDB must be connected before using the distributed rate-limit store');
  return db.collection('rate_limit_counters') as unknown as CounterCollection;
}

/**
 * Shared MongoDB-backed counter store. Atomic update pipelines keep increments
 * consistent across API processes; TTL is cleanup only, not expiry authority.
 */
export class MongoRateLimitStore implements Store {
  private readonly collectionOverride?: CounterCollection;

  constructor(
    private readonly prefix: string,
    private readonly windowMs: number,
    collection?: CounterCollection,
  ) {
    this.collectionOverride = collection;
  }

  private get collection(): CounterCollection {
    return this.collectionOverride ?? getCounterCollection();
  }

  init(_options: Options): void {
    // Index creation is awaited during database startup.
  }

  private key(key: string): string {
    return `${this.prefix}:${key}`;
  }

  async increment(key: string): Promise<IncrementResponse> {
    const expired = {
      $or: [
        { $eq: [{ $type: '$expiresAt' }, 'missing'] },
        { $lte: ['$expiresAt', '$$NOW'] },
      ],
    };
    const counter = await this.collection.findOneAndUpdate(
      { _id: this.key(key) },
      [{
        $set: {
          totalHits: {
            $cond: [expired, 1, { $add: [{ $ifNull: ['$totalHits', 0] }, 1] }],
          },
          expiresAt: {
            $cond: [
              expired,
              { $dateAdd: { startDate: '$$NOW', unit: 'millisecond', amount: this.windowMs } },
              '$expiresAt',
            ],
          },
        },
      }],
      { upsert: true, returnDocument: 'after' },
    );
    if (!counter) throw new Error('MongoDB did not return the updated rate-limit counter');
    return { totalHits: counter.totalHits, resetTime: counter.expiresAt };
  }

  async get(key: string): Promise<ClientRateLimitInfo | undefined> {
    const counter = await this.collection.findOne({ _id: this.key(key) });
    if (!counter || counter.expiresAt.getTime() <= Date.now()) return undefined;
    return { totalHits: counter.totalHits, resetTime: counter.expiresAt };
  }

  async decrement(key: string): Promise<void> {
    await this.collection.updateOne(
      { _id: this.key(key) },
      [{ $set: { totalHits: { $max: [0, { $subtract: [{ $ifNull: ['$totalHits', 0] }, 1] }] } } }],
    );
  }

  async resetKey(key: string): Promise<void> {
    await this.collection.deleteOne({ _id: this.key(key) });
  }

  async shutdown(): Promise<void> {
    // The store shares the application's Mongoose connection; it must not close it.
  }
}

export async function ensureRateLimitStoreIndexes(): Promise<void> {
  await getCounterCollection().createIndex(
    { expiresAt: 1 },
    { expireAfterSeconds: 0, name: 'ttl_rate_limit_expiry' },
  );
}
