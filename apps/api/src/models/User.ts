import mongoose from 'mongoose';
import { Schema, model, type Model } from 'mongoose';

export type UserStatus = 'active' | 'disabled';
export interface UserDocument {
  email: string;
  displayName: string;
  passwordHash: string;
  status: UserStatus;
}

const userSchema = new Schema<UserDocument>({
  email: { type: String, required: true, trim: true, lowercase: true, unique: true, maxlength: 254 },
  displayName: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
  passwordHash: { type: String, required: true, select: false },
  status: { type: String, enum: ['active', 'disabled'], default: 'active', required: true },
}, { timestamps: true, versionKey: false });

userSchema.index({ email: 1 }, { unique: true });
export const User: Model<UserDocument> = (mongoose.models.User as Model<UserDocument> | undefined) ?? model<UserDocument>('User', userSchema);
