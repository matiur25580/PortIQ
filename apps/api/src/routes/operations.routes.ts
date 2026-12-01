import { Router } from 'express';
import { isValidObjectId } from 'mongoose';
import { z } from 'zod';
import { authenticate } from '../middleware/authenticate.js';
import { requireOrganizationMembership } from '../middleware/organization-access.js';
import { Vessel } from '../models/Vessel.js';
import { Port } from '../models/Port.js';
import { Terminal } from '../models/Terminal.js';
import { Berth } from '../models/Berth.js';
import { VesselCall } from '../models/VesselCall.js';
import { Container } from '../models/Container.js';
import { YardSlot } from '../models/YardSlot.js';
import { GateEvent } from '../models/GateEvent.js';
import { AppError } from '../utils/AppError.js';

export const operationsRouter = Router();
operationsRouter.use(authenticate);
const canManage=(req:import('express').Request)=>{if(!['owner','admin','operations_manager'].includes(req.organization?.role??''))throw new AppError(403,'FORBIDDEN','Operations management permission is required');};
const id=(v:unknown,code:string)=>{if(typeof v!=='string'||!isValidObjectId(v))throw new AppError(404,code,'Resource not found');return v;};
const pageSchema=z.object({q:z.string().trim().max(100).optional(),status:z.string().trim().max(30).optional(),page:z.coerce.number().int().min(1).default(1),limit:z.coerce.number().int().min(1).max(100).default(25)});
const callInput=z.object({
 vesselId:z.string().refine(isValidObjectId),portId:z.string().refine(isValidObjectId),
 terminalId:z.string().refine(isValidObjectId),berthId:z.string().refine(isValidObjectId),
 reference:z.string().trim().min(3).max(32).regex(/^[a-zA-Z0-9-]+$/),
 eta:z.coerce.date(),etd:z.coerce.date(),notes:z.string().trim().max(1000).optional()
}).refine(v=>v.etd>v.eta,{message:'ETD must be later than ETA',path:['etd']});
const containerInput=z.object({
 number:z.string().trim().toUpperCase().regex(/^[A-Z]{4}[0-9]{7}$/),
 isoType:z.string().trim().toUpperCase().regex(/^[0-9]{2}[A-Z0-9]{2}$/),
 owner:z.string().trim().max(120).optional(),grossWeightKg:z.number().min(0).max(100000),
 status:z.enum(['empty','full','hold','released']).optional()
});
const slotInput=z.object({
 portId:z.string().refine(isValidObjectId),terminalId:z.string().refine(isValidObjectId),
 code:z.string().trim().toUpperCase().min(2).max(24).regex(/^[A-Z0-9-]+$/),
 zone:z.string().trim().min(1).max(40),capacity:z.number().int().min(1).max(100)
});
async function list(res:import('express').Response,model:any,organizationId:string,query:z.infer<typeof pageSchema>,fields:string[]){
 const filter:Record<string,unknown>={organizationId};
 if(query.status)filter.status=query.status;
 if(query.q)filter.$or=fields.map(field=>({[field]:{$regex:query.q,$options:'i'}}));
 const [items,total]=await Promise.all([model.find(filter).sort({createdAt:-1,_id:1}).skip((query.page-1)*query.limit).limit(query.limit).lean(),model.countDocuments(filter)]);
 res.json({data:{items,pagination:{page:query.page,limit:query.limit,total,pages:Math.ceil(total/query.limit)}}});
}

operationsRouter.get('/:organizationId/vessel-calls',async(req,res,next)=>{try{
 await requireOrganizationMembership(req,res,()=>{});
 const q=pageSchema.parse(req.query);await list(res,VesselCall,req.organization!.id,q,['reference','status']);
}catch(e){next(e);}});
operationsRouter.post('/:organizationId/vessel-calls',async(req,res,next)=>{try{
 await requireOrganizationMembership(req,res,()=>{});
 canManage(req);const input=callInput.parse(req.body);const org=req.organization!.id;
 const [vessel,port,terminal,berth]=await Promise.all([
  Vessel.findOne({_id:input.vesselId,organizationId:org,status:'active'}),
  Port.findOne({_id:input.portId,organizationId:org,status:'active'}),
  Terminal.findOne({_id:input.terminalId,portId:input.portId,organizationId:org,status:'active'}),
  Berth.findOne({_id:input.berthId,portId:input.portId,terminalId:input.terminalId,organizationId:org,status:'available'})
 ]);
 if(!vessel||!port||!terminal||!berth)throw new AppError(404,'OPERATIONS_RESOURCE_NOT_FOUND','Active vessel, port, terminal and available berth must belong to this organization');
 if(vessel.lengthMeters>berth.lengthMeters||vessel.maxDraftMeters>berth.maxDraftMeters)throw new AppError(422,'VESSEL_EXCEEDS_BERTH_LIMITS','Vessel dimensions exceed berth limits');
 const conflict=await VesselCall.exists({organizationId:org,berthId:input.berthId,status:{$in:['scheduled','arrived','berthed']},eta:{$lt:input.etd},etd:{$gt:input.eta}});
 if(conflict)throw new AppError(409,'BERTH_TIME_CONFLICT','The berth already has an overlapping active vessel call');
 const item=await VesselCall.create({...input,organizationId:org});res.status(201).json({data:{item}});
}catch(e){next(e);}});
operationsRouter.patch('/:organizationId/vessel-calls/:callId/status',async(req,res,next)=>{try{
 await requireOrganizationMembership(req,res,()=>{});
 canManage(req);const callId=id(req.params.callId,'VESSEL_CALL_NOT_FOUND');
 const input=z.object({status:z.enum(['arrived','berthed','departed','cancelled']),occurredAt:z.coerce.date().optional()}).parse(req.body);
 const item=await VesselCall.findOne({_id:callId,organizationId:req.organization!.id});if(!item)throw new AppError(404,'VESSEL_CALL_NOT_FOUND','Vessel call not found');
 const allowed:Record<string,string[]>={scheduled:['arrived','cancelled'],arrived:['berthed','cancelled'],berthed:['departed'],departed:[],cancelled:[]};
 if(!allowed[item.status].includes(input.status))throw new AppError(409,'INVALID_VESSEL_CALL_TRANSITION','This vessel-call status transition is not allowed');
 item.status=input.status;if(input.status==='arrived')item.ata=input.occurredAt??new Date();if(input.status==='departed')item.atd=input.occurredAt??new Date();await item.save();
 res.json({data:{item}});
}catch(e){next(e);}});

operationsRouter.get('/:organizationId/containers',async(req,res,next)=>{try{
 await requireOrganizationMembership(req,res,()=>{});const q=pageSchema.parse(req.query);await list(res,Container,req.organization!.id,q,['number','owner','isoType']);
}catch(e){next(e);}});
operationsRouter.post('/:organizationId/containers',async(req,res,next)=>{try{
 await requireOrganizationMembership(req,res,()=>{});canManage(req);const input=containerInput.parse(req.body);
 const item=await Container.create({...input,organizationId:req.organization!.id});res.status(201).json({data:{item}});
}catch(e){next(e);}});
operationsRouter.post('/:organizationId/containers/:containerId/yard-assignment',async(req,res,next)=>{try{
 await requireOrganizationMembership(req,res,()=>{});canManage(req);
 const containerId=id(req.params.containerId,'CONTAINER_NOT_FOUND');const input=z.object({yardSlotId:z.string().refine(isValidObjectId)}).parse(req.body);
 const org=req.organization!.id;const [container,slot]=await Promise.all([Container.findOne({_id:containerId,organizationId:org}),YardSlot.findOne({_id:input.yardSlotId,organizationId:org,status:'active'})]);
 if(!container||!slot)throw new AppError(404,'YARD_RESOURCE_NOT_FOUND','Container or active yard slot not found');
 const occupied=await Container.countDocuments({organizationId:org,yardSlotId:slot._id,_id:{$ne:container._id}});
 if(occupied>=slot.capacity)throw new AppError(409,'YARD_SLOT_FULL','Yard slot has reached its configured capacity');
 container.yardSlotId=slot._id;await container.save();res.json({data:{item:container}});
}catch(e){next(e);}});
operationsRouter.get('/:organizationId/yard-slots',async(req,res,next)=>{try{
 await requireOrganizationMembership(req,res,()=>{});const q=pageSchema.parse(req.query);await list(res,YardSlot,req.organization!.id,q,['code','zone']);
}catch(e){next(e);}});
operationsRouter.post('/:organizationId/yard-slots',async(req,res,next)=>{try{
 await requireOrganizationMembership(req,res,()=>{});canManage(req);const input=slotInput.parse(req.body);const org=req.organization!.id;
 const [port,terminal]=await Promise.all([Port.findOne({_id:input.portId,organizationId:org,status:'active'}),Terminal.findOne({_id:input.terminalId,portId:input.portId,organizationId:org,status:'active'})]);
 if(!port||!terminal)throw new AppError(404,'TERMINAL_NOT_FOUND','Active terminal for this port not found');
 const item=await YardSlot.create({...input,organizationId:org});res.status(201).json({data:{item}});
}catch(e){next(e);}});
operationsRouter.get('/:organizationId/containers/:containerId/gate-events',async(req,res,next)=>{try{
 await requireOrganizationMembership(req,res,()=>{});const containerId=id(req.params.containerId,'CONTAINER_NOT_FOUND');
 if(!await Container.exists({_id:containerId,organizationId:req.organization!.id}))throw new AppError(404,'CONTAINER_NOT_FOUND','Container not found');
 const items=await GateEvent.find({organizationId:req.organization!.id,containerId}).sort({occurredAt:1,_id:1}).lean();res.json({data:{items}});
}catch(e){next(e);}});
operationsRouter.post('/:organizationId/containers/:containerId/gate-events',async(req,res,next)=>{try{
 await requireOrganizationMembership(req,res,()=>{});canManage(req);const containerId=id(req.params.containerId,'CONTAINER_NOT_FOUND');
 const input=z.object({direction:z.enum(['in','out']),occurredAt:z.coerce.date().optional(),vehicleReference:z.string().trim().max(80).optional(),driverReference:z.string().trim().max(120).optional()}).parse(req.body);
 const org=req.organization!.id;const container=await Container.findOne({_id:containerId,organizationId:org});if(!container)throw new AppError(404,'CONTAINER_NOT_FOUND','Container not found');
 const last=await GateEvent.findOne({organizationId:org,containerId}).sort({occurredAt:-1,_id:-1});
 if((!last&&input.direction!=='in')||(last?.direction===input.direction))throw new AppError(409,'INVALID_GATE_SEQUENCE',input.direction==='in'?'Container is already inside the terminal':'Container is not currently inside the terminal');
 const item=await GateEvent.create({organizationId:org,containerId,...input,recordedBy:req.auth!.userId});res.status(201).json({data:{item}});
}catch(e){next(e);}});
