import mongoose, { Schema, model, type Model, type Types } from 'mongoose';
export interface TerminalDocument { organizationId:Types.ObjectId; portId:Types.ObjectId; code:string; name:string; terminalType:'container'|'bulk'|'liquid'|'passenger'|'mixed'; gateAppointmentCapacity:number; status:'active'|'inactive'; }
const schema=new Schema<TerminalDocument>({
 organizationId:{type:Schema.Types.ObjectId,ref:'Organization',required:true,index:true},
 portId:{type:Schema.Types.ObjectId,ref:'Port',required:true},
 code:{type:String,required:true,trim:true,uppercase:true,maxlength:20},
 name:{type:String,required:true,trim:true,minlength:2,maxlength:140},
 terminalType:{type:String,enum:['container','bulk','liquid','passenger','mixed'],required:true},
 gateAppointmentCapacity:{type:Number,min:1,max:100,default:10,required:true},
 status:{type:String,enum:['active','inactive'],default:'active',required:true}
},{timestamps:true,versionKey:false});
schema.index({organizationId:1,portId:1,code:1},{unique:true});
schema.index({organizationId:1,portId:1,status:1});
export const Terminal:Model<TerminalDocument>=(mongoose.models.Terminal as Model<TerminalDocument>|undefined)??model<TerminalDocument>('Terminal',schema);