import mongoose, { Schema, model, type Model, type Types } from 'mongoose';

export const organizationAuditActions = [
  'organization.created',
  'member.invited',
  'member.invitation_resent',
  'member.invitation_accepted',
  'member.role_changed',
  'member.suspended',
  'member.invitation_revoked',
  'cargo.exception_submitted',
  'cargo.exception_decision',
  'cargo.exception_resubmitted',
  'cargo.delivery_scheduled',
  'cargo.delivery_handover_recorded',
  'cargo.delivery_review_decided',
  'cargo.manifest_created',
  'cargo.manifest_status_changed',
  'cargo.checkpoint_recorded',
  'cargo.inspection_recorded',
  'cargo.document_metadata_added',
  'cargo.release_authorized',
  'cargo.release_revoked',
] as const;

export interface OrganizationAuditEventDocument {
  organizationId: Types.ObjectId;
  actorId: Types.ObjectId;
  action: typeof organizationAuditActions[number];
  targetType: 'organization' | 'membership' | 'cargo_exception' | 'cargo_delivery' | 'cargo_manifest';
  targetId: Types.ObjectId;
  metadata: Record<string, string | number | boolean | null>;
  requestId?: string;
  occurredAt: Date;
}

const auditSchema = new Schema<OrganizationAuditEventDocument>({
  organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, immutable: true, index: true },
  actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true, immutable: true, index: true },
  action: { type: String, enum: organizationAuditActions, required: true, immutable: true, index: true },
  targetType: { type: String, enum: ['organization', 'membership', 'cargo_exception', 'cargo_delivery', 'cargo_manifest'], required: true, immutable: true },
  targetId: { type: Schema.Types.ObjectId, required: true, immutable: true },
  metadata: { type: Schema.Types.Mixed, required: true, immutable: true, default: {} },
  requestId: { type: String, maxlength: 80, immutable: true },
  occurredAt: { type: Date, required: true, immutable: true, default: Date.now, index: true },
}, { versionKey: false, timestamps: false, strict: 'throw' });

auditSchema.index({ organizationId: 1, occurredAt: -1, _id: -1 });
auditSchema.index({ organizationId: 1, action: 1, occurredAt: -1 });
auditSchema.index({ organizationId: 1, actorId: 1, occurredAt: -1 });
auditSchema.pre('save', function () {
  if (!this.isNew) throw new Error('Organization audit events are append-only');
});
auditSchema.pre(['updateOne', 'updateMany', 'findOneAndUpdate', 'deleteOne', 'deleteMany', 'findOneAndDelete'], function () {
  throw new Error('Organization audit events are append-only');
});

export const OrganizationAuditEvent: Model<OrganizationAuditEventDocument> =
  (mongoose.models.OrganizationAuditEvent as Model<OrganizationAuditEventDocument> | undefined) ??
  model<OrganizationAuditEventDocument>('OrganizationAuditEvent', auditSchema);
