import { Router, type Request, type Response } from 'express';
import { isValidObjectId, type Model } from 'mongoose';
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
import { GateAppointment } from '../models/GateAppointment.js';
import { ContainerHandover } from '../models/ContainerHandover.js';
import { CargoManifest } from '../models/CargoManifest.js';
import { CargoCheckpoint } from '../models/CargoCheckpoint.js';
import { AppError } from '../utils/AppError.js';

export const operationsRouter = Router();
operationsRouter.use(authenticate);
operationsRouter.use('/:organizationId', requireOrganizationMembership);
const canManage=(req:Request)=>{if(!['owner','admin','operations_manager'].includes(req.organization?.role??''))throw new AppError(403,'FORBIDDEN','Operations management permission is required');};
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
async function list<T>(res:Response,model:Model<T>,organizationId:string,query:z.infer<typeof pageSchema>,fields:string[]){
 const filter:Record<string,unknown>={organizationId};
 if(query.status)filter.status=query.status;
 if(query.q)filter.$or=fields.map(field=>({[field]:{$regex:query.q,$options:'i'}}));
 const [items,total]=await Promise.all([model.find(filter as never).sort({createdAt:-1,_id:1}).skip((query.page-1)*query.limit).limit(query.limit).lean(),model.countDocuments(filter as never)]);
 res.json({data:{items,pagination:{page:query.page,limit:query.limit,total,pages:Math.ceil(total/query.limit)}}});
}

operationsRouter.get('/:organizationId/vessel-calls',async(req,res,next)=>{try{

 const q=pageSchema.parse(req.query);await list(res,VesselCall,req.organization!.id,q,['reference','status']);
}catch(e){next(e);}});
operationsRouter.post('/:organizationId/vessel-calls',async(req,res,next)=>{try{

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

 canManage(req);const callId=id(req.params.callId,'VESSEL_CALL_NOT_FOUND');
 const input=z.object({status:z.enum(['arrived','berthed','departed','cancelled']),occurredAt:z.coerce.date().optional()}).parse(req.body);
 const item=await VesselCall.findOne({_id:callId,organizationId:req.organization!.id});if(!item)throw new AppError(404,'VESSEL_CALL_NOT_FOUND','Vessel call not found');
 const allowed:Record<string,string[]>={scheduled:['arrived','cancelled'],arrived:['berthed','cancelled'],berthed:['departed'],departed:[],cancelled:[]};
 if(!allowed[item.status]?.includes(input.status))throw new AppError(409,'INVALID_VESSEL_CALL_TRANSITION','This vessel-call status transition is not allowed');
 item.status=input.status;if(input.status==='arrived')item.ata=input.occurredAt??new Date();if(input.status==='departed')item.atd=input.occurredAt??new Date();await item.save();
 res.json({data:{item}});
}catch(e){next(e);}});

operationsRouter.get('/:organizationId/containers',async(req,res,next)=>{try{
const q=pageSchema.parse(req.query);await list(res,Container,req.organization!.id,q,['number','owner','isoType']);
}catch(e){next(e);}});
operationsRouter.post('/:organizationId/containers',async(req,res,next)=>{try{
canManage(req);const input=containerInput.parse(req.body);
 const item=await Container.create({...input,organizationId:req.organization!.id});res.status(201).json({data:{item}});
}catch(e){next(e);}});
operationsRouter.post('/:organizationId/containers/:containerId/yard-assignment',async(req,res,next)=>{try{
canManage(req);
 const containerId=id(req.params.containerId,'CONTAINER_NOT_FOUND');const input=z.object({yardSlotId:z.string().refine(isValidObjectId)}).parse(req.body);
 const org=req.organization!.id;const [container,slot]=await Promise.all([Container.findOne({_id:containerId,organizationId:org}),YardSlot.findOne({_id:input.yardSlotId,organizationId:org,status:'active'})]);
 if(!container||!slot)throw new AppError(404,'YARD_RESOURCE_NOT_FOUND','Container or active yard slot not found');
 const occupied=await Container.countDocuments({organizationId:org,yardSlotId:slot._id,_id:{$ne:container._id}});
 if(occupied>=slot.capacity)throw new AppError(409,'YARD_SLOT_FULL','Yard slot has reached its configured capacity');
 container.yardSlotId=slot._id;await container.save();res.json({data:{item:container}});
}catch(e){next(e);}});
operationsRouter.get('/:organizationId/yard-slots',async(req,res,next)=>{try{
const q=pageSchema.parse(req.query);await list(res,YardSlot,req.organization!.id,q,['code','zone']);
}catch(e){next(e);}});
operationsRouter.post('/:organizationId/yard-slots',async(req,res,next)=>{try{
canManage(req);const input=slotInput.parse(req.body);const org=req.organization!.id;
 const [port,terminal]=await Promise.all([Port.findOne({_id:input.portId,organizationId:org,status:'active'}),Terminal.findOne({_id:input.terminalId,portId:input.portId,organizationId:org,status:'active'})]);
 if(!port||!terminal)throw new AppError(404,'TERMINAL_NOT_FOUND','Active terminal for this port not found');
 const item=await YardSlot.create({...input,organizationId:org});res.status(201).json({data:{item}});
}catch(e){next(e);}});
const appointmentInput=z.object({
 terminalId:z.string().refine(isValidObjectId),containerId:z.string().refine(isValidObjectId),
 appointmentCode:z.string().trim().toUpperCase().min(3).max(40).regex(/^[A-Z0-9-]+$/),
 direction:z.enum(['inbound','outbound']),appointmentAt:z.coerce.date(),
 truckReference:z.string().trim().min(2).max(80),driverReference:z.string().trim().min(2).max(120),
 carrierName:z.string().trim().min(2).max(160),notes:z.string().trim().max(1000).optional()
});
operationsRouter.get('/:organizationId/gate-appointments',async(req,res,next)=>{try{
 const q=pageSchema.parse(req.query);const filter:Record<string,unknown>={organizationId:req.organization!.id};if(q.status)filter.status=q.status;if(q.q)filter.$or=['appointmentCode','truckReference','driverReference','carrierName'].map(k=>({[k]:{$regex:q.q,$options:'i'}}));const [items,total]=await Promise.all([GateAppointment.find(filter as never).sort({slotStart:1,_id:1}).skip((q.page-1)*q.limit).limit(q.limit).populate('terminalId','name code').populate('containerId','number isoType status').lean(),GateAppointment.countDocuments(filter as never)]);res.json({data:{items,pagination:{page:q.page,limit:q.limit,total,pages:Math.ceil(total/q.limit)}}});
}catch(e){next(e);}});
operationsRouter.post('/:organizationId/gate-appointments',async(req,res,next)=>{try{
 canManage(req);const input=appointmentInput.parse(req.body);const org=req.organization!.id;const slotStart=input.appointmentAt;if(slotStart.getMinutes()%30!==0||slotStart.getSeconds()!==0||slotStart.getMilliseconds()!==0)throw new AppError(422,'INVALID_GATE_SLOT','Gate appointments must start on a 30-minute boundary.');
 const slotEnd=new Date(slotStart.getTime()+30*60*1000);if(slotStart.getTime()<Date.now()-30*60*1000||slotStart.getTime()>Date.now()+30*24*60*60*1000)throw new AppError(422,'GATE_SLOT_OUT_OF_RANGE','Appointment must be within the next 30 days.');
 const [terminal,container]=await Promise.all([Terminal.findOne({_id:input.terminalId,organizationId:org,status:'active'}),Container.findOne({_id:input.containerId,organizationId:org})]);if(!terminal||!container)throw new AppError(404,'GATE_RESOURCE_NOT_FOUND','Active terminal and container in this organization are required.');if(container.status==='hold')throw new AppError(409,'CONTAINER_ON_HOLD','A held container cannot be scheduled for gate movement.');
 const occupied=await GateAppointment.countDocuments({organizationId:org,terminalId:terminal._id,slotStart,status:{$in:['scheduled','checking_in','checked_in']}});if(occupied>=terminal.gateAppointmentCapacity)throw new AppError(409,'GATE_SLOT_FULL','The terminal gate slot has reached its configured appointment capacity.');
 const item=await GateAppointment.create({...input,organizationId:org,slotStart,slotEnd,createdBy:req.auth!.userId,status:'scheduled',events:[{type:'scheduled',actorId:req.auth!.userId,occurredAt:new Date(),notes:'Gate appointment created'}]});res.status(201).json({data:{item}});
}catch(e){next(e);}});
operationsRouter.patch('/:organizationId/gate-appointments/:appointmentId/check-in',async(req,res,next)=>{try{
 canManage(req);const appointmentId=id(req.params.appointmentId,'GATE_APPOINTMENT_NOT_FOUND');const org=req.organization!.id;const appointment=await GateAppointment.findOne({_id:appointmentId,organizationId:org,status:'scheduled'});if(!appointment)throw new AppError(409,'GATE_APPOINTMENT_NOT_SCHEDULED','Only a scheduled gate appointment can check in.');
 const now=new Date();if(now<appointment.slotStart||now>=appointment.slotEnd)throw new AppError(422,'OUTSIDE_GATE_SLOT','Truck check-in is only allowed during the booked 30-minute slot.');
 const container=await Container.findOne({_id:appointment.containerId,organizationId:org});if(!container)throw new AppError(404,'CONTAINER_NOT_FOUND','Container not found');if(container.status==='hold')throw new AppError(409,'CONTAINER_ON_HOLD','A held container cannot cross the terminal gate.');
 const last=await GateEvent.findOne({organizationId:org,containerId:container._id}).sort({occurredAt:-1,_id:-1});const direction=appointment.direction==='inbound'?'in':'out';
 if((direction==='in'&&last?.direction==='in')||(direction==='out'&&last?.direction!=='in'))throw new AppError(409,'INVALID_CONTAINER_GATE_SEQUENCE',direction==='in'?'Container is already recorded inside the terminal':'Container must be recorded inside the terminal before outbound movement');
 if(last&&now<=last.occurredAt)throw new AppError(422,'GATE_EVENT_TIME_INVALID','Gate movement must be later than the last recorded container movement.');
 const locked=await GateAppointment.findOneAndUpdate({_id:appointment._id,organizationId:org,status:'scheduled'},{$set:{status:'checking_in'}},{new:true});if(!locked)throw new AppError(409,'GATE_APPOINTMENT_STATE_CONFLICT','Appointment state changed; refresh before retrying.');
 try{const gateEvent=await GateEvent.create({organizationId:org,containerId:container._id,appointmentId:appointment._id,direction,occurredAt:now,vehicleReference:appointment.truckReference,driverReference:appointment.driverReference,recordedBy:req.auth!.userId});const item=await GateAppointment.findOneAndUpdate({_id:appointment._id,status:'checking_in'},{$set:{status:'checked_in',checkedInBy:req.auth!.userId,checkedInAt:now},$push:{events:{type:'checked_in',actorId:req.auth!.userId,occurredAt:now,notes:'Truck checked in; container gate movement recorded as '+direction}}},{new:true});if(!item)throw new AppError(409,'GATE_APPOINTMENT_FINALIZE_FAILED','Gate event was recorded but appointment status requires reconciliation.');res.json({data:{item,gateEvent}});}catch(error){await GateAppointment.updateOne({_id:appointment._id,status:'checking_in'},{$set:{status:'scheduled'}});throw error;}
}catch(e){next(e);}});
operationsRouter.patch('/:organizationId/gate-appointments/:appointmentId/complete',async(req,res,next)=>{try{
 canManage(req);const appointmentId=id(req.params.appointmentId,'GATE_APPOINTMENT_NOT_FOUND');const now=new Date();const item=await GateAppointment.findOneAndUpdate({_id:appointmentId,organizationId:req.organization!.id,status:'checked_in'},{$set:{status:'completed',completedAt:now},$push:{events:{type:'completed',actorId:req.auth!.userId,occurredAt:now,notes:'Truck visit completed'}}},{new:true});if(!item)throw new AppError(409,'GATE_APPOINTMENT_NOT_COMPLETABLE','Only a checked-in gate appointment can be completed.');res.json({data:{item}});
}catch(e){next(e);}});
operationsRouter.patch('/:organizationId/gate-appointments/:appointmentId/cancel',async(req,res,next)=>{try{
 canManage(req);const appointmentId=id(req.params.appointmentId,'GATE_APPOINTMENT_NOT_FOUND');const now=new Date();const item=await GateAppointment.findOneAndUpdate({_id:appointmentId,organizationId:req.organization!.id,status:'scheduled'},{$set:{status:'cancelled'},$push:{events:{type:'cancelled',actorId:req.auth!.userId,occurredAt:now,notes:'Gate appointment cancelled'}}},{new:true});if(!item)throw new AppError(409,'GATE_APPOINTMENT_NOT_CANCELLABLE','Only a scheduled appointment can be cancelled.');res.json({data:{item}});
}catch(e){next(e);}});
operationsRouter.patch('/:organizationId/gate-appointments/:appointmentId/no-show',async(req,res,next)=>{try{
 canManage(req);const appointmentId=id(req.params.appointmentId,'GATE_APPOINTMENT_NOT_FOUND');const appointment=await GateAppointment.findOne({_id:appointmentId,organizationId:req.organization!.id,status:'scheduled'});if(!appointment)throw new AppError(409,'GATE_APPOINTMENT_NOT_SCHEDULED','Only a scheduled appointment can be marked no-show.');if(Date.now()<appointment.slotEnd.getTime())throw new AppError(422,'GATE_SLOT_NOT_ELAPSED','The booked gate slot must have elapsed before marking no-show.');const item=await GateAppointment.findOneAndUpdate({_id:appointment._id,status:'scheduled'},{$set:{status:'no_show'},$push:{events:{type:'no_show',actorId:req.auth!.userId,occurredAt:new Date(),notes:'Truck did not arrive within the booked slot'}}},{new:true});res.json({data:{item}});
}catch(e){next(e);}});

const handoverInput=z.object({
 direction:z.enum(['carrier_to_terminal','terminal_to_carrier','consignee_to_terminal','terminal_to_consignee']),
 fromPartyRole:z.enum(['carrier','terminal','consignee','shipping_agent']),toPartyRole:z.enum(['carrier','terminal','consignee','shipping_agent']),
 fromPartyName:z.string().trim().min(2).max(160),toPartyName:z.string().trim().min(2).max(160),
 manifestId:z.string().refine(isValidObjectId).optional(),location:z.string().trim().min(2).max(160),occurredAt:z.coerce.date(),
 containerCondition:z.enum(['good','damaged','unknown']),sealStatus:z.enum(['intact','broken','missing','not_applicable']),sealNumber:z.string().trim().max(80).optional(),notes:z.string().trim().max(1500).optional(),
 evidenceReferences:z.array(z.object({storageRef:z.string().trim().min(8).max(500).refine(v=>! /^[a-z][a-z0-9+.-]*:/i.test(v),'Use an opaque storage reference, not a URL'),fileName:z.string().trim().min(1).max(180),mediaType:z.string().trim().min(3).max(100),sizeBytes:z.number().int().min(1).max(25000000),sha256:z.string().regex(/^[a-f0-9]{64}$/).optional()})).max(20).default([])
}).superRefine((v,ctx)=>{const expected:Record<string,[string,string]>={carrier_to_terminal:['carrier','terminal'],terminal_to_carrier:['terminal','carrier'],consignee_to_terminal:['consignee','terminal'],terminal_to_consignee:['terminal','consignee']};const pair=expected[v.direction];if(pair[0]!==v.fromPartyRole||pair[1]!==v.toPartyRole)ctx.addIssue({code:'custom',message:'Party roles must match the selected handover direction',path:['fromPartyRole']});});
operationsRouter.get('/:organizationId/containers/:containerId/handovers',async(req,res,next)=>{try{
 const containerId=id(req.params.containerId,'CONTAINER_NOT_FOUND');const org=req.organization!.id;if(!await Container.exists({_id:containerId,organizationId:org}))throw new AppError(404,'CONTAINER_NOT_FOUND','Container not found');const items=await ContainerHandover.find({organizationId:org,containerId}).sort({occurredAt:1,_id:1}).populate('recordedBy','displayName email').populate('manifestId','reference').lean();res.json({data:{items}});
}catch(e){next(e);}});
operationsRouter.post('/:organizationId/containers/:containerId/handovers',async(req,res,next)=>{try{
 canManage(req);const containerId=id(req.params.containerId,'CONTAINER_NOT_FOUND');const input=handoverInput.parse(req.body);const org=req.organization!.id;const container=await Container.findOne({_id:containerId,organizationId:org});if(!container)throw new AppError(404,'CONTAINER_NOT_FOUND','Container not found');if(container.status==='hold')throw new AppError(409,'CONTAINER_ON_HOLD','A held container cannot be handed over.');
 let manifest:InstanceType<typeof CargoManifest>|null=null;if(input.manifestId){manifest=await CargoManifest.findOne({_id:input.manifestId,organizationId:org,status:'accepted',containerIds:container._id});if(!manifest)throw new AppError(404,'ACCEPTED_MANIFEST_NOT_FOUND','An accepted manifest containing this container is required.');}
 const last=await ContainerHandover.findOne({organizationId:org,containerId}).sort({occurredAt:-1,_id:-1});if(last&&input.occurredAt<=last.occurredAt)throw new AppError(422,'HANDOVER_TIME_INVALID','Custody handovers must be later than the last recorded handover.');
 if(manifest){const checkpoint=await CargoCheckpoint.findOne({organizationId:org,manifestId:manifest._id}).sort({occurredAt:-1,_id:-1});if(checkpoint&&input.occurredAt<=checkpoint.occurredAt)throw new AppError(422,'CHECKPOINT_TIME_INVALID','The handover time must follow the latest manifest checkpoint.');}
 const item=await ContainerHandover.create({...input,organizationId:org,containerId,recordedBy:req.auth!.userId});
 let cargoCheckpoint=null;if(manifest){cargoCheckpoint=await CargoCheckpoint.create({organizationId:org,manifestId:manifest._id,handoverId:item._id,type:input.direction.endsWith('_to_terminal')?'received':'released',location:input.location,occurredAt:input.occurredAt,notes:('Custody handover: '+input.fromPartyName+' → '+input.toPartyName+'. '+(input.notes??'')).slice(0,1000),recordedBy:req.auth!.userId});}
 res.status(201).json({data:{item,cargoCheckpoint}});
}catch(e){next(e);}});
operationsRouter.get('/:organizationId/containers/:containerId/gate-events',async(req,res,next)=>{try{
const containerId=id(req.params.containerId,'CONTAINER_NOT_FOUND');
 if(!await Container.exists({_id:containerId,organizationId:req.organization!.id}))throw new AppError(404,'CONTAINER_NOT_FOUND','Container not found');
 const items=await GateEvent.find({organizationId:req.organization!.id,containerId}).sort({occurredAt:1,_id:1}).lean();res.json({data:{items}});
}catch(e){next(e);}});
operationsRouter.post('/:organizationId/containers/:containerId/gate-events',async(req,res,next)=>{try{
canManage(req);const containerId=id(req.params.containerId,'CONTAINER_NOT_FOUND');
 const input=z.object({direction:z.enum(['in','out']),occurredAt:z.coerce.date().optional(),vehicleReference:z.string().trim().max(80).optional(),driverReference:z.string().trim().max(120).optional()}).parse(req.body);
 const org=req.organization!.id;const container=await Container.findOne({_id:containerId,organizationId:org});if(!container)throw new AppError(404,'CONTAINER_NOT_FOUND','Container not found');
 const last=await GateEvent.findOne({organizationId:org,containerId}).sort({occurredAt:-1,_id:-1});
 if((!last&&input.direction!=='in')||(last?.direction===input.direction))throw new AppError(409,'INVALID_GATE_SEQUENCE',input.direction==='in'?'Container is already inside the terminal':'Container is not currently inside the terminal');
 if(last&&input.occurredAt&&input.occurredAt<=last.occurredAt)throw new AppError(422,'GATE_EVENT_TIME_INVALID','Gate events must be recorded in chronological order');
 const item=await GateEvent.create({organizationId:org,containerId,...input,recordedBy:req.auth!.userId});res.status(201).json({data:{item}});
}catch(e){next(e);}});
