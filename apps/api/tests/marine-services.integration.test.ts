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
 await Promise.all([User.init(),Organization.init(),Membership.init(),RefreshSession.init(),VesselCall.init(),MarineServiceOrder.init(),MarineServiceEvent.init()]);
});
beforeEach(async()=>{
 await mongoose.connection.dropDatabase();
 await Promise.all([User.syncIndexes(),Organization.syncIndexes(),Membership.syncIndexes(),RefreshSession.syncIndexes(),VesselCall.syncIndexes(),MarineServiceOrder.syncIndexes(),MarineServiceEvent.syncIndexes()]);
});
afterAll(async()=>{await mongoose.disconnect();});

describe('PortIQ M7-M8 database integration',()=>{
 it('enforces provider scheduling, records immutable service history and scopes performance reporting by tenant',async()=>{
  const ownerToken=await register('portiq-owner@example.test');
  const outsiderToken=await register('portiq-outsider@example.test');
  const organizationId=await createOrganization(ownerToken,'Harbour Operations','harbour-operations');
  const organization=new mongoose.Types.ObjectId(organizationId);
  const userId=new mongoose.Types.ObjectId((await User.findOne({email:'portiq-owner@example.test'}).select('_id').lean())!._id);
  const now=new Date('2026-11-20T00:00:00.000Z');
  const activeCall=await VesselCall.create({organizationId:organization,vesselId:new mongoose.Types.ObjectId(),portId:new mongoose.Types.ObjectId(),terminalId:new mongoose.Types.ObjectId(),berthId:new mongoose.Types.ObjectId(),reference:'CALL-ACTIVE',eta:new Date('2026-11-20T01:00:00.000Z'),etd:new Date('2026-11-20T08:00:00.000Z'),status:'berthed'});
  await VesselCall.create({organizationId:organization,vesselId:new mongoose.Types.ObjectId(),portId:new mongoose.Types.ObjectId(),terminalId:new mongoose.Types.ObjectId(),berthId:new mongoose.Types.ObjectId(),reference:'CALL-DEPARTED',eta:new Date('2026-11-20T09:00:00.000Z'),etd:new Date('2026-11-20T12:00:00.000Z'),ata:new Date('2026-11-20T09:10:00.000Z'),atd:new Date('2026-11-20T12:10:00.000Z'),status:'departed'});
  const base=`/api/v1/marine-services/${organizationId}`;
  const create=await request(app).post(base+'/orders').set('Authorization',`Bearer ${ownerToken}`).send({vesselCallId:String(activeCall._id),reference:'PILOT-001',serviceType:'pilotage',provider:'Harbour Pilotage',scheduledStart:'2026-11-20T02:00:00.000Z',scheduledEnd:'2026-11-20T03:00:00.000Z'});
  expect(create.status).toBe(201);
  const orderId=create.body.data.item._id as string;
  const conflict=await request(app).post(base+'/orders').set('Authorization',`Bearer ${ownerToken}`).send({vesselCallId:String(activeCall._id),reference:'TUG-002',serviceType:'tug',provider:'Harbour Pilotage',scheduledStart:'2026-11-20T02:30:00.000Z',scheduledEnd:'2026-11-20T03:30:00.000Z'});
  expect(conflict.status).toBe(409);
  for(const status of ['confirmed','in_progress','completed']){
   const response=await request(app).patch(base+`/orders/${orderId}/status`).set('Authorization',`Bearer ${ownerToken}`).send({status,occurredAt:new Date(now.getTime()+({confirmed:2,in_progress:3,completed:4}[status as 'confirmed'|'in_progress'|'completed'])*3600000).toISOString()});
   expect(response.status).toBe(200);
  }
  const events=await request(app).get(base+`/orders/${orderId}/events`).set('Authorization',`Bearer ${ownerToken}`);
  expect(events.status).toBe(200);
  expect(events.body.data.items.map((event:{toStatus:string})=>event.toStatus)).toEqual(['requested','confirmed','in_progress','completed']);
  expect(await MarineServiceEvent.countDocuments({organizationId:organization,orderId})).toBe(4);
  const report=await request(app).get(`/api/v1/performance/${organizationId}/overview?from=2026-11-20T00:00:00.000Z&to=2026-11-21T00:00:00.000Z`).set('Authorization',`Bearer ${ownerToken}`);
  expect(report.status).toBe(200);
  expect(report.body.data.vesselCalls.total).toBe(2);
  expect(report.body.data.marineServices.total).toBe(1);
  expect(report.body.data.marineServices.completed).toBe(1);
  expect(report.body.data.marineServices.completionRate).toBe(100);
  expect((await request(app).get(base+'/orders').set('Authorization',`Bearer ${outsiderToken}`)).status).toBe(404);
  expect((await request(app).get(`/api/v1/performance/${organizationId}/overview`).set('Authorization',`Bearer ${outsiderToken}`)).status).toBe(404);
  expect(userId.toString()).toBeTruthy();
 });
});
