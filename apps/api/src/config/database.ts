import mongoose from 'mongoose';
import { ensureRateLimitStoreIndexes } from '../observability/mongo-rate-limit-store.js';
import { env } from './env.js';

export async function connectDatabase(): Promise<void> {
  await mongoose.connect(env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10_000,
  });
  await ensureRateLimitStoreIndexes();
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
}
