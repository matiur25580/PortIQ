import mongoose, { Schema, model, type Model, type Types } from 'mongoose';
export interface GateEventDocument {
 organizationId:Types.ObjectId; containerId:Types.ObjectId; appointmentId?:Types.ObjectId; direction:'in'|'out';
 occurredAt:Date; vehicleReference?:string; driverReference?:string; recordedBy:Types.ObjectId;
}
const schema=new Schema<GateEventDocument>({
 organizationId:{type:Schema.Types.ObjectId,ref:'Organization',required:true,index:true},
 containerId:{type:Schema.Types.ObjectId,ref:'Container',required:true},
 appointmentId:{type:Schema.Types.ObjectId,ref:'GateAppointment'},
 direction:{type:String,enum:['in','out'],required:true},
 occurredAt:{type:Date,required:true,default:Date.now},
 vehicleReference:{type:String,trim:true,maxlength:80},
 driverReference:{type:String,trim:true,maxlength:120},
 recordedBy:{type:Schema.Types.ObjectId,ref:'User',required:true}
},{timestamps:true,versionKey:false});
schema.index({organizationId:1,containerId:1,occurredAt:-1});
export const GateEvent:Model<GateEventDocument>=(mongoose.models.GateEvent as Model<GateEventDocument>|undefined)??model<GateEventDocument>('GateEvent',schema);
