import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import { app } from '../src/app.js';
import { env } from '../src/config/env.js';
import { Organization } from '../src/models/Organization.js';
import { OrganizationAuditEvent } from '../src/models/OrganizationAuditEvent.js';
import { User } from '../src/models/User.js';
import { Membership } from '../src/models/Membership.js';
import { RefreshSession } from '../src/models/RefreshSession.js';

const password = 'PortIQ-Audit-Integration-Password-2026';
async function register(email: string) {
  const response = await request(app).post('/api/v1/auth/register').send({ email, displayName: email.split('@')[0], password });
  expect(response.status).toBe(201);
  return { token: response.body.data.accessToken as string, userId: String(response.body.data.user.id) };
}
const headers = (token: string) => ({ Authorization: `Bearer ${token}` });

beforeAll(async () => {
  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  await Promise.all([User.init(), Organization.init(), Membership.init(), RefreshSession.init(), OrganizationAuditEvent.init()]);
});
beforeEach(async () => {
  await mongoose.connection.dropDatabase();
  await Promise.all([User.syncIndexes(), Organization.syncIndexes(), Membership.syncIndexes(), RefreshSession.syncIndexes(), OrganizationAuditEvent.syncIndexes()]);
});
afterAll(async () => { await mongoose.disconnect(); });

describe('M25 organization audit trail and governance', () => {
  it('records actor-attributed organization and membership events and restricts audit visibility', async () => {
    const owner = await register('m25-owner@example.test');
    const admin = await register('m25-admin@example.test');
    const manager = await register('m25-manager@example.test');
    const invitee = await register('m25-invitee@example.test');
    const outsider = await register('m25-outsider@example.test');

    const created = await request(app).post('/api/v1/organizations').set(headers(owner.token)).send({ name: 'M25 Governance', slug: 'm25-governance' });
    expect(created.status).toBe(201);
    const organizationId = String(created.body.data.organization.id);
    const orgObjectId = new mongoose.Types.ObjectId(organizationId);
    await Membership.create([
      { userId: new mongoose.Types.ObjectId(admin.userId), organizationId: orgObjectId, role: 'admin', status: 'active' },
      { userId: new mongoose.Types.ObjectId(manager.userId), organizationId: orgObjectId, role: 'operations_manager', status: 'active' },
    ]);
    const base = `/api/v1/organizations/${organizationId}`;

    const invited = await request(app).post(base + '/invitations').set(headers(owner.token)).send({ email: 'm25-invitee@example.test', role: 'viewer' });
    expect(invited.status).toBe(201);
    const membershipId = String(invited.body.data.invitation.membershipId);
    const accepted = await request(app).post(base + '/invitations/accept').set(headers(invitee.token)).send({});
    expect(accepted.status).toBe(200);

    const changed = await request(app).patch(base + '/members/' + membershipId).set(headers(owner.token)).send({ role: 'dispatcher' });
    expect(changed.status).toBe(200);
    const suspended = await request(app).delete(base + '/members/' + membershipId).set(headers(owner.token));
    expect(suspended.status).toBe(204);

    const ownerFeed = await request(app).get(base + '/audit-events?limit=100').set(headers(owner.token));
    expect(ownerFeed.status).toBe(200);
    const actions = ownerFeed.body.data.items.map((event: { action: string }) => event.action);
    expect(actions).toEqual(expect.arrayContaining([
      'organization.created', 'member.invited', 'member.invitation_accepted', 'member.role_changed', 'member.suspended',
    ]));
    expect(ownerFeed.body.data.items.every((event: { actorId: unknown }) => Boolean(event.actorId))).toBe(true);
    expect(ownerFeed.body.data.items.find((event: { action: string }) => event.action === 'member.role_changed').metadata)
      .toMatchObject({ previousRole: 'viewer', newRole: 'dispatcher' });

    expect((await request(app).get(base + '/audit-events').set(headers(admin.token))).status).toBe(200);
    expect((await request(app).get(base + '/audit-events').set(headers(manager.token))).status).toBe(403);
    expect((await request(app).get(base + '/audit-events').set(headers(outsider.token))).status).toBe(404);
    expect((await request(app).get(base + '/audit-events?actorId=invalid').set(headers(owner.token))).status).toBe(400);

    const event = await OrganizationAuditEvent.findOne({ organizationId: orgObjectId });
    expect(event).not.toBeNull();
    await expect(OrganizationAuditEvent.updateOne({ _id: event!._id }, { $set: { action: 'member.suspended' } })).rejects.toThrow('append-only');
    await expect(OrganizationAuditEvent.deleteOne({ _id: event!._id })).rejects.toThrow('append-only');
    expect(await OrganizationAuditEvent.countDocuments({ organizationId: orgObjectId })).toBeGreaterThanOrEqual(5);
  });
});
