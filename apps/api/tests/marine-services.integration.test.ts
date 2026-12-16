import {afterAll,beforeAll,beforeEach,describe,expect,it} from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import {app} from '../src/app.js';
import {env} from '../src/config/env.js';
import {Organization} from '../src/models/Organization.js';
import {User} from '../src/models/User.js';
import {Membership} from '../src/models/Membership.js';
import {RefreshSession} from '../src/models/RefreshSession.js';
import {VesselCall} from '../src/models/VesselCall.js';
import {MarineServiceOrder} from '../src/models/MarineServiceOrder.js';
import {MarineServiceEvent} from '../src/models/MarineServiceEvent.js';
import {CargoManifest} from '../src/models/CargoManifest.js';
import {CargoCheckpoint} from '../src/models/CargoCheckpoint.js';
import {CargoInspection} from '../src/models/CargoInspection.js';
import {CargoDocument} from '../src/models/CargoDocument.js';
import {Container} from '../src/models/Container.js';
import {CargoRelease} from '../src/models/CargoRelease.js';
import {CargoReleaseEvent} from '../src/models/CargoReleaseEvent.js';
import {CargoDelivery} from '../src/models/CargoDelivery.js';
import {CargoDeliveryEvent} from '../src/models/CargoDeliveryEvent.js';
import {withCargoDeliveryTransaction} from '../src/cargo-delivery-transaction.js';

const password='PortIQ-Integration-Password-2026';
async function register(email:string){
 const response=await request(app).post('/api/v1/auth/register').send({email,displayName:'PortIQ Integration Owner',password});
 expect(response.status).toBe(201);
 return response.body.data.accessToken as string;
}
async function createOrganization(token:string,name:string,slug:string){
 const response=await request(app).post('/api/v1/organizations').set('Authorization',`Bearer ${token}`).send({name,slug});
 expect(response.status).toBe(201);
 return response.body.data.organization.id as string;
}
beforeAll(async()=>{
 await mongoose.connect(env.MONGODB_URI,{serverSelectionTimeoutMS:10000});
 await Promise.all([User.init(),Organization.init(),Membership.init(),RefreshSession.init(),VesselCall.init(),MarineServiceOrder.init(),MarineServiceEvent.init(),CargoManifest.init(),CargoCheckpoint.init(),CargoInspection.init(),CargoDocument.init(),Container.init(),CargoRelease.init(),CargoReleaseEvent.init(),CargoDelivery.init(),CargoDeliveryEvent.init()]);
});
beforeEach(async()=>{
 await mongoose.connection.dropDatabase();
 await Promise.all([User.syncIndexes(),Organization.syncIndexes(),Membership.syncIndexes(),RefreshSession.syncIndexes(),VesselCall.syncIndexes(),MarineServiceOrder.syncIndexes(),MarineServiceEvent.syncIndexes(),CargoManifest.syncIndexes(),CargoCheckpoint.syncIndexes(),CargoInspection.syncIndexes(),CargoDocument.syncIndexes(),Container.syncIndexes(),CargoRelease.syncIndexes(),CargoReleaseEvent.syncIndexes(),CargoDelivery.syncIndexes(),CargoDeliveryEvent.syncIndexes()]);
});
afterAll(async()=>{await mongoose.disconnect();});

describe('PortIQ M7-M8 database integration',()=>{
 it('enforces provider scheduling, records immutable service history and scopes performance reporting by tenant',async()=>{
  const ownerToken=await register('portiq-owner@example.test');
  const outsiderToken=await register('portiq-outsider@example.test');
  const organizationId=await createOrganization(ownerToken,'Harbour Operations','harbour-operations');
  const organization=new mongoose.Types.ObjectId(organizationId);
  const now=new Date('2027-11-20T00:00:00.000Z');
  const activeCall=await VesselCall.create({organizationId:organization,vesselId:new mongoose.Types.ObjectId(),portId:new mongoose.Types.ObjectId(),terminalId:new mongoose.Types.ObjectId(),berthId:new mongoose.Types.ObjectId(),reference:'CALL-ACTIVE',eta:new Date('2027-11-20T01:00:00.000Z'),etd:new Date('2027-11-20T08:00:00.000Z'),status:'berthed'});
  await VesselCall.create({organizationId:organization,vesselId:new mongoose.Types.ObjectId(),portId:new mongoose.Types.ObjectId(),terminalId:new mongoose.Types.ObjectId(),berthId:new mongoose.Types.ObjectId(),reference:'CALL-DEPARTED',eta:new Date('2027-11-20T09:00:00.000Z'),etd:new Date('2027-11-20T12:00:00.000Z'),ata:new Date('2027-11-20T09:10:00.000Z'),atd:new Date('2027-11-20T12:10:00.000Z'),status:'departed'});
  const base=`/api/v1/marine-services/${organizationId}`;
  const create=await request(app).post(base+'/orders').set('Authorization',`Bearer ${ownerToken}`).send({vesselCallId:String(activeCall._id),reference:'PILOT-001',serviceType:'pilotage',provider:'Harbour Pilotage',scheduledStart:'2027-11-20T02:00:00.000Z',scheduledEnd:'2027-11-20T03:00:00.000Z'});
  expect(create.status).toBe(201);
  const orderId=create.body.data.item._id as string;
  const conflict=await request(app).post(base+'/orders').set('Authorization',`Bearer ${ownerToken}`).send({vesselCallId:String(activeCall._id),reference:'TUG-002',serviceType:'tug',provider:'Harbour Pilotage',scheduledStart:'2027-11-20T02:30:00.000Z',scheduledEnd:'2027-11-20T03:30:00.000Z'});
  expect(conflict.status).toBe(409);
  for(const status of ['confirmed','in_progress','completed']){
   const response=await request(app).patch(base+`/orders/${orderId}/status`).set('Authorization',`Bearer ${ownerToken}`).send({status,occurredAt:new Date(now.getTime()+({confirmed:2,in_progress:3,completed:4}[status as 'confirmed'|'in_progress'|'completed'])*3600000).toISOString()});
   expect(response.status).toBe(200);
  }
  const events=await request(app).get(base+`/orders/${orderId}/events`).set('Authorization',`Bearer ${ownerToken}`);
  expect(events.status).toBe(200);
  expect(events.body.data.items.map((event:{toStatus:string})=>event.toStatus)).toEqual(['requested','confirmed','in_progress','completed']);
  expect(await MarineServiceEvent.countDocuments({organizationId:organization,orderId})).toBe(4);
  const report=await request(app).get(`/api/v1/performance/${organizationId}/overview?from=2027-11-20T00:00:00.000Z&to=2027-11-21T00:00:00.000Z`).set('Authorization',`Bearer ${ownerToken}`);
  expect(report.status).toBe(200);
  expect(report.body.data.vesselCalls.total).toBe(2);
  expect(report.body.data.marineServices.total).toBe(1);
  expect(report.body.data.marineServices.completed).toBe(1);
  expect(report.body.data.marineServices.completionRate).toBe(100);
  expect((await request(app).get(base+'/orders').set('Authorization',`Bearer ${outsiderToken}`)).status).toBe(404);
  expect((await request(app).get(`/api/v1/performance/${organizationId}/overview`).set('Authorization',`Bearer ${outsiderToken}`)).status).toBe(404);
 });
 it('persists tenant-scoped cargo manifests, chronological checkpoints, inspections and evidence metadata',async()=>{
  const ownerToken=await register('portiq-cargo-owner@example.test');
  const outsiderToken=await register('portiq-cargo-outsider@example.test');
  const organizationId=await createOrganization(ownerToken,'Cargo Operations','cargo-operations');
  const outsiderOrganizationId=await createOrganization(outsiderToken,'Other Cargo Operations','other-cargo-operations');
  const organization=new mongoose.Types.ObjectId(organizationId);
  const outsiderOrganization=new mongoose.Types.ObjectId(outsiderOrganizationId);
  const vesselCall=await VesselCall.create({organizationId:organization,vesselId:new mongoose.Types.ObjectId(),portId:new mongoose.Types.ObjectId(),terminalId:new mongoose.Types.ObjectId(),berthId:new mongoose.Types.ObjectId(),reference:'CARGO-CALL-01',eta:new Date('2027-11-20T00:00:00.000Z'),etd:new Date('2027-11-20T12:00:00.000Z'),status:'berthed'});
  const container=await Container.create({organizationId:organization,number:'ABCD1234567',isoType:'22G1',grossWeightKg:18000,status:'full'});
  const foreignContainer=await Container.create({organizationId:outsiderOrganization,number:'EFGH7654321',isoType:'22G1',grossWeightKg:12000,status:'full'});
  const base=`/api/v1/cargo/${organizationId}`,headers={Authorization:`Bearer ${ownerToken}`};
  const payload={reference:'MANIFEST-001',vesselCallId:String(vesselCall._id),shipper:'Northstar Exporters',consignee:'Harbour Importers',origin:'Port Alpha',destination:'Port Beta',cargoDescription:'Temperature-controlled packaged food',packageCount:240,grossWeightKg:18000,containerIds:[String(container._id)]};
  const created=await request(app).post(base+'/manifests').set(headers).send(payload);
  expect(created.status).toBe(201);
  const manifestId=String(created.body.data.item._id);
  const foreignReference=await request(app).post(base+'/manifests').set(headers).send({...payload,reference:'MANIFEST-FOREIGN',containerIds:[String(foreignContainer._id)]});
  expect(foreignReference.status).toBe(404);
  expect(foreignReference.body.error.code).toBe('CONTAINER_NOT_FOUND');
  expect((await request(app).patch(base+`/manifests/${manifestId}/status`).set(headers).send({status:'accepted'})).status).toBe(409);
  expect((await request(app).patch(base+`/manifests/${manifestId}/status`).set(headers).send({status:'submitted'})).status).toBe(200);
  expect((await request(app).patch(base+`/manifests/${manifestId}/status`).set(headers).send({status:'accepted'})).status).toBe(200);
  const first=await request(app).post(base+`/manifests/${manifestId}/checkpoints`).set(headers).send({type:'loaded',location:'Berth A',occurredAt:'2027-11-20T02:00:00.000Z',notes:'Loading completed.'});
  expect(first.status).toBe(201);
  const outOfOrder=await request(app).post(base+`/manifests/${manifestId}/checkpoints`).set(headers).send({type:'inspected',location:'Gate 3',occurredAt:'2027-11-20T01:30:00.000Z'});
  expect(outOfOrder.status).toBe(422);
  expect(outOfOrder.body.error.code).toBe('CHECKPOINT_ORDER_INVALID');
  const second=await request(app).post(base+`/manifests/${manifestId}/checkpoints`).set(headers).send({type:'discharged',location:'Terminal B',occurredAt:'2027-11-20T04:00:00.000Z'});
  expect(second.status).toBe(201);
  const checkpoints=await request(app).get(base+`/manifests/${manifestId}/checkpoints`).set(headers);
  expect(checkpoints.status).toBe(200);
  expect(checkpoints.body.data.items.map((item:{type:string})=>item.type)).toEqual(['loaded','discharged']);
  const inspection=await request(app).post(base+`/manifests/${manifestId}/inspections`).set(headers).send({result:'conditional',inspectionType:'Seal and package check',findings:'Two package seals require secondary inspection.',inspectedAt:'2027-11-20T04:30:00.000Z'});
  expect(inspection.status).toBe(201);
  const document=await request(app).post(base+`/manifests/${manifestId}/documents`).set(headers).send({documentType:'packing_list',fileName:'packing-list.pdf',mediaType:'application/pdf',sizeBytes:4096,sha256:'c'.repeat(64),storageRef:'private-vault/portiq/manifest-001/packing-list'});
  expect(document.status).toBe(201);
  expect(document.body.data.item.sha256).toBe('c'.repeat(64));
  const overview=await request(app).get(base+'/overview').set(headers);
  expect(overview.status).toBe(200);
  expect(overview.body.data.manifestStatuses.find((x:{_id:string})=>x._id==='accepted')?.count).toBe(1);
  expect(overview.body.data.checkpointTypes.reduce((sum:number,x:{count:number})=>sum+x.count,0)).toBe(2);
  expect(overview.body.data.inspectionResults.find((x:{_id:string})=>x._id==='conditional')?.count).toBe(1);
  expect(overview.body.data.documentMetadataCount).toBe(1);
  expect((await request(app).get(base+'/manifests').set({Authorization:`Bearer ${outsiderToken}`})).status).toBe(404);
  expect((await request(app).get(base+'/overview').set({Authorization:`Bearer ${outsiderToken}`})).status).toBe(404);
  expect(await CargoManifest.countDocuments({organizationId:organization})).toBe(1);
  expect(await CargoCheckpoint.countDocuments({organizationId:organization,manifestId})).toBe(2);
  expect(await CargoInspection.countDocuments({organizationId:organization,manifestId})).toBe(1);
  expect(await CargoDocument.countDocuments({organizationId:organization,manifestId})).toBe(1);
 });

 it('authorizes cargo release only after accepted manifest, passing inspection and required document metadata',async()=>{
  const ownerToken=await register('portiq-release-owner@example.test');
  const outsiderToken=await register('portiq-release-outsider@example.test');
  const organizationId=await createOrganization(ownerToken,'Release Control','release-control');
  const base=`/api/v1/cargo/${organizationId}`,headers={Authorization:`Bearer ${ownerToken}`};
  const created=await request(app).post(base+'/manifests').set(headers).send({reference:'RELEASE-MANIFEST-01',shipper:'Export Company',consignee:'Import Company',origin:'Port Alpha',destination:'Port Beta',cargoDescription:'Packaged medical equipment',packageCount:12,grossWeightKg:2400,containerIds:[]});
  expect(created.status).toBe(201);
  const manifestId=String(created.body.data.item._id);
  expect((await request(app).patch(base+`/manifests/${manifestId}/status`).set(headers).send({status:'submitted'})).status).toBe(200);
  expect((await request(app).patch(base+`/manifests/${manifestId}/status`).set(headers).send({status:'accepted'})).status).toBe(200);
  const releasePath=base+`/manifests/${manifestId}/release`;
  const releaseBody={releaseReference:'REL-RELEASE-MANIFEST-01',note:'Release approved after required quality and document checks.'};
  const noInspection=await request(app).post(releasePath).set(headers).send(releaseBody);
  expect(noInspection.status).toBe(409);
  expect(noInspection.body.error.code).toBe('RELEASE_INSPECTION_REQUIRED');
  const failInspection=await request(app).post(base+`/manifests/${manifestId}/inspections`).set(headers).send({result:'fail',inspectionType:'Seal inspection',findings:'Seal mismatch requires investigation.',inspectedAt:'2027-11-20T01:00:00.000Z'});
  expect(failInspection.status).toBe(201);
  const failedGate=await request(app).post(releasePath).set(headers).send(releaseBody);
  expect(failedGate.status).toBe(409);
  const passInspection=await request(app).post(base+`/manifests/${manifestId}/inspections`).set(headers).send({result:'pass',inspectionType:'Re-inspection',findings:'Seal discrepancy resolved and rechecked.',inspectedAt:'2027-11-20T02:00:00.000Z'});
  expect(passInspection.status).toBe(201);
  const packing=await request(app).post(base+`/manifests/${manifestId}/documents`).set(headers).send({documentType:'packing_list',fileName:'packing-list.pdf',mediaType:'application/pdf',sizeBytes:2048,sha256:'d'.repeat(64),storageRef:'vault/portiq/release/packing-list'});
  expect(packing.status).toBe(201);
  const missingBill=await request(app).post(releasePath).set(headers).send(releaseBody);
  expect(missingBill.status).toBe(409);
  expect(missingBill.body.error.code).toBe('RELEASE_DOCUMENTS_INCOMPLETE');
  const bill=await request(app).post(base+`/manifests/${manifestId}/documents`).set(headers).send({documentType:'bill_of_lading',fileName:'bill-of-lading.pdf',mediaType:'application/pdf',sizeBytes:3072,sha256:'e'.repeat(64),storageRef:'vault/portiq/release/bill-of-lading'});
  expect(bill.status).toBe(201);
  const authorized=await request(app).post(releasePath).set(headers).send(releaseBody);
  expect(authorized.status).toBe(201);
  expect(authorized.body.data.release.status).toBe('authorized');
  expect(authorized.body.data.release.releaseReference).toBe('REL-RELEASE-MANIFEST-01');
  const duplicate=await request(app).post(releasePath).set(headers).send({...releaseBody,releaseReference:'REL-RELEASE-MANIFEST-02'});
  expect(duplicate.status).toBe(409);
  const details=await request(app).get(releasePath).set(headers);
  expect(details.status).toBe(200);
  expect(details.body.data.events.map((event:{action:string})=>event.action)).toEqual(['authorized']);
  const revoked=await request(app).post(releasePath+'/revoke').set(headers).send({reason:'Release withdrawn after a new carrier safety hold was recorded.'});
  expect(revoked.status).toBe(200);
  expect(revoked.body.data.release.status).toBe('revoked');
  expect(await CargoReleaseEvent.countDocuments({manifestId})).toBe(2);
  const outsider=await request(app).get(releasePath).set({Authorization:`Bearer ${outsiderToken}`});
  expect(outsider.status).toBe(404);
  expect(await CargoRelease.countDocuments({organizationId:organizationId,manifestId})).toBe(1);
 });
 it('atomically commits delivery transitions with audit events and rolls both back on event validation failure',async()=>{
  const organizationId=new mongoose.Types.ObjectId();
  const deliveryId=new mongoose.Types.ObjectId();
  const manifestId=new mongoose.Types.ObjectId();
  const releaseId=new mongoose.Types.ObjectId();
  const actorId=new mongoose.Types.ObjectId();
  const [delivery]=await CargoDelivery.create([{_id:deliveryId,organizationId,manifestId,releaseId,reference:'M14-ATOMIC-001',appointmentAt:new Date('2027-11-20T10:00:00.000Z'),expectedPackages:20,expectedRecipientName:'Harbour Importers',status:'scheduled',createdBy:actorId,version:1}]);
  await expect(withCargoDeliveryTransaction(async(session)=>{
   const updated=await CargoDelivery.findOneAndUpdate({_id:delivery._id,organizationId,status:'scheduled',version:1},{$set:{status:'handed_over',classification:'completed'},$inc:{version:1}},{new:true,session,runValidators:true});
   expect(updated).not.toBeNull();
   await CargoDeliveryEvent.create([{organizationId,deliveryId:delivery._id,actorId,action:'invalid_action' as never,note:'This invalid event must abort the transaction.',version:2}],{session});
  })).rejects.toThrow();
  const rolledBack=await CargoDelivery.findById(delivery._id).lean();
  expect(rolledBack?.status).toBe('scheduled');
  expect(rolledBack?.version).toBe(1);
  expect(await CargoDeliveryEvent.countDocuments({organizationId,deliveryId:delivery._id})).toBe(0);

  const committed=await withCargoDeliveryTransaction(async(session)=>{
   const updated=await CargoDelivery.findOneAndUpdate({_id:delivery._id,organizationId,status:'scheduled',version:1},{$set:{status:'handed_over',classification:'completed'},$inc:{version:1}},{new:true,session,runValidators:true});
   expect(updated).not.toBeNull();
   await CargoDeliveryEvent.create([{organizationId,deliveryId:delivery._id,actorId,action:'handed_over',note:'Delivery handover persisted atomically with its event.',version:2}],{session});
   return updated;
  });
  expect(committed?.version).toBe(2);
  expect((await CargoDelivery.findById(delivery._id).lean())?.status).toBe('handed_over');
  expect(await CargoDeliveryEvent.countDocuments({organizationId,deliveryId:delivery._id,version:2})).toBe(1);
 });


});
