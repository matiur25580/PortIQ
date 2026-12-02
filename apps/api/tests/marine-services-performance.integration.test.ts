import {afterAll,beforeAll,beforeEach,describe,expect,it} from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import {SignJWT} from 'jose';
import {app} from '../src/app.js';
import {env} from '../src/config/env.js';
import {User} from '../src/models/User.js';
import {Organization} from '../src/models/Organization.js';
import {Membership} from '../src/models/Membership.js';
import {RefreshSession} from '../src/models/RefreshSession.js';
import {Port} from '../src/models/Port.js';
import {Terminal} from '../src/models/Terminal.js';
import {Berth} from '../src/models/Berth.js';
import {Vessel} from '../src/models/Vessel.js';
import {VesselCall} from '../src/models/VesselCall.js';
import {MarineServiceOrder} from '../src/models/MarineServiceOrder.js';
import {MarineServiceEvent} from '../src/models/MarineServiceEvent.js';

type Actor={organizationId:string;userId:string;token:string};
async function owner(email:string,slug:string):Promise<Actor>{
 const user=await User.create({email,displayName:'PortIQ Integration Owner',passwordHash:'integration-test-hash'});
 const organization=await Organization.create({name:slug,slug});
 await Membership.create({userId:user._id,organizationId:organization._id,role:'owner',status:'active'});
 const token=await new SignJWT({}).setProtectedHeader({alg:'HS256'}).setSubject(user.id).setIssuer('portiq-api').setAudience('portiq-web').setIssuedAt().setExpirationTime('10m').sign(new TextEncoder().encode(env.ACCESS_TOKEN_SECRET));
 return {organizationId:organization.id,userId:user.id,token};
}
const base=(actor:Actor)=>'/api/v1/marine-services/'+actor.organizationId;
const auth=(actor:Actor)=>({Authorization:'Bearer '+actor.token});
async function vesselCall(actor:Actor,reference:string,status:'berthed'|'departed',eta:Date,etd:Date,actualStart?:Date,actualEnd?:Date){
 const port=await Port.create({organizationId:actor.organizationId,code:'PORT-'+reference,name:'Integration Port',country:'India',timezone:'Asia/Kolkata',status:'active'});
 const terminal=await Terminal.create({organizationId:actor.organizationId,portId:port._id,code:'TERM-'+reference,name:'Container Terminal',terminalType:'container',status:'active'});
 const berth=await Berth.create({organizationId:actor.organizationId,portId:port._id,terminalId:terminal._id,code:'BERTH-'+reference,name:'Berth '+reference,lengthMeters:300,maxDraftMeters:14,status:'available'});
 const imo=reference==='CALL-A'?'IMO1234567':reference==='CALL-B'?'IMO1234568':'IMO1234569';
 const ship=await Vessel.create({organizationId:actor.organizationId,name:'Integration Vessel '+reference,imo,vesselType:'container',flag:'India',lengthMeters:220,beamMeters:32,maxDraftMeters:12,status:'active'});
 return VesselCall.create({organizationId:actor.organizationId,vesselId:ship._id,portId:port._id,terminalId:terminal._id,berthId:berth._id,reference,eta,etd,ata:actualStart,atd:actualEnd,status});
}
describe('marine service coordination and port performance MongoDB integration',()=>{
 beforeAll(async()=>{
  await mongoose.connect(process.env.MONGODB_URI||'mongodb://127.0.0.1:27017/portiq_test');
  await Promise.all([User.init(),Organization.init(),Membership.init(),RefreshSession.init(),Port.init(),Terminal.init(),Berth.init(),Vessel.init(),VesselCall.init(),MarineServiceOrder.init(),MarineServiceEvent.init()]);
 });
 beforeEach(async()=>{
  await Promise.all([MarineServiceEvent.deleteMany({}),MarineServiceOrder.deleteMany({}),VesselCall.deleteMany({}),Vessel.deleteMany({}),Berth.deleteMany({}),Terminal.deleteMany({}),Port.deleteMany({}),RefreshSession.deleteMany({}),Membership.deleteMany({}),Organization.deleteMany({}),User.deleteMany({})]);
 });
 afterAll(async()=>{await mongoose.disconnect();});

 it('enforces provider schedule conflicts, manager-only lifecycle transitions, event history and tenant-scoped performance aggregates',async()=>{
  const actor=await owner('port-owner@example.com','port-owner-org');
  const foreign=await owner('port-foreign@example.com','port-foreign-org');
  const now=Date.now();
  const activeCall=await vesselCall(actor,'CALL-A','berthed',new Date(now-4*3600000),new Date(now+8*3600000));
  const departedCall=await vesselCall(actor,'CALL-B','departed',new Date(now-8*3600000),new Date(now-2*3600000),new Date(now-7*3600000),new Date(now-3*3600000));

  const create=await request(app).post(base(actor)+'/orders').set(auth(actor)).send({vesselCallId:activeCall.id,reference:'PILOT-001',serviceType:'pilotage',provider:'Harbor Pilot Co',scheduledStart:new Date(now-3*3600000).toISOString(),scheduledEnd:new Date(now-2*3600000).toISOString()});
  expect(create.status).toBe(201);
  expect(create.body.data.item.status).toBe('requested');
  const conflict=await request(app).post(base(actor)+'/orders').set(auth(actor)).send({vesselCallId:activeCall.id,reference:'TUG-002',serviceType:'tug',provider:'Harbor Pilot Co',scheduledStart:new Date(now-2.5*3600000).toISOString(),scheduledEnd:new Date(now-1.5*3600000).toISOString()});
  expect(conflict.status).toBe(409);
  expect(conflict.body.error.code).toBe('PROVIDER_SCHEDULE_CONFLICT');

  const orderId=create.body.data.item._id;
  for(const status of ['confirmed','in_progress','completed']){
   const response=await request(app).patch(base(actor)+'/orders/'+orderId+'/status').set(auth(actor)).send({status});
   expect(response.status).toBe(200);
   expect(response.body.data.item.status).toBe(status);
  }
  const invalidTransition=await request(app).patch(base(actor)+'/orders/'+orderId+'/status').set(auth(actor)).send({status:'cancelled'});
  expect(invalidTransition.status).toBe(409);

  const events=await request(app).get(base(actor)+'/orders/'+orderId+'/events').set(auth(actor));
  expect(events.status).toBe(200);
  expect(events.body.data.items.map((e:{toStatus:string})=>e.toStatus)).toEqual(['requested','confirmed','in_progress','completed']);
  expect(events.body.data.items.every((e:{actorId:string})=>e.actorId===actor.userId)).toBe(true);

  const from=new Date(now-24*3600000).toISOString(),to=new Date(now+24*3600000).toISOString();
  const performance=await request(app).get('/api/v1/performance/'+actor.organizationId+'/overview').query({from,to}).set(auth(actor));
  expect(performance.status).toBe(200);
  expect(performance.body.data.vesselCalls).toMatchObject({total:2,departed:1,active:1,averageTurnaroundHours:4});
  expect(performance.body.data.marineServices).toMatchObject({total:1,completed:1,active:0,completionRate:100});
  expect(performance.body.data.marineServices.averageCompletionHours).toBeGreaterThan(0);
  expect(performance.body.data.marineServices.byType).toEqual([{_id:'pilotage',count:1,completed:1}]);

  const hidden=await request(app).get('/api/v1/performance/'+actor.organizationId+'/overview').set(auth(foreign));
  expect(hidden.status).toBe(404);
  const invalidRange=await request(app).get('/api/v1/performance/'+actor.organizationId+'/overview').query({from:to,to:from}).set(auth(actor));
  expect(invalidRange.status).toBe(400);
  const foreignOrders=await request(app).get(base(foreign)+'/orders').set(auth(actor));
  expect(foreignOrders.status).toBe(404);
  expect(await MarineServiceOrder.countDocuments({organizationId:actor.organizationId})).toBe(1);
  expect(await MarineServiceOrder.countDocuments({organizationId:foreign.organizationId})).toBe(0);
  expect(await VesselCall.countDocuments({organizationId:actor.organizationId})).toBe(2);
  expect(await VesselCall.countDocuments({organizationId:foreign.organizationId})).toBe(0);
  expect(departedCall.status).toBe('departed');
 });

 it('rejects unauthenticated access and out-of-window marine service requests',async()=>{
  const actor=await owner('port-guard@example.com','port-guard-org');
  const now=Date.now();
  const call=await vesselCall(actor,'CALL-C','berthed',new Date(now),new Date(now+4*3600000));
  const unauthenticated=await request(app).get(base(actor)+'/orders');
  expect(unauthenticated.status).toBe(401);
  const outside=await request(app).post(base(actor)+'/orders').set(auth(actor)).send({vesselCallId:call.id,reference:'OUTSIDE-01',serviceType:'tug',provider:'Tug Provider',scheduledStart:new Date(now-3600000).toISOString(),scheduledEnd:new Date(now+3600000).toISOString()});
  expect(outside.status).toBe(422);
  expect(outside.body.error.code).toBe('SERVICE_OUTSIDE_CALL_WINDOW');
 });
});
