import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import { app } from '../src/app.js';
import { env } from '../src/config/env.js';
import { Organization } from '../src/models/Organization.js';
import { User } from '../src/models/User.js';
import { Membership } from '../src/models/Membership.js';
import { RefreshSession } from '../src/models/RefreshSession.js';
import { CargoManifest } from '../src/models/CargoManifest.js';
import { CargoCheckpoint } from '../src/models/CargoCheckpoint.js';
import { CargoInspection } from '../src/models/CargoInspection.js';
import { CargoDocument } from '../src/models/CargoDocument.js';

const password = 'PortIQ-M5-Integration-Password-2026';

async function register(email: string) {
  const response = await request(app).post('/api/v1/auth/register').send({
    email,
    displayName: 'PortIQ Cargo Tenant Test',
    password,
  });
  expect(response.status).toBe(201);
  return {
    token: response.body.data.accessToken as string,
    userId: String(response.body.data.user.id),
  };
}

async function createOrganization(token: string, name: string, slug: string) {
  const response = await request(app)
    .post('/api/v1/organizations')
    .set('Authorization', `Bearer ${token}`)
    .send({ name, slug });
  expect(response.status).toBe(201);
  return String(response.body.data.organization.id);
}

async function createManifest(base: string, token: string, reference: string) {
  const response = await request(app)
    .post(base + '/manifests')
    .set('Authorization', `Bearer ${token}`)
    .send({
      reference,
      shipper: 'Northstar Exporters',
      consignee: 'Harbour Importers',
      origin: 'Port Alpha',
      destination: 'Port Beta',
      cargoDescription: 'Packaged industrial components',
      packageCount: 10,
      grossWeightKg: 1200,
      containerIds: [],
    });
  expect(response.status).toBe(201);
  return String(response.body.data.item._id);
}

beforeAll(async () => {
  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  await Promise.all([
    User.init(),
    Organization.init(),
    Membership.init(),
    RefreshSession.init(),
    CargoManifest.init(),
    CargoCheckpoint.init(),
    CargoInspection.init(),
    CargoDocument.init(),
  ]);
});

beforeEach(async () => {
  await mongoose.connection.dropDatabase();
  await Promise.all([
    User.syncIndexes(),
    Organization.syncIndexes(),
    Membership.syncIndexes(),
    RefreshSession.syncIndexes(),
    CargoManifest.syncIndexes(),
    CargoCheckpoint.syncIndexes(),
    CargoInspection.syncIndexes(),
    CargoDocument.syncIndexes(),
  ]);
});

afterAll(async () => {
  await mongoose.disconnect();
});

describe('PortIQ M5 cargo manifest tenant isolation', () => {
  it('isolates manifest lists, child records, status mutations and overview aggregates between organizations', async () => {
    const tenantAOwner = await register('portiq-m5-tenant-a@example.test');
    const tenantBOwner = await register('portiq-m5-tenant-b@example.test');
    const tenantAId = await createOrganization(tenantAOwner.token, 'M5 Tenant Alpha', 'm5-tenant-alpha');
    const tenantBId = await createOrganization(tenantBOwner.token, 'M5 Tenant Beta', 'm5-tenant-beta');

    // The same authenticated user belongs to both organizations. This proves that
    // authorization follows the active organization in the route, not user identity alone.
    await Membership.create({
      userId: new mongoose.Types.ObjectId(tenantAOwner.userId),
      organizationId: new mongoose.Types.ObjectId(tenantBId),
      role: 'operations_manager',
      status: 'active',
    });

    const baseA = `/api/v1/cargo/${tenantAId}`;
    const baseB = `/api/v1/cargo/${tenantBId}`;
    const tokenA = tenantAOwner.token;
    const tokenB = tenantBOwner.token;
    const manifestAId = await createManifest(baseA, tokenA, 'M5-TENANT-A-001');
    const manifestBId = await createManifest(baseB, tokenB, 'M5-TENANT-B-001');

    const tenantAList = await request(app).get(baseA + '/manifests').set('Authorization', `Bearer ${tokenA}`);
    const tenantBList = await request(app).get(baseB + '/manifests').set('Authorization', `Bearer ${tokenB}`);
    expect(tenantAList.status).toBe(200);
    expect(tenantAList.body.data.items.map((item: { reference: string }) => item.reference)).toEqual(['M5-TENANT-A-001']);
    expect(tenantBList.status).toBe(200);
    expect(tenantBList.body.data.items.map((item: { reference: string }) => item.reference)).toEqual(['M5-TENANT-B-001']);

    const foreignManifestPath = `/manifests/${manifestAId}`;
    const foreignReads = await Promise.all([
      request(app).get(baseB + foreignManifestPath + '/checkpoints').set('Authorization', `Bearer ${tokenA}`),
      request(app).get(baseB + foreignManifestPath + '/release').set('Authorization', `Bearer ${tokenA}`),
    ]);
    expect(foreignReads.map((response) => response.status)).toEqual([404, 404]);

    const foreignWrites = await Promise.all([
      request(app).patch(baseB + foreignManifestPath + '/status')
        .set('Authorization', `Bearer ${tokenA}`).send({ status: 'submitted' }),
      request(app).post(baseB + foreignManifestPath + '/checkpoints')
        .set('Authorization', `Bearer ${tokenA}`).send({
          type: 'received', location: 'Foreign terminal', occurredAt: '2026-11-20T10:00:00.000Z',
        }),
      request(app).post(baseB + foreignManifestPath + '/inspections')
        .set('Authorization', `Bearer ${tokenA}`).send({
          result: 'pass', inspectionType: 'Foreign inspection',
          findings: 'Must not be persisted for another tenant.',
          inspectedAt: '2026-11-20T10:00:00.000Z',
        }),
      request(app).post(baseB + foreignManifestPath + '/documents')
        .set('Authorization', `Bearer ${tokenA}`).send({
          documentType: 'packing_list', fileName: 'foreign.pdf', mediaType: 'application/pdf',
          sizeBytes: 1024, sha256: 'a'.repeat(64), storageRef: 'vault/foreign/tenant-a',
        }),
    ]);
    expect(foreignWrites.map((response) => response.status)).toEqual([404, 404, 404, 404]);

    const tenantAOverview = await request(app).get(baseA + '/overview').set('Authorization', `Bearer ${tokenA}`);
    const tenantBOverview = await request(app).get(baseB + '/overview').set('Authorization', `Bearer ${tokenB}`);
    expect(tenantAOverview.status).toBe(200);
    expect(tenantBOverview.status).toBe(200);
    expect(tenantAOverview.body.data.manifestStatuses).toEqual([{ _id: 'draft', count: 1, weightKg: 1200 }]);
    expect(tenantBOverview.body.data.manifestStatuses).toEqual([{ _id: 'draft', count: 1, weightKg: 1200 }]);
    expect(tenantAOverview.body.data.documentMetadataCount).toBe(0);
    expect(tenantBOverview.body.data.documentMetadataCount).toBe(0);

    expect(await CargoManifest.countDocuments({ organizationId: tenantAId })).toBe(1);
    expect(await CargoManifest.countDocuments({ organizationId: tenantBId })).toBe(1);
    expect(await CargoCheckpoint.countDocuments({ manifestId: manifestAId })).toBe(0);
    expect(await CargoInspection.countDocuments({ manifestId: manifestAId })).toBe(0);
    expect(await CargoDocument.countDocuments({ manifestId: manifestAId })).toBe(0);
    expect(await CargoManifest.exists({ _id: manifestBId, organizationId: tenantAId })).toBeNull();
  });
});
