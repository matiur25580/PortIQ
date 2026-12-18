import {afterAll,beforeAll,beforeEach,describe,expect,it} from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import {app} from '../src/app.js';
import {env} from '../src/config/env.js';
import {Organization} from '../src/models/Organization.js';
import {User} from '../src/models/User.js';
import {Membership} from '../src/models/Membership.js';
import {RefreshSession} from '../src/models/RefreshSession.js';
import {CargoManifest} from '../src/models/CargoManifest.js';
import {CargoInspection} from '../src/models/CargoInspection.js';
import {CargoDocument} from '../src/models/CargoDocument.js';
import {CargoRelease} from '../src/models/CargoRelease.js';
import {CargoReleaseEvent} from '../src/models/CargoReleaseEvent.js';
import {CargoDelivery} from '../src/models/CargoDelivery.js';
import {CargoDeliveryEvent} from '../src/models/CargoDeliveryEvent.js';

const password='PortIQ-Integration-Password-2026';

async function register(email:string){
 const response=await request(app).post('/api/v1/auth/register').send({email,displayName:'PortIQ Delivery Reviewer',password});
 expect(response.status).toBe(201);
 return {token:response.body.data.accessToken as string,userId:String(response.body.data.user.id)};
}

async function createOrganization(token:string,name:string,slug:string){
 const response=await request(app).post('/api/v1/organizations').set('Authorization',`Bearer ${token}`).send({name,slug});
 expect(response.status).toBe(201);
 return response.body.data.organization.id as string;
}

beforeAll(async()=>{
 await mongoose.connect(env.MONGODB_URI,{serverSelectionTimeoutMS:10000});
 await Promise.all([User.init(),Organization.init(),Membership.init(),RefreshSession.init(),CargoManifest.init(),CargoInspection.init(),CargoDocument.init(),CargoRelease.init(),CargoReleaseEvent.init(),CargoDelivery.init(),CargoDeliveryEvent.init()]);
});

beforeEach(async()=>{
 await mongoose.connection.dropDatabase();
 await Promise.all([User.syncIndexes(),Organization.syncIndexes(),Membership.syncIndexes(),RefreshSession.syncIndexes(),CargoManifest.syncIndexes(),CargoInspection.syncIndexes(),CargoDocument.syncIndexes(),CargoRelease.syncIndexes(),CargoReleaseEvent.syncIndexes(),CargoDelivery.syncIndexes(),CargoDeliveryEvent.syncIndexes()]);
});

afterAll(async()=>{await mongoose.disconnect();});

describe('PortIQ M15 concurrent cargo delivery review integrity',()=>{
 it('allows exactly one concurrent reviewer to commit and keeps the winning event tenant-scoped',async()=>{
  const owner=await register('portiq-m15-owner@example.test');
  const reviewerA=await register('portiq-m15-reviewer-a@example.test');
  const reviewerB=await register('portiq-m15-reviewer-b@example.test');
  const dispatcher=await register('portiq-m23-delivery-dispatcher@example.test');
  const viewer=await register('portiq-m23-delivery-viewer@example.test');
  const outsider=await register('portiq-m15-outsider@example.test');
  const organizationId=await createOrganization(owner.token,'M15 Delivery Control','m15-delivery-control');
  const organization=new mongoose.Types.ObjectId(organizationId);
  await Membership.create([
   {userId:new mongoose.Types.ObjectId(reviewerA.userId),organizationId:organization,role:'operations_manager',status:'active'},
   {userId:new mongoose.Types.ObjectId(reviewerB.userId),organizationId:organization,role:'operations_manager',status:'active'},
   {userId:new mongoose.Types.ObjectId(dispatcher.userId),organizationId:organization,role:'dispatcher',status:'active'},
   {userId:new mongoose.Types.ObjectId(viewer.userId),organizationId:organization,role:'viewer',status:'active'},
  ]);

  const base=`/api/v1/cargo/${organizationId}`;
  const ownerHeaders={Authorization:`Bearer ${owner.token}`};
  const manifest=await request(app).post(base+'/manifests').set(ownerHeaders).send({
   reference:'M15-DELIVERY-MANIFEST',shipper:'Northstar Exporters',consignee:'Harbour Importers',
   origin:'Port Alpha',destination:'Port Beta',cargoDescription:'Packaged industrial components',
   packageCount:10,grossWeightKg:1200,containerIds:[],
  });
  expect(manifest.status).toBe(201);
  const manifestId=String(manifest.body.data.item._id);
  expect((await request(app).patch(base+`/manifests/${manifestId}/status`).set(ownerHeaders).send({status:'submitted'})).status).toBe(200);
  expect((await request(app).patch(base+`/manifests/${manifestId}/status`).set(ownerHeaders).send({status:'accepted'})).status).toBe(200);
  expect((await request(app).post(base+`/manifests/${manifestId}/inspections`).set(ownerHeaders).send({
   result:'pass',inspectionType:'Package integrity review',findings:'Packaging and seals passed inspection.',inspectedAt:'2027-11-20T02:00:00.000Z',
  })).status).toBe(201);
  for(const [documentType,letter] of [['packing_list','a'],['bill_of_lading','b']] as const){
   const document=await request(app).post(base+`/manifests/${manifestId}/documents`).set(ownerHeaders).send({
    documentType,fileName:`${documentType}.pdf`,mediaType:'application/pdf',sizeBytes:1024,
    sha256:letter.repeat(64),storageRef:`vault/m15/${documentType}`,
   });
   expect(document.status).toBe(201);
  }
  const release=await request(app).post(base+`/manifests/${manifestId}/release`).set(ownerHeaders).send({
   releaseReference:'M15-RELEASE-001',note:'Release approved after passing inspection and document verification.',
  });
  expect(release.status).toBe(201);

  const scheduled=await request(app).post(base+'/deliveries').set(ownerHeaders).send({
   manifestId,reference:'M15-DELIVERY-001',appointmentAt:'2027-11-20T10:00:00.000Z',
  });
  expect(scheduled.status).toBe(201);
  const deliveryId=String(scheduled.body.data.item._id);
  const handover=await request(app).post(base+`/deliveries/${deliveryId}/handover`).set(ownerHeaders).send({
   deliveredPackages:8,actualHandoverAt:'2027-11-20T09:30:00.000Z',
   recipientName:'Harbour Importers',recipientRole:'warehouse_manager',
   recipientReference:'M15-RECIPIENT-001',
  });
  expect(handover.status).toBe(201);
  expect(handover.body.data.item.status).toBe('under_review');
  expect(handover.body.data.item.version).toBe(2);

  const reviewPayload={
   decision:'accept',
   rationale:'Independent reviewer reconciled the partial package count against the signed terminal tally.',
   expectedVersion:2,
  };
  const selfReview=await request(app).patch(base+`/deliveries/${deliveryId}/review`).set(ownerHeaders).send(reviewPayload);
  expect(selfReview.status).toBe(403);
  for(const member of [dispatcher,viewer]){
   const denied=await request(app).patch(base+`/deliveries/${deliveryId}/review`).set({Authorization:`Bearer ${member.token}`}).send(reviewPayload);
   expect(denied.status).toBe(403);
  }
  const [reviewA,reviewB]=await Promise.all([
   request(app).patch(base+`/deliveries/${deliveryId}/review`).set({Authorization:`Bearer ${reviewerA.token}`}).send(reviewPayload),
   request(app).patch(base+`/deliveries/${deliveryId}/review`).set({Authorization:`Bearer ${reviewerB.token}`}).send(reviewPayload),
  ]);
  const responses=[reviewA,reviewB];
  expect(responses.filter(response=>response.status===200)).toHaveLength(1);
  expect(responses.filter(response=>response.status===409)).toHaveLength(1);

  const persisted=await CargoDelivery.findOne({_id:deliveryId,organizationId:organization}).lean();
  expect(persisted?.status).toBe('reconciled');
  expect(persisted?.version).toBe(3);
  expect([reviewerA.userId,reviewerB.userId]).toContain(String(persisted?.reviewedBy));
  expect(await CargoDeliveryEvent.countDocuments({organizationId:organization,deliveryId,version:3})).toBe(1);
  expect(await CargoDeliveryEvent.countDocuments({organizationId:organization,deliveryId})).toBe(3);

  const foreignDetail=await request(app).get(base+`/deliveries/${deliveryId}`).set({Authorization:`Bearer ${outsider.token}`});
  expect(foreignDetail.status).toBe(404);
  expect(await CargoDeliveryEvent.countDocuments({organizationId:{$ne:organization},deliveryId})).toBe(0);
 });
});
