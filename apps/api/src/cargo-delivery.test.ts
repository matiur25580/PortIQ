import {describe,it,expect} from 'vitest';
import {classifyHandover,canReviewDelivery} from './cargo-delivery.js';
describe('M13 cargo handover reconciliation policy',()=>{
 const base={expectedPackages:100,deliveredPackages:100,appointmentAt:'2026-12-01T10:00:00.000Z',actualHandoverAt:'2026-12-01T09:55:00.000Z',recipientRole:'warehouse_manager',recipientReference:'REC-001',recipientName:'Import Company',expectedRecipientName:'Import Company'};
 it('classifies complete on-time handover',()=>expect(classifyHandover(base).classification).toBe('completed'));
 it('classifies partial, late and disputed handovers',()=>{
  expect(classifyHandover({...base,deliveredPackages:95}).classification).toBe('partial');
  expect(classifyHandover({...base,actualHandoverAt:'2026-12-01T10:01:00.000Z'}).classification).toBe('exception');
  expect(classifyHandover({...base,deliveredPackages:105}).classification).toBe('exception');
  expect(classifyHandover({...base,recipientName:'Different Consignee'}).classification).toBe('disputed');
  expect(classifyHandover({...base,disputed:true}).classification).toBe('disputed');
 });
 it('rejects invalid quantities and missing recipient identity',()=>{
  expect(classifyHandover({...base,deliveredPackages:101}).valid).toBe(false);
  expect(classifyHandover({...base,deliveredPackages:-1}).valid).toBe(false);
  expect(classifyHandover({...base,recipientReference:' '}).valid).toBe(false);
 });
 it('requires independent reasoned review and current version',()=>{
  const input={status:'handed_over',creatorId:'sender',reviewerId:'reviewer',decision:'accept',rationale:'Recipient and package reconciliation independently reviewed.',expectedVersion:2,version:2};
  expect(canReviewDelivery(input)).toBe(true);
  expect(canReviewDelivery({...input,reviewerId:'sender'})).toBe(false);
  expect(canReviewDelivery({...input,expectedVersion:1})).toBe(false);
  expect(canReviewDelivery({...input,rationale:'bad'})).toBe(false);
 });
});
