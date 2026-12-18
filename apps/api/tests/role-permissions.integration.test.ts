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
import {CargoException} from '../src/models/CargoException.js';
import {CargoExceptionEvent} from '../src/models/CargoExceptionEvent.js';

const password='PortIQ-Integration-Password-2026';
async function register(email:string){
 const response=await request(app).post('/api/v1/auth/register').send({email,displayName:email.split('@')[0],password});
 expect(response.status).toBe(201);
 return {token:response.body.data.accessToken as string,userId:String(response.body.data.user.id)};
}
const headers=(token:string)=>({Authorization:`Bearer ${token}`});
beforeAll(async()=>{
 await mongoose.connect(env.MONGODB_URI,{serverSelectionTimeoutMS:10000});
 await Promise.all([User.init(),Organization.init(),Membership.init(),RefreshSession.init(),CargoManifest.init(),CargoException.init(),CargoExceptionEvent.init()]);
});
beforeEach(async()=>{
 await mongoose.connection.dropDatabase();
 await Promise.all([User.syncIndexes(),Organization.syncIndexes(),Membership.syncIndexes(),RefreshSession.syncIndexes(),CargoManifest.syncIndexes(),CargoException.syncIndexes(),CargoExceptionEvent.syncIndexes()]);
});
afterAll(async()=>{await mongoose.disconnect();});

describe('M23 organization role and separation-of-duties matrix',()=>{
 it('enforces the five-role matrix for member administration and cargo workflows',async()=>{
  const owner=await register('m23-owner@example.test');
  const admin=await register('m23-admin@example.test');
  const operations=await register('m23-operations@example.test');
  const dispatcher=await register('m23-dispatcher@example.test');
  const viewer=await register('m23-viewer@example.test');
  await register('m23-owner-invite@example.test');
  await register('m23-admin-invite@example.test');
  const organizationResponse=await request(app).post('/api/v1/organizations').set(headers(owner.token)).send({name:'M23 Role Matrix',slug:'m23-role-matrix'});
  expect(organizationResponse.status).toBe(201);
  const organizationId=String(organizationResponse.body.data.organization.id);
  const orgObjectId=new mongoose.Types.ObjectId(organizationId);
  await Membership.create([
   {userId:new mongoose.Types.ObjectId(admin.userId),organizationId:orgObjectId,role:'admin',status:'active'},
   {userId:new mongoose.Types.ObjectId(operations.userId),organizationId:orgObjectId,role:'operations_manager',status:'active'},
   {userId:new mongoose.Types.ObjectId(dispatcher.userId),organizationId:orgObjectId,role:'dispatcher',status:'active'},
   {userId:new mongoose.Types.ObjectId(viewer.userId),organizationId:orgObjectId,role:'viewer',status:'active'},
  ]);
  const base=`/api/v1/cargo/${organizationId}`;
  const orgBase=`/api/v1/organizations/${organizationId}`;

  for(const member of [owner,admin,operations]){
   expect((await request(app).get(orgBase+'/members').set(headers(member.token))).status).toBe(200);
  }
  for(const member of [dispatcher,viewer]){
   expect((await request(app).get(orgBase+'/members').set(headers(member.token))).status).toBe(403);
  }

  expect((await request(app).post(orgBase+'/invitations').set(headers(owner.token)).send({email:'m23-owner-invite@example.test',role:'viewer'})).status).toBe(201);
  expect((await request(app).post(orgBase+'/invitations').set(headers(admin.token)).send({email:'m23-admin-invite@example.test',role:'dispatcher'})).status).toBe(201);
  const adminRoleInvite=await request(app).post(orgBase+'/invitations').set(headers(admin.token)).send({email:'m23-owner-invite@example.test',role:'admin'});
  expect(adminRoleInvite.status).toBe(403);
  expect(adminRoleInvite.body.error?.code).toBe('FORBIDDEN');
  for(const member of [operations,dispatcher,viewer]){
   const denied=await request(app).post(orgBase+'/invitations').set(headers(member.token)).send({email:'m23-owner-invite@example.test',role:'viewer'});
   expect(denied.status).toBe(403);
  }

  const manifest=await request(app).post(base+'/manifests').set(headers(owner.token)).send({
   reference:'M23-ROLE-MANIFEST',shipper:'Northstar Exporters',consignee:'Harbour Importers',
   origin:'Port Alpha',destination:'Port Beta',cargoDescription:'Packaged industrial components',
   packageCount:12,grossWeightKg:1200,containerIds:[],
  });
  expect(manifest.status).toBe(201);
  const manifestId=String(manifest.body.data.item._id);
  for(const member of [owner,admin,operations,dispatcher,viewer]){
   expect((await request(app).get(base+'/manifests').set(headers(member.token))).status).toBe(200);
  }
  expect((await request(app).post(base+'/manifests').set(headers(operations.token)).send({
   reference:'M23-OPS-MANIFEST',shipper:'Northstar Exporters',consignee:'Harbour Importers',
   origin:'Port Alpha',destination:'Port Beta',cargoDescription:'Operations manager cargo record',
   packageCount:2,grossWeightKg:200,containerIds:[],
  })).status).toBe(201);
  for(const member of [dispatcher,viewer]){
   expect((await request(app).post(base+'/manifests').set(headers(member.token)).send({
    reference:`M23-DENIED-${member.userId.slice(-5)}`,shipper:'Northstar Exporters',consignee:'Harbour Importers',
    origin:'Port Alpha',destination:'Port Beta',cargoDescription:'Should not be created',
    packageCount:1,grossWeightKg:10,containerIds:[],
   })).status).toBe(403);
  }

  const exceptionPayload={manifestId,reference:'M23-EXCEPTION-001',category:'damage',severity:'high',
   description:'Outer packaging was visibly damaged during discharge.',
   requestedAction:'Inspect contents and record the corrective response.'};
  const created=await request(app).post(base+'/exceptions').set(headers(operations.token)).send(exceptionPayload);
  expect(created.status).toBe(201);
  const exceptionId=String(created.body.data.item._id);
  const selfReview=await request(app).post(base+`/exceptions/${exceptionId}/decision`).set(headers(operations.token)).send({
   decision:'resolve',note:'Self review must be rejected by separation of duties.',
  });
  expect(selfReview.status).toBe(403);
  expect(selfReview.body.error?.code).toBe('SEPARATION_OF_DUTIES');
  const independentReview=await request(app).post(base+`/exceptions/${exceptionId}/decision`).set(headers(admin.token)).send({
   decision:'resolve',note:'Independent reviewer verified the corrective evidence and closed the exception.',
  });
  expect(independentReview.status).toBe(200);
  expect(independentReview.body.data.item.status).toBe('resolved');

  const second=await request(app).post(base+'/exceptions').set(headers(operations.token)).send({...exceptionPayload,reference:'M23-EXCEPTION-002'});
  expect(second.status).toBe(201);
  const secondId=String(second.body.data.item._id);
  for(const member of [dispatcher,viewer]){
   const denied=await request(app).post(base+`/exceptions/${secondId}/decision`).set(headers(member.token)).send({
    decision:'resolve',note:'This role must not be allowed to approve exception cases.',
   });
   expect(denied.status).toBe(403);
  }
  expect(await CargoException.countDocuments({organizationId:orgObjectId,status:'submitted'})).toBe(1);
 });
});
