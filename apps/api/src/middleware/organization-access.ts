import type { RequestHandler } from 'express';
import { isValidObjectId } from 'mongoose';
import { Membership, type OrganizationRole } from '../models/Membership.js';
import { Organization } from '../models/Organization.js';
import { AppError } from '../utils/AppError.js';

export const requireOrganizationMembership: RequestHandler = async (req, _res, next) => {
  try {
    if (!req.auth?.userId) throw new AppError(401, 'UNAUTHENTICATED', 'Authentication is required');
    const organizationId = req.params.organizationId;
    if (typeof organizationId !== 'string' || !isValidObjectId(organizationId)) throw new AppError(404, 'ORGANIZATION_NOT_FOUND', 'Organization not found');
    const membership = await Membership.findOne({
      userId: req.auth.userId,
      organizationId,
      status: 'active',
    });
    if (!membership) throw new AppError(404, 'ORGANIZATION_NOT_FOUND', 'Organization not found');
    const organization = await Organization.findOne({ _id: organizationId, status: 'active' }).select('_id');
    if (!organization) throw new AppError(404, 'ORGANIZATION_NOT_FOUND', 'Organization not found');
    req.organization = { id: String(membership.organizationId), role: membership.role };
    next();
  } catch (error) {
    next(error);
  }
};

const permissions: Record<OrganizationRole, string[]> = {
  owner: ['organization:read', 'organization:manage', 'members:read', 'members:manage', 'audit:read', 'cargo:read', 'cargo:manage'],
  admin: ['organization:read', 'members:read', 'members:manage', 'audit:read', 'cargo:read', 'cargo:manage'],
  operations_manager: ['organization:read', 'members:read', 'cargo:read', 'cargo:manage'],
  dispatcher: ['organization:read', 'cargo:read'],
  viewer: ['organization:read', 'cargo:read'],
};

export function hasOrganizationPermission(role: string, permission: string): boolean {
  return permissions[role as OrganizationRole]?.includes(permission) ?? false;
}

export function requirePermission(permission: string): RequestHandler {
  return (req, _res, next) => {
    const role = req.organization?.role as OrganizationRole | undefined;
    if (!role || !hasOrganizationPermission(role, permission)) {
      next(new AppError(403, 'FORBIDDEN', 'You do not have permission to perform this action'));
      return;
    }
    next();
  };
}
