import {beforeEach,describe,expect,it,vi} from 'vitest';
import express from 'express';
import request from 'supertest';
import {errorHandler} from '../src/middleware/error-handler.js';
vi.mock('../src/middleware/authenticate.js',()=>({authenticate:(_req:unknown,_res:unknown,next:()=>void)=>next()}));
vi.mock('../src/middleware/organization-access.js',()=>({requireOrganizationMembership:(req:Record<string,unknown>,_res:unknown,next:()=>void)=>{req.organization={id:'507f1f77bcf86cd799439011',role:'owner'};next();}}));
vi.mock('../src/models/GateEvent.js',()=>({GateEvent:{aggregate:vi.fn()}}));
import {GateEvent} from '../src/models/GateEvent.js';
import {performanceRouter} from '../src/routes/performance.routes.js';

const app=express();app.use('/api/v1/performance',performanceRouter);app.use(errorHandler);
describe('container dwell intelligence',()=>{
 beforeEach(()=>vi.mocked(GateEvent.aggregate).mockReset());
 it('returns tenant-scoped current yard occupancy and aging bands',async()=>{
  vi.mocked(GateEvent.aggregate).mockResolvedValue([{
   summary:[{insideCount:3,averageDwellHours:31.5,maximumDwellHours:80,under24Hours:1,between24And72Hours:1,over72Hours:1}],
   byZone:[{terminalName:'North Terminal',terminalCode:'NTH',zone:'A',containerCount:3,averageDwellHours:31.5,over72Hours:1}],
   oldest:[{containerId:'507f1f77bcf86cd799439012',number:'MSCU1234567',isoType:'22G1',containerStatus:'full',terminalName:'North Terminal',terminalCode:'NTH',zone:'A',slotCode:'A-01',lastGateInAt:'2026-12-01T00:00:00.000Z',dwellHours:80}]
  }]);
  const response=await request(app).get('/api/v1/performance/507f1f77bcf86cd799439011/container-dwell?limit=10');
  expect(response.status).toBe(200);
  expect(response.body.data.thresholds).toEqual({warningHours:24,criticalHours:72});
  expect(response.body.data.summary.insideCount).toBe(3);
  expect(response.body.data.summary.over72Hours).toBe(1);
  expect(response.body.data.oldest[0].number).toBe('MSCU1234567');
  expect(GateEvent.aggregate).toHaveBeenCalledOnce();
  const pipeline=vi.mocked(GateEvent.aggregate).mock.calls[0]?.[0];
  expect(pipeline?.[0]).toMatchObject({$match:{organizationId:expect.anything()}});
 });
 it('rejects an invalid terminal filter before querying gate events',async()=>{
  const response=await request(app).get('/api/v1/performance/507f1f77bcf86cd799439011/container-dwell?terminalId=not-an-id');
  expect(response.status).toBe(400);
  expect(GateEvent.aggregate).not.toHaveBeenCalled();
 });
 it('bounds the oldest-container result limit',async()=>{
  const response=await request(app).get('/api/v1/performance/507f1f77bcf86cd799439011/container-dwell?limit=101');
  expect(response.status).toBe(400);
  expect(GateEvent.aggregate).not.toHaveBeenCalled();
 });
 it('returns an explicit empty state when no containers are currently inside',async()=>{
  vi.mocked(GateEvent.aggregate).mockResolvedValue([]);
  const response=await request(app).get('/api/v1/performance/507f1f77bcf86cd799439011/container-dwell');
  expect(response.status).toBe(200);
  expect(response.body.data.summary).toEqual({insideCount:0,averageDwellHours:null,maximumDwellHours:null,under24Hours:0,between24And72Hours:0,over72Hours:0});
  expect(response.body.data.oldest).toEqual([]);
 });
});
