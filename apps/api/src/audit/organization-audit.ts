import type { Request } from 'express';
import { Types } from 'mongoose';
import { OrganizationAuditEvent, type OrganizationAuditEventDocument } from '../models/OrganizationAuditEvent.js';

type AuditAction = OrganizationAuditEventDocument['action'];
type AuditTarget = OrganizationAuditEventDocument['targetType'];

export async function recordOrganizationAudit(
  req: Request,
  input: { organizationId: string; actorId: string; action: AuditAction; targetType: AuditTarget; targetId: string; metadata?: Record<string, string | number | boolean | null> },
): Promise<void> {
  await OrganizationAuditEvent.create({
    organizationId: new Types.ObjectId(input.organizationId),
    actorId: new Types.ObjectId(input.actorId),
    action: input.action,
    targetType: input.targetType,
    targetId: new Types.ObjectId(input.targetId),
    metadata: input.metadata ?? {},
    requestId: req.id,
    occurredAt: new Date(),
  });
}
