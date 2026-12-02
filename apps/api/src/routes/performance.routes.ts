import {Router} from 'express';
import {Types} from 'mongoose';
import {z} from 'zod';
import {authenticate} from '../middleware/authenticate.js';
import {requireOrganizationMembership} from '../middleware/organization-access.js';
import {VesselCall} from '../models/VesselCall.js';
import {MarineServiceOrder} from '../models/MarineServiceOrder.js';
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
