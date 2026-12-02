import {describe,expect,it,vi} from 'vitest';
import express from 'express';
import request from 'supertest';
vi.mock('../src/middleware/authenticate.js',()=>({authenticate:(_req:unknown,_res:unknown,next:()=>void)=>next()}));
vi.mock('../src/middleware/organization-access.js',()=>({requireOrganizationMembership:(req:Record<string,unknown>,_res:unknown,next:()=>void)=>{req.organization={id:'507f1f77bcf86cd799439011',role:'owner'};next();}}));
import {performanceRouter} from '../src/routes/performance.routes.js';
const app=express();app.use('/api/v1/performance',performanceRouter);
describe('port performance reporting range',()=>{
 it('rejects a reporting period whose end is not after its start',async()=>{
  const response=await request(app).get('/api/v1/performance/507f1f77bcf86cd799439011/overview?from=2027-02-01T00:00:00.000Z&to=2027-01-01T00:00:00.000Z');
  expect(response.status).not.toBe(200);
 });
 it('requires both boundaries when a custom period is supplied',async()=>{
  const response=await request(app).get('/api/v1/performance/507f1f77bcf86cd799439011/overview?from=2027-01-01T00:00:00.000Z');
  expect(response.status).not.toBe(200);
 });
 it('rejects reporting periods longer than 366 days',async()=>{
  const response=await request(app).get('/api/v1/performance/507f1f77bcf86cd799439011/overview?from=2026-01-01T00:00:00.000Z&to=2027-01-03T00:00:00.000Z');
  expect(response.status).not.toBe(200);
 });
 it('rejects malformed reporting dates',async()=>{
  const response=await request(app).get('/api/v1/performance/507f1f77bcf86cd799439011/overview?from=not-a-date');
  expect(response.status).not.toBe(200);
 });
});
