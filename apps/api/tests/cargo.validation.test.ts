import {describe,expect,it} from 'vitest';
import {CargoManifest} from '../src/models/CargoManifest.js';
import {CargoCheckpoint} from '../src/models/CargoCheckpoint.js';
import {CargoInspection} from '../src/models/CargoInspection.js';
import {CargoDocument} from '../src/models/CargoDocument.js';
const org='507f1f77bcf86cd799439011';const user='507f1f77bcf86cd799439012';const manifest='507f1f77bcf86cd799439013';
describe('cargo and checkpoint schemas',()=>{
 it('validates tenant-scoped cargo manifest data and lifecycle enum',()=>{
  const good=new CargoManifest({organizationId:org,reference:'MAN-001',shipper:'Exporter Ltd',consignee:'Importer Ltd',origin:'Kolkata',destination:'Singapore',cargoDescription:'Machinery parts',packageCount:10,grossWeightKg:5000,containerIds:[],status:'draft',createdBy:user});
  expect(good.validateSync()).toBeUndefined();
  const bad=new CargoManifest({organizationId:org,reference:'x',packageCount:0,status:'unknown'});
  expect(bad.validateSync()).toBeDefined();
 });
 it('requires actor, location and valid checkpoint type',()=>{
  const good=new CargoCheckpoint({organizationId:org,manifestId:manifest,type:'loaded',location:'Terminal A',occurredAt:new Date(),recordedBy:user});
  expect(good.validateSync()).toBeUndefined();
  const bad=new CargoCheckpoint({organizationId:org,manifestId:manifest,type:'teleported'});
  expect(bad.validateSync()).toBeDefined();
 });
 it('validates inspection outcomes and evidence metadata digest',()=>{
  const inspection=new CargoInspection({organizationId:org,manifestId:manifest,result:'conditional',inspectionType:'Visual',findings:'Packaging intact',inspectedAt:new Date(),inspectedBy:user});
  expect(inspection.validateSync()).toBeUndefined();
  const document=new CargoDocument({organizationId:org,manifestId:manifest,documentType:'packing-list',fileName:'packing.pdf',mediaType:'application/pdf',sizeBytes:1024,sha256:'a'.repeat(64),storageRef:'vault://opaque/ref',addedBy:user});
  expect(document.validateSync()).toBeUndefined();
  const invalid=new CargoDocument({organizationId:org,manifestId:manifest,documentType:'invoice',fileName:'x',mediaType:'application/pdf',sizeBytes:1024,sha256:'bad',storageRef:'x',addedBy:user});
  expect(invalid.validateSync()).toBeDefined();
 });
 it('defines tenant-unique manifest reference and tenant/time event indexes',()=>{
  expect(CargoManifest.schema.indexes().map(([keys])=>keys)).toContainEqual({organizationId:1,reference:1});
  expect(CargoCheckpoint.schema.indexes().map(([keys])=>keys)).toContainEqual({organizationId:1,manifestId:1,occurredAt:1});
  expect(CargoInspection.schema.indexes().map(([keys])=>keys)).toContainEqual({organizationId:1,manifestId:1,inspectedAt:-1});
 });
});
