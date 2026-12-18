import { describe, expect, it } from 'vitest';
import { hasOrganizationPermission } from '../src/middleware/organization-access.js';

describe('organization role permissions', () => {
  it('grants owners organization and membership administration', () => {
    expect(hasOrganizationPermission('owner', 'organization:manage')).toBe(true);
    expect(hasOrganizationPermission('owner', 'members:manage')).toBe(true);
  });

  it('keeps viewer access read-only and narrow', () => {
    expect(hasOrganizationPermission('viewer', 'organization:read')).toBe(true);
    expect(hasOrganizationPermission('viewer', 'members:read')).toBe(false);
    expect(hasOrganizationPermission('viewer', 'members:manage')).toBe(false);
  });

  it('enforces the cargo read and write matrix across all five roles', () => {
    for (const role of ['owner', 'admin', 'operations_manager', 'dispatcher', 'viewer']) {
      expect(hasOrganizationPermission(role, 'cargo:read')).toBe(true);
    }
    for (const role of ['owner', 'admin', 'operations_manager']) {
      expect(hasOrganizationPermission(role, 'cargo:manage')).toBe(true);
    }
    for (const role of ['dispatcher', 'viewer']) {
      expect(hasOrganizationPermission(role, 'cargo:manage')).toBe(false);
    }
  });

  it('rejects unknown roles and unregistered permissions', () => {
    expect(hasOrganizationPermission('superuser', 'members:manage')).toBe(false);
    expect(hasOrganizationPermission('dispatcher', 'billing:manage')).toBe(false);
  });
});
