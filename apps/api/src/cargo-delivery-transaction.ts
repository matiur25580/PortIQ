import mongoose, { type ClientSession } from 'mongoose';

/**
 * Persist a cargo-delivery state transition and its immutable event in one
 * MongoDB transaction. The callback must contain database work only because
 * the driver may retry it after transient transaction errors.
 */
export async function withCargoDeliveryTransaction<T>(
  operation: (session: ClientSession) => Promise<T>,
): Promise<T> {
  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(
      async () => {
        result = await operation(session);
      },
      {
        readConcern: { level: 'snapshot' },
        writeConcern: { w: 'majority' },
        readPreference: 'primary',
      },
    );
    return result;
  } finally {
    await session.endSession();
  }
}
