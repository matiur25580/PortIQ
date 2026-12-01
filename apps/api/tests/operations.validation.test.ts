import { describe, expect, it } from 'vitest';
import { VesselCall } from '../src/models/VesselCall.js';
import { Container } from '../src/models/Container.js';
import { YardSlot } from '../src/models/YardSlot.js';
import { GateEvent } from '../src/models/GateEvent.js';

const organizationId='507f1f77bcf86cd799439011';
const vesselId='507f1f77bcf86cd799439012';
const portId='507f1f77bcf86cd799439013';
const terminalId='507f1f77bcf86cd799439014';
const berthId='507f1f77bcf86cd799439015';
const containerId='507f1f77bcf86cd799439016';

describe('vessel calls and yard operations schemas',()=>{
 it('validates vessel-call identity, references and lifecycle status',()=>{
  const valid=new VesselCall({organizationId,vesselId,portId,terminalId,berthId,reference:'CALL-001',eta:new Date('2027-01-01T00:00:00Z'),etd:new Date('2027-01-02T00:00:00Z'),status:'scheduled'});
  expect(valid.validateSync()).toBeUndefined();
  const invalid=new VesselCall({organizationId,reference:'x',status:'unknown'});
  expect(invalid.validateSync()).toBeDefined();
 });
 it('requires a valid ISO container number and bounded weight',()=>{
  const valid=new Container({organizationId,number:'MSCU1234567',isoType:'22G1',grossWeightKg:18000});
  expect(valid.validateSync()).toBeUndefined();
  const invalid=new Container({organizationId,number:'bad',isoType:'x',grossWeightKg:200000});
  expect(invalid.validateSync()).toBeDefined();
 });
 it('validates tenant-scoped yard slot capacity',()=>{
  const valid=new YardSlot({organizationId,portId,terminalId,code:'A-01',zone:'A',capacity:20});
  expect(valid.validateSync()).toBeUndefined();
  const invalid=new YardSlot({organizationId,portId,terminalId,code:'A-02',zone:'A',capacity:0});
  expect(invalid.validateSync()).toBeDefined();
 });
 it('records immutable-style gate movement facts with actor identity',()=>{
  const valid=new GateEvent({organizationId,containerId,direction:'in',occurredAt:new Date(),recordedBy:vesselId});
  expect(valid.validateSync()).toBeUndefined();
  const invalid=new GateEvent({organizationId,containerId,direction:'sideways'});
  expect(invalid.validateSync()).toBeDefined();
 });
 it('defines tenant-scoped unique call references and container numbers',()=>{
  expect(VesselCall.schema.indexes().map(([keys])=>keys)).toContainEqual({organizationId:1,reference:1});
  expect(Container.schema.indexes().map(([keys])=>keys)).toContainEqual({organizationId:1,number:1});
  expect(YardSlot.schema.indexes().map(([keys])=>keys)).toContainEqual({organizationId:1,terminalId:1,code:1});
 });
});
