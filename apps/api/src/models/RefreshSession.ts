import mongoose from 'mongoose';
import { Schema, model, type Model } from 'mongoose';
import type { Types } from 'mongoose';

export interface RefreshSessionDocument {
  userId: Types.ObjectId;
  tokenHash: string;
  familyId: string;
  expiresAt: Date;
  consumedAt?: Date | null;
  revokedAt?: Date | null;
}

const refreshSessionSchema = new Schema<RefreshSessionDocument>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  tokenHash: { type: String, required: true, unique: true, select: false },
  familyId: { type: String, required: true, index: true },
  expiresAt: { type: Date, required: true },
  consumedAt: { type: Date, default: null },
  revokedAt: { type: Date, default: null },
}, { timestamps: true, versionKey: false });

refreshSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
refreshSessionSchema.index({ familyId: 1, consumedAt: 1, revokedAt: 1 });
export const RefreshSession: Model<RefreshSessionDocument> = (mongoose.models.RefreshSession as Model<RefreshSessionDocument> | undefined) ?? model<RefreshSessionDocument>('RefreshSession', refreshSessionSchema);
