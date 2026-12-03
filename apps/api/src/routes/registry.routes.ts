import { Router, type Request, type Response } from 'express';
import { isValidObjectId, type Model } from 'mongoose';
import { z } from 'zod';
import { authenticate } from '../middleware/authenticate.js';
import { requireOrganizationMembership } from '../middleware/organization-access.js';
import { Port } from '../models/Port.js';
import { Terminal } from '../models/Terminal.js';
import { Berth } from '../models/Berth.js';
import { Vessel } from '../models/Vessel.js';
import { AppError } from '../utils/AppError.js';
import { escapeRegexLiteral } from '../utils/escape-regex-literal.js';

export const registryRouter = Router();
registryRouter.use(authenticate);
const resourceId = (value: unknown, code: string): string => {
 if(typeof value!=='string'||!isValidObjectId(value)) throw new AppError(404,code,'Resource not found');
 return value;
};
const canManage = (req: Request): void => {
 if(!['owner','admin','operations_manager'].includes(req.organization?.role??'')) throw new AppError(403,'FORBIDDEN','Registry management permission is required');
};
const portInput=z.object({
 code:z.string().trim().min(2).max(12).regex(/^[a-zA-Z0-9-]+$/),
 name:z.string().trim().min(2).max(140), country:z.string().trim().min(2).max(80),
 unlocode:z.string().trim().toUpperCase().regex(/^[A-Z]{2}[A-Z0-9]{3}$/).optional(),
 timezone:z.string().trim().min(1).max(80), status:z.enum(['active','inactive']).optional()
});
const terminalInput=z.object({
 portId:z.string().refine(isValidObjectId), code:z.string().trim().min(1).max(20).regex(/^[a-zA-Z0-9-]+$/),
 name:z.string().trim().min(2).max(140), terminalType:z.enum(['container','bulk','liquid','passenger','mixed']),
 status:z.enum(['active','inactive']).optional()
});
const berthInput=z.object({
 portId:z.string().refine(isValidObjectId), terminalId:z.string().refine(isValidObjectId),
 code:z.string().trim().min(1).max(20).regex(/^[a-zA-Z0-9-]+$/), name:z.string().trim().min(2).max(120),
 lengthMeters:z.number().positive().max(2000), maxDraftMeters:z.number().positive().max(50),
 status:z.enum(['available','restricted','inactive']).optional()
});
const vesselInput=z.object({
 name:z.string().trim().min(2).max(140), imo:z.string().trim().regex(/^IMO[0-9]{7}$/),
 mmsi:z.string().regex(/^[0-9]{9}$/).optional(), callSign:z.string().trim().max(12).optional(),
 vesselType:z.enum(['container','bulk','tanker','general_cargo','passenger','other']),
 flag:z.string().trim().min(2).max(80), lengthMeters:z.number().positive().max(500),
 beamMeters:z.number().positive().max(100), maxDraftMeters:z.number().positive().max(35),
 status:z.enum(['active','inactive']).optional()
});
const querySchema=z.object({
 q:z.string().trim().max(100).optional(), status:z.string().trim().max(30).optional(),
 page:z.coerce.number().int().min(1).default(1), limit:z.coerce.number().int().min(1).max(100).default(25)
});
async function list<T>(res:Response, model:Model<T>, organizationId:string, query:z.infer<typeof querySchema>, fields:string[], extra:Record<string,unknown>={}) {
 const filter:Record<string,unknown>={organizationId,...extra};
 if(query.status) filter.status=query.status;
 if(query.q){const term=escapeRegexLiteral(query.q);filter.$or=fields.map(field=>({[field]:{$regex:term,$options:'i'}}));}
 const [items,total]=await Promise.all([
  model.find(filter).sort({name:1,_id:1}).skip((query.page-1)*query.limit).limit(query.limit).lean(),
  model.countDocuments(filter)
 ]);
 res.status(200).json({data:{items,pagination:{page:query.page,limit:query.limit,total,pages:Math.ceil(total/query.limit)}}});
}
registryRouter.get('/:organizationId/ports',requireOrganizationMembership,async(req,res,next)=>{
 try{await list(res,Port,req.organization!.id,querySchema.parse(req.query),['name','code','country','unlocode']);}catch(e){next(e);}
});
registryRouter.post('/:organizationId/ports',requireOrganizationMembership,async(req,res,next)=>{
 try{canManage(req);const input=portInput.parse(req.body);const item=await Port.create({...input,organizationId:req.organization!.id});res.status(201).json({data:{item}});}catch(e){next(e);}
});
registryRouter.patch('/:organizationId/ports/:portId',requireOrganizationMembership,async(req,res,next)=>{
 try{canManage(req);const id=resourceId(req.params.portId,'PORT_NOT_FOUND');const input=portInput.partial().parse(req.body);const item=await Port.findOneAndUpdate({_id:id,organizationId:req.organization!.id},input,{new:true,runValidators:true});if(!item)throw new AppError(404,'PORT_NOT_FOUND','Port not found');res.json({data:{item}});}catch(e){next(e);}
});
registryRouter.get('/:organizationId/terminals',requireOrganizationMembership,async(req,res,next)=>{
 try{const q=querySchema.parse(req.query);const portId=typeof req.query.portId==='string'?resourceId(req.query.portId,'PORT_NOT_FOUND'):undefined;if(portId&&!await Port.exists({_id:portId,organizationId:req.organization!.id}))throw new AppError(404,'PORT_NOT_FOUND','Port not found');await list(res,Terminal,req.organization!.id,q,['name','code'],portId?{portId}:{});}catch(e){next(e);}
});
registryRouter.post('/:organizationId/terminals',requireOrganizationMembership,async(req,res,next)=>{
 try{canManage(req);const input=terminalInput.parse(req.body);const port=await Port.findOne({_id:input.portId,organizationId:req.organization!.id,status:'active'});if(!port)throw new AppError(404,'PORT_NOT_FOUND','Active port not found');const item=await Terminal.create({...input,organizationId:req.organization!.id});res.status(201).json({data:{item}});}catch(e){next(e);}
});
registryRouter.get('/:organizationId/berths',requireOrganizationMembership,async(req,res,next)=>{
 try{const q=querySchema.parse(req.query);const terminalId=typeof req.query.terminalId==='string'?resourceId(req.query.terminalId,'TERMINAL_NOT_FOUND'):undefined;if(terminalId&&!await Terminal.exists({_id:terminalId,organizationId:req.organization!.id}))throw new AppError(404,'TERMINAL_NOT_FOUND','Terminal not found');await list(res,Berth,req.organization!.id,q,['name','code'],terminalId?{terminalId}:{});}catch(e){next(e);}
});
registryRouter.post('/:organizationId/berths',requireOrganizationMembership,async(req,res,next)=>{
 try{canManage(req);const input=berthInput.parse(req.body);const [port,terminal]=await Promise.all([Port.findOne({_id:input.portId,organizationId:req.organization!.id,status:'active'}),Terminal.findOne({_id:input.terminalId,portId:input.portId,organizationId:req.organization!.id,status:'active'})]);if(!port||!terminal)throw new AppError(404,'TERMINAL_NOT_FOUND','Active terminal for this port not found');const item=await Berth.create({...input,organizationId:req.organization!.id});res.status(201).json({data:{item}});}catch(e){next(e);}
});
registryRouter.get('/:organizationId/vessels',requireOrganizationMembership,async(req,res,next)=>{
 try{await list(res,Vessel,req.organization!.id,querySchema.parse(req.query),['name','imo','mmsi','callSign']);}catch(e){next(e);}
});
registryRouter.post('/:organizationId/vessels',requireOrganizationMembership,async(req,res,next)=>{
 try{canManage(req);const input=vesselInput.parse(req.body);const item=await Vessel.create({...input,organizationId:req.organization!.id});res.status(201).json({data:{item}});}catch(e){next(e);}
});
registryRouter.patch('/:organizationId/vessels/:vesselId',requireOrganizationMembership,async(req,res,next)=>{
 try{canManage(req);const id=resourceId(req.params.vesselId,'VESSEL_NOT_FOUND');const input=vesselInput.partial().parse(req.body);const item=await Vessel.findOneAndUpdate({_id:id,organizationId:req.organization!.id},input,{new:true,runValidators:true});if(!item)throw new AppError(404,'VESSEL_NOT_FOUND','Vessel not found');res.json({data:{item}});}catch(e){next(e);}
});
