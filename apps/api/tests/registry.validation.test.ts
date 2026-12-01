import { describe, expect, it } from 'vitest';
import { Port } from '../src/models/Port.js';
import { Terminal } from '../src/models/Terminal.js';
import { Berth } from '../src/models/Berth.js';
import { Vessel } from '../src/models/Vessel.js';

const organizationId = '507f1f77bcf86cd799439011';
const portId = '507f1f77bcf86cd799439012';
const terminalId = '507f1f77bcf86cd799439013';

describe('port and vessel registry schemas', () => {
 it('requires tenant identity and valid port code and UN/LOCODE', () => {
  const valid = new Port({ organizationId, code:'INMUM', name:'Mumbai Port', country:'India', unlocode:'INBOM', timezone:'Asia/Kolkata' });
  expect(valid.validateSync()).toBeUndefined();
  const invalid = new Port({ organizationId, code:'?', name:'X', country:'India', unlocode:'BAD', timezone:'UTC' });
  expect(invalid.validateSync()).toBeDefined();
 });
 it('requires terminal types and parent port references', () => {
  const valid = new Terminal({ organizationId, portId, code:'T1', name:'Container Terminal 1', terminalType:'container' });
  expect(valid.validateSync()).toBeUndefined();
  const invalid = new Terminal({ organizationId, portId, code:'T2', name:'Bulk Terminal', terminalType:'invalid' });
  expect(invalid.validateSync()).toBeDefined();
 });
 it('bounds berth dimensions and requires terminal linkage', () => {
  const valid = new Berth({ organizationId, portId, terminalId, code:'B1', name:'Berth 1', lengthMeters:320, maxDraftMeters:14.5 });
  expect(valid.validateSync()).toBeUndefined();
  const invalid = new Berth({ organizationId, portId, terminalId, code:'B2', name:'Berth 2', lengthMeters:5000, maxDraftMeters:60 });
  expect(invalid.validateSync()).toBeDefined();
 });
 it('validates IMO, MMSI and vessel dimensions', () => {
  const valid = new Vessel({ organizationId, name:'MV Example', imo:'IMO1234567', mmsi:'123456789', vesselType:'container', flag:'India', lengthMeters:280, beamMeters:40, maxDraftMeters:12 });
  expect(valid.validateSync()).toBeUndefined();
  const invalid = new Vessel({ organizationId, name:'Bad Vessel', imo:'123', vesselType:'other', flag:'X', lengthMeters:900, beamMeters:0, maxDraftMeters:50 });
  expect(invalid.validateSync()).toBeDefined();
 });
 it('defines compound tenant-scoped uniqueness indexes', () => {
  const indexes = [Port, Terminal, Berth, Vessel].flatMap(model => model.schema.indexes().map(([keys]) => keys));
  expect(indexes).toContainEqual({ organizationId:1, code:1 });
  expect(indexes).toContainEqual({ organizationId:1, imo:1 });
  expect(indexes).toContainEqual({ organizationId:1, terminalId:1, code:1 });
 });
});
