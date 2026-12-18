import { Router } from 'express';
import { isValidObjectId } from 'mongoose';
import { z } from 'zod';
import { authenticate } from '../middleware/authenticate.js';
import { requireOrganizationMembership, requirePermission } from '../middleware/organization-access.js';
import { OrganizationAuditEvent, organizationAuditActions } from '../models/OrganizationAuditEvent.js';
import { AppError } from '../utils/AppError.js';

export const organizationAuditRouter = Router();
organizationAuditRouter.use(authenticate);
organizationAuditRouter.use('/:organizationId', requireOrganizationMembership, requirePermission('audit:read'));

const querySchema = z.object({
  action: z.enum(organizationAuditActions).optional(),
  actorId: z.string().refine(isValidObjectId).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
}).strict();

organizationAuditRouter.get('/:organizationId/audit-events', async (req, res, next) => {
  try {
    const query = querySchema.parse(req.query);
    if (query.from && query.to && query.from > query.to) {
      throw new AppError(400, 'INVALID_AUDIT_RANGE', 'The audit start date must be before the end date');
    }
    const filter: Record<string, unknown> = { organizationId: req.organization!.id };
    if (query.action) filter.action = query.action;
    if (query.actorId) filter.actorId = query.actorId;
    if (query.from || query.to) filter.occurredAt = { ...(query.from ? { $gte: query.from } : {}), ...(query.to ? { $lte: query.to } : {}) };
    const [items, total] = await Promise.all([
      OrganizationAuditEvent.find(filter).sort({ occurredAt: -1, _id: -1 }).skip((query.page - 1) * query.limit).limit(query.limit)
        .populate({ path: 'actorId', select: 'displayName email' }).lean(),
      OrganizationAuditEvent.countDocuments(filter),
    ]);
    res.json({ data: { items, pagination: { page: query.page, limit: query.limit, total, pages: Math.ceil(total / query.limit) } } });
  } catch (error) { next(error); }
});
