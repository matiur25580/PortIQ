import {Router} from 'express';
import {Types} from 'mongoose';
import {z} from 'zod';
import {authenticate} from '../middleware/authenticate.js';
import {requireOrganizationMembership} from '../middleware/organization-access.js';
import {VesselCall} from '../models/VesselCall.js';
import {MarineServiceOrder} from '../models/MarineServiceOrder.js';
import {GateEvent} from '../models/GateEvent.js';
export const performanceRouter=Router();
performanceRouter.use(authenticate);
performanceRouter.use('/:organizationId',requireOrganizationMembership);
const MAX_REPORTING_RANGE_MS=366*24*60*60*1000;
const range=z.object({from:z.coerce.date().optional(),to:z.coerce.date().optional()}).superRefine((value,ctx)=>{
 if(Boolean(value.from)!==Boolean(value.to))ctx.addIssue({code:'custom',message:'Both from and to are required when specifying a reporting period'});
 if(value.from&&value.to){
  if(value.to<=value.from)ctx.addIssue({code:'custom',message:'The end of the reporting period must be after its start'});
  else if(value.to.getTime()-value.from.getTime()>MAX_REPORTING_RANGE_MS)ctx.addIssue({code:'custom',message:'The reporting period cannot exceed 366 days'});
 }
});
performanceRouter.get('/:organizationId/overview',async(req,res,next)=>{try{const q=range.parse(req.query);const org=new Types.ObjectId(req.organization!.id);const from=q.from??new Date(Date.now()-30*86400000);const to=q.to??new Date();const callMatch={organizationId:org,eta:{$gte:from,$lt:to}};const serviceMatch={organizationId:org,scheduledStart:{$gte:from,$lt:to}};const [calls,services,serviceTypes]=await Promise.all([VesselCall.aggregate([{$match:callMatch},{$addFields:{actualStart:{$ifNull:['$ata','$eta']},actualEnd:{$ifNull:['$atd','$etd']}}},{$addFields:{turnaroundHours:{$divide:[{$subtract:['$actualEnd','$actualStart']},3600000]}}},{$group:{_id:null,total:{$sum:1},completed:{$sum:{$cond:[{$eq:['$status','departed']},1,0]}},active:{$sum:{$cond:[{$in:['$status',['scheduled','arrived','berthed']]},1,0]}},avgTurnaroundHours:{$avg:{$cond:[{$eq:['$status','departed']},'$turnaroundHours',null]}},berthHours:{$sum:{$cond:[{$in:['$status',['arrived','berthed','departed']]},'$turnaroundHours',0]}}}}]),MarineServiceOrder.aggregate([{$match:serviceMatch},{$addFields:{durationHours:{$divide:[{$subtract:[{$ifNull:['$completedAt','$scheduledEnd']},'$scheduledStart']},3600000]}}},{$group:{_id:null,total:{$sum:1},completed:{$sum:{$cond:[{$eq:['$status','completed']},1,0]}},active:{$sum:{$cond:[{$in:['$status',['requested','confirmed','in_progress']]},1,0]}},avgCompletionHours:{$avg:{$cond:[{$eq:['$status','completed']},'$durationHours',null]}}}}]),MarineServiceOrder.aggregate([{$match:serviceMatch},{$group:{_id:'$serviceType',count:{$sum:1},completed:{$sum:{$cond:[{$eq:['$status','completed']},1,0]}}}},{$sort:{_id:1}}])]);const c=calls[0]??{total:0,completed:0,active:0,avgTurnaroundHours:null,berthHours:0};const s=services[0]??{total:0,completed:0,active:0,avgCompletionHours:null};res.json({data:{period:{from:from.toISOString(),to:to.toISOString()},vesselCalls:{total:c.total,departed:c.completed,active:c.active,averageTurnaroundHours:c.avgTurnaroundHours===null?null:Number(c.avgTurnaroundHours.toFixed(2)),estimatedBerthHours:Number((c.berthHours??0).toFixed(2))},marineServices:{total:s.total,completed:s.completed,active:s.active,completionRate:s.total?Number((s.completed/s.total*100).toFixed(1)):0,averageCompletionHours:s.avgCompletionHours===null?null:Number(s.avgCompletionHours.toFixed(2)),byType:serviceTypes}}});}catch(e){next(e);}});


const dwellQuery=z.object({
 terminalId:z.string().refine(value=>Types.ObjectId.isValid(value),'Invalid terminalId').optional(),
 limit:z.coerce.number().int().min(1).max(100).default(25)
});
performanceRouter.get('/:organizationId/container-dwell',async(req,res,next)=>{try{
 const query=dwellQuery.parse(req.query);
 const organizationId=new Types.ObjectId(req.organization!.id);
 const asOf=new Date();
 const pipeline=[
  {$match:{organizationId}},
  {$sort:{containerId:1,occurredAt:-1,_id:-1}},
  {$group:{_id:'$containerId',lastDirection:{$first:'$direction'},lastEventAt:{$first:'$occurredAt'}}},
  {$match:{lastDirection:'in'}},
  {$lookup:{from:'containers',let:{containerId:'$_id'},pipeline:[{$match:{$expr:{$and:[{$eq:['$_id','$$containerId']},{$eq:['$organizationId',organizationId]}]}}},{$project:{number:1,isoType:1,status:1,yardSlotId:1}}],as:'container'}},
  {$unwind:'$container'},
  {$lookup:{from:'yardslots',let:{slotId:'$container.yardSlotId'},pipeline:[{$match:{$expr:{$and:[{$eq:['$_id','$$slotId']},{$eq:['$organizationId',organizationId]}]}}},{$project:{code:1,zone:1,terminalId:1}}],as:'yardSlot'}},
  {$unwind:{path:'$yardSlot',preserveNullAndEmptyArrays:true}},
  {$lookup:{from:'terminals',let:{terminalId:'$yardSlot.terminalId'},pipeline:[{$match:{$expr:{$and:[{$eq:['$_id','$$terminalId']},{$eq:['$organizationId',organizationId]}]}}},{$project:{name:1,code:1}}],as:'terminal'}},
  {$addFields:{dwellHours:{$divide:[{$subtract:[asOf,'$lastEventAt']},3600000]},terminalName:{$ifNull:[{$arrayElemAt:['$terminal.name',0]},'Unassigned']},terminalCode:{$ifNull:[{$arrayElemAt:['$terminal.code',0]},'']},zone:{$ifNull:['$yardSlot.zone','Unassigned']},slotCode:{$ifNull:['$yardSlot.code','Unassigned']}}},
  {$match:{dwellHours:{$gte:0}}}
 ] as NonNullable<Parameters<typeof GateEvent.aggregate>[0]>;
 if(query.terminalId)pipeline.push({$match:{'yardSlot.terminalId':new Types.ObjectId(query.terminalId)}});
 pipeline.push({$facet:{
  summary:[{$group:{_id:null,insideCount:{$sum:1},averageDwellHours:{$avg:'$dwellHours'},maximumDwellHours:{$max:'$dwellHours'},under24Hours:{$sum:{$cond:[{$lt:['$dwellHours',24]},1,0]}},between24And72Hours:{$sum:{$cond:[{$and:[{$gte:['$dwellHours',24]},{$lt:['$dwellHours',72]}]},1,0]}},over72Hours:{$sum:{$cond:[{$gte:['$dwellHours',72]},1,0]}}}},{$project:{_id:0,insideCount:1,averageDwellHours:{$round:['$averageDwellHours',2]},maximumDwellHours:{$round:['$maximumDwellHours',2]},under24Hours:1,between24And72Hours:1,over72Hours:1}}],
  byZone:[{$group:{_id:{terminalName:'$terminalName',terminalCode:'$terminalCode',zone:'$zone'},containerCount:{$sum:1},averageDwellHours:{$avg:'$dwellHours'},over72Hours:{$sum:{$cond:[{$gte:['$dwellHours',72]},1,0]}}}},{$sort:{averageDwellHours:-1,'_id.terminalName':1,'_id.zone':1}},{$project:{_id:0,terminalName:'$_id.terminalName',terminalCode:'$_id.terminalCode',zone:'$_id.zone',containerCount:1,averageDwellHours:{$round:['$averageDwellHours',2]},over72Hours:1}}],
  oldest:[{$sort:{dwellHours:-1,_id:1}},{$limit:query.limit},{$project:{_id:0,containerId:'$container._id',number:'$container.number',isoType:'$container.isoType',containerStatus:'$container.status',terminalName:1,terminalCode:1,zone:1,slotCode:1,lastGateInAt:'$lastEventAt',dwellHours:{$round:['$dwellHours',2]}}}]
 }});
 const [result]=await GateEvent.aggregate(pipeline);
 const summary=result?.summary?.[0]??{insideCount:0,averageDwellHours:null,maximumDwellHours:null,under24Hours:0,between24And72Hours:0,over72Hours:0};
 res.json({data:{asOf:asOf.toISOString(),thresholds:{warningHours:24,criticalHours:72},summary,byZone:result?.byZone??[],oldest:result?.oldest??[],limit:query.limit,terminalId:query.terminalId??null}});
}catch(e){next(e);}});
