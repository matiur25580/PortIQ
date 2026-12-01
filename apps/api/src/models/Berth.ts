import mongoose, { Schema, model, type Model, type Types } from 'mongoose';
export interface BerthDocument { organizationId:Types.ObjectId; portId:Types.ObjectId; terminalId:Types.ObjectId; code:string; name:string; lengthMeters:number; maxDraftMeters:number; status:'available'|'restricted'|'inactive'; }
const schema=new Schema<BerthDocument>({
 organizationId:{type:Schema.Types.ObjectId,ref:'Organization',required:true,index:true},
 portId:{type:Schema.Types.ObjectId,ref:'Port',required:true},
 terminalId:{type:Schema.Types.ObjectId,ref:'Terminal',required:true},
 code:{type:String,required:true,trim:true,uppercase:true,maxlength:20},
 name:{type:String,required:true,trim:true,minlength:2,maxlength:120},
 lengthMeters:{type:Number,required:true,min:1,max:2000},
 maxDraftMeters:{type:Number,required:true,min:0.1,max:50},
 status:{type:String,enum:['available','restricted','inactive'],default:'available',required:true}
},{timestamps:true,versionKey:false});
schema.index({organizationId:1,terminalId:1,code:1},{unique:true});
schema.index({organizationId:1,portId:1,status:1});
export const Berth:Model<BerthDocument>=(mongoose.models.Berth as Model<BerthDocument>|undefined)??model<BerthDocument>('Berth',schema);