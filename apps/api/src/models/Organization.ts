import mongoose from 'mongoose';
import { Schema, model, type Model } from 'mongoose';

export interface OrganizationDocument {
  name: string;
  slug: string;
  status: 'active' | 'suspended';
}

const organizationSchema = new Schema<OrganizationDocument>({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
  slug: { type: String, required: true, trim: true, lowercase: true, unique: true, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/, maxlength: 80 },
  status: { type: String, enum: ['active', 'suspended'], default: 'active', required: true },
}, { timestamps: true, versionKey: false });

organizationSchema.index({ slug: 1 }, { unique: true });
export const Organization: Model<OrganizationDocument> = (mongoose.models.Organization as Model<OrganizationDocument> | undefined) ?? model<OrganizationDocument>('Organization', organizationSchema);
