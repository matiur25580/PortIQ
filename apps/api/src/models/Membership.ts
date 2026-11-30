import mongoose from 'mongoose';
import { Schema, model, type Model } from 'mongoose';
import type { Types } from 'mongoose';

export const organizationRoles = ['owner', 'admin', 'operations_manager', 'dispatcher', 'viewer'] as const;
export type OrganizationRole = typeof organizationRoles[number];

export interface MembershipDocument {
  userId: Types.ObjectId;
  organizationId: Types.ObjectId;
  role: OrganizationRole;
  status: 'invited' | 'active' | 'suspended';
}

const membershipSchema = new Schema<MembershipDocument>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
  role: { type: String, enum: organizationRoles, required: true },
  status: { type: String, enum: ['invited', 'active', 'suspended'], default: 'active', required: true },
}, { timestamps: true, versionKey: false });

membershipSchema.index({ organizationId: 1, userId: 1 }, { unique: true });
membershipSchema.index({ userId: 1, status: 1 });
export const Membership: Model<MembershipDocument> = (mongoose.models.Membership as Model<MembershipDocument> | undefined) ?? model<MembershipDocument>('Membership', membershipSchema);
