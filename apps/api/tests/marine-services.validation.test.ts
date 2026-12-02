import {describe,expect,it} from 'vitest';
import {MarineServiceOrder} from '../src/models/MarineServiceOrder.js';
import {MarineServiceEvent} from '../src/models/MarineServiceEvent.js';
const org='507f1f77bcf86cd799439011';const call='507f1f77bcf86cd799439012';const user='507f1f77bcf86cd799439013';const order='507f1f77bcf86cd799439014';
describe('marine service coordination schemas',()=>{
 it('validates tenant-scoped service orders and allowed service/status values',()=>{
  const good=new MarineServiceOrder({organizationId:org,vesselCallId:call,reference:'SRV-001',serviceType:'pilotage',provider:'Harbour Pilotage Ltd',scheduledStart:new Date('2027-01-01T01:00:00Z'),scheduledEnd:new Date('2027-01-01T02:00:00Z'),status:'requested',requestedBy:user});
  expect(good.validateSync()).toBeUndefined();
  const bad=new MarineServiceOrder({organizationId:org,vesselCallId:call,reference:'x',serviceType:'teleport',provider:'x',status:'unknown'});
  expect(bad.validateSync()).toBeDefined();
 });
 it('requires actor and valid status on every service event',()=>{
  const good=new MarineServiceEvent({organizationId:org,orderId:order,toStatus:'confirmed',occurredAt:new Date(),actorId:user});
  expect(good.validateSync()).toBeUndefined();
  const bad=new MarineServiceEvent({organizationId:org,orderId:order,toStatus:'deleted'});
  expect(bad.validateSync()).toBeDefined();
 });
 it('defines tenant-unique order references and chronological event indexes',()=>{
  expect(MarineServiceOrder.schema.indexes().map(([keys])=>keys)).toContainEqual({organizationId:1,reference:1});
  expect(MarineServiceOrder.schema.indexes().map(([keys])=>keys)).toContainEqual({organizationId:1,vesselCallId:1,scheduledStart:1});
  expect(MarineServiceEvent.schema.indexes().map(([keys])=>keys)).toContainEqual({organizationId:1,orderId:1,occurredAt:1});
 });
});
