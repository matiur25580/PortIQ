import { Router } from 'express';
import { isValidObjectId } from 'mongoose';
import { z } from 'zod';
import { authenticate } from '../middleware/authenticate.js';
import { requireOrganizationMembership, requirePermission } from '../middleware/organization-access.js';
import { Membership, organizationRoles } from '../models/Membership.js';
import { Organization } from '../models/Organization.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { recordOrganizationAudit } from '../audit/organization-audit.js';

export const organizationsRouter = Router();
organizationsRouter.use(authenticate);

const createOrganizationSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80),
});

organizationsRouter.post('/', async (req, res, next) => {
  try {
    const input = createOrganizationSchema.parse(req.body);
    const organization = await Organization.create(input);
    await Membership.create({ userId: req.auth!.userId, organizationId: organization._id, role: 'owner', status: 'active' });
    await recordOrganizationAudit(req, { organizationId: String(organization._id), actorId: req.auth!.userId, action: 'organization.created', targetType: 'organization', targetId: String(organization._id), metadata: { slug: organization.slug } });
    res.status(201).json({ data: { organization: { id: String(organization._id), name: organization.name, slug: organization.slug, status: organization.status }, role: 'owner' } });
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) {
      next(new AppError(409, 'ORGANIZATION_SLUG_IN_USE', 'Organization slug is already in use'));
      return;
    }
    next(error);
  }
});

organizationsRouter.get('/', async (req, res, next) => {
  try {
    const memberships = await Membership.find({ userId: req.auth!.userId, status: 'active' }).populate('organizationId');
    const data = memberships.flatMap((membership) => {
      const organization = membership.organizationId as unknown as { _id: unknown; name: string; slug: string; status: string } | null;
      return organization && organization.status === 'active'
        ? [{ id: String(organization._id), name: organization.name, slug: organization.slug, role: membership.role }]
        : [];
    });
    res.status(200).json({ data: { organizations: data } });
  } catch (error) { next(error); }
});

organizationsRouter.get('/invitations', async (req, res, next) => {
  try {
    const memberships = await Membership.find({ userId: req.auth!.userId, status: 'invited' })
      .populate({ path: 'organizationId', select: 'name slug status' })
      .sort({ createdAt: 1 });
    const invitations = memberships.flatMap((membership) => {
      const organization = membership.organizationId as unknown as { _id: unknown; name: string; slug: string; status: string } | null;
      return organization && organization.status === 'active'
        ? [{ membershipId: String(membership._id), organization: { id: String(organization._id), name: organization.name, slug: organization.slug }, role: membership.role }]
        : [];
    });
    res.status(200).json({ data: { invitations } });
  } catch (error) { next(error); }
});

organizationsRouter.get('/:organizationId', requireOrganizationMembership, requirePermission('organization:read'), async (req, res, next) => {
  try {
    const organization = await Organization.findById(req.organization!.id);
    if (!organization || organization.status !== 'active') throw new AppError(404, 'ORGANIZATION_NOT_FOUND', 'Organization not found');
    res.status(200).json({ data: { organization: { id: String(organization._id), name: organization.name, slug: organization.slug, status: organization.status }, role: req.organization!.role } });
  } catch (error) { next(error); }
});

organizationsRouter.get('/:organizationId/members', requireOrganizationMembership, requirePermission('members:read'), async (req, res, next) => {
  try {
    const memberships = await Membership.find({ organizationId: req.organization!.id, status: { $ne: 'suspended' } })
      .populate({ path: 'userId', select: 'email displayName status' }).sort({ createdAt: 1 });
    const members = memberships.flatMap((membership) => {
      const user = membership.userId as unknown as { _id: unknown; email: string; displayName: string; status: string } | null;
      return user ? [{ membershipId: String(membership._id), userId: String(user._id), email: user.email, displayName: user.displayName, role: membership.role, status: membership.status }] : [];
    });
    res.status(200).json({ data: { members } });
  } catch (error) { next(error); }
});

const updateMemberSchema = z.object({ role: z.enum(['admin', 'operations_manager', 'dispatcher', 'viewer']) });
organizationsRouter.patch('/:organizationId/members/:membershipId', requireOrganizationMembership, requirePermission('members:manage'), async (req, res, next) => {
  try {
    const membershipId = req.params.membershipId;
    if (typeof membershipId !== 'string' || !isValidObjectId(membershipId)) throw new AppError(404, 'MEMBER_NOT_FOUND', 'Member not found');
    const input = updateMemberSchema.parse(req.body);
    if (input.role === 'admin' && req.organization!.role !== 'owner') {
      throw new AppError(403, 'FORBIDDEN', 'Only an organization owner can assign the admin role');
    }
    const membership = await Membership.findOne({ _id: membershipId, organizationId: req.organization!.id, status: { $ne: 'suspended' } });
    if (!membership) throw new AppError(404, 'MEMBER_NOT_FOUND', 'Member not found');
    if (membership.status === 'active' && membership.role === 'owner') {
      if (req.organization!.role !== 'owner') throw new AppError(403, 'FORBIDDEN', 'Only an owner can change another owner membership');
      const ownerCount = await Membership.countDocuments({ organizationId: req.organization!.id, role: 'owner', status: 'active' });
      if (ownerCount <= 1) throw new AppError(409, 'LAST_OWNER_REQUIRED', 'An organization must retain at least one active owner');
    }
    const previousRole = membership.role;
    membership.role = input.role;
    await membership.save();
    await recordOrganizationAudit(req, { organizationId: req.organization!.id, actorId: req.auth!.userId, action: 'member.role_changed', targetType: 'membership', targetId: String(membership._id), metadata: { previousRole, newRole: membership.role } });
    res.status(200).json({ data: { membership: { id: String(membership._id), role: membership.role, status: membership.status } } });
  } catch (error) { next(error); }
});

organizationsRouter.delete('/:organizationId/members/:membershipId', requireOrganizationMembership, requirePermission('members:manage'), async (req, res, next) => {
  try {
    const membershipId = req.params.membershipId;
    if (typeof membershipId !== 'string' || !isValidObjectId(membershipId)) throw new AppError(404, 'MEMBER_NOT_FOUND', 'Member not found');
    const membership = await Membership.findOne({ _id: membershipId, organizationId: req.organization!.id, status: { $in: ['active', 'invited'] } });
    if (!membership) throw new AppError(404, 'MEMBER_NOT_FOUND', 'Member not found');
    if (membership.role === 'owner') {
      if (req.organization!.role !== 'owner') throw new AppError(403, 'FORBIDDEN', 'Only an owner can remove another owner');
      const ownerCount = await Membership.countDocuments({ organizationId: req.organization!.id, role: 'owner', status: 'active' });
      if (ownerCount <= 1) throw new AppError(409, 'LAST_OWNER_REQUIRED', 'An organization must retain at least one active owner');
    }
    const previousStatus = membership.status;
    membership.status = 'suspended';
    await membership.save();
    await recordOrganizationAudit(req, { organizationId: req.organization!.id, actorId: req.auth!.userId, action: previousStatus === 'invited' ? 'member.invitation_revoked' : 'member.suspended', targetType: 'membership', targetId: String(membership._id), metadata: { previousStatus, newStatus: membership.status, role: membership.role } });
    res.status(204).send();
  } catch (error) { next(error); }
});

const inviteSchema = z.object({ email: z.string().trim().email().max(254), role: z.enum(organizationRoles).refine((role) => role !== 'owner', 'Owner role cannot be assigned through invitation') });
organizationsRouter.post('/:organizationId/invitations', requireOrganizationMembership, requirePermission('members:manage'), async (req, res, next) => {
  try {
    const input = inviteSchema.parse(req.body);
    if (input.role === 'admin' && req.organization!.role !== 'owner') {
      throw new AppError(403, 'FORBIDDEN', 'Only an organization owner can invite an admin');
    }
    const user = await User.findOne({ email: input.email.toLowerCase(), status: 'active' });
    if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'An active PortIQ account with this email was not found');
    const existing = await Membership.findOne({ userId: user._id, organizationId: req.organization!.id });
    if (existing) {
      if (existing.status === 'active') throw new AppError(409, 'ALREADY_A_MEMBER', 'User is already an organization member');
      const previousStatus = existing.status;
      const previousRole = existing.role;
      existing.role = input.role;
      existing.status = 'invited';
      await existing.save();
      await recordOrganizationAudit(req, { organizationId: req.organization!.id, actorId: req.auth!.userId, action: 'member.invitation_resent', targetType: 'membership', targetId: String(existing._id), metadata: { previousStatus, previousRole, invitedRole: existing.role } });
      res.status(200).json({ data: { invitation: { membershipId: String(existing._id), email: user.email, role: existing.role, status: existing.status } } });
      return;
    }
    const membership = await Membership.create({ userId: user._id, organizationId: req.organization!.id, role: input.role, status: 'invited' });
    await recordOrganizationAudit(req, { organizationId: req.organization!.id, actorId: req.auth!.userId, action: 'member.invited', targetType: 'membership', targetId: String(membership._id), metadata: { invitedRole: membership.role } });
    res.status(201).json({ data: { invitation: { membershipId: String(membership._id), email: user.email, role: membership.role, status: membership.status } } });
  } catch (error) { next(error); }
});

organizationsRouter.post('/:organizationId/invitations/accept', async (req, res, next) => {
  try {
    const organizationId = req.params.organizationId;
    if (typeof organizationId !== 'string' || !isValidObjectId(organizationId)) throw new AppError(404, 'INVITATION_NOT_FOUND', 'Invitation not found');
    const accepted = await Membership.updateOne(
      { userId: req.auth!.userId, organizationId, status: 'invited' },
      { $set: { status: 'active' } },
    );
    if (accepted.modifiedCount !== 1) throw new AppError(404, 'INVITATION_NOT_FOUND', 'Invitation not found');
    const membership = await Membership.findOne({ userId: req.auth!.userId, organizationId, status: 'active' });
    if (!membership) throw new AppError(404, 'INVITATION_NOT_FOUND', 'Invitation not found');
    await recordOrganizationAudit(req, { organizationId, actorId: req.auth!.userId, action: 'member.invitation_accepted', targetType: 'membership', targetId: String(membership._id), metadata: { acceptedRole: membership.role } });
    res.status(200).json({ data: { membership: { organizationId: String(membership.organizationId), role: membership.role, status: membership.status } } });
  } catch (error) { next(error); }
});
