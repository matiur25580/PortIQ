import mongoose, { Schema, model, type Model, type Types } from 'mongoose';
export interface PortDocument { organizationId: Types.ObjectId; code: string; name: string; country: string; unlocode?: string; timezone: string; status: 'active' | 'inactive'; }
const schema = new Schema<PortDocument>({
 organizationId:{type:Schema.Types.ObjectId,ref:'Organization',required:true,index:true},
 code:{type:String,required:true,trim:true,uppercase:true,minlength:2,maxlength:12},
 name:{type:String,required:true,trim:true,minlength:2,maxlength:140},
 country:{type:String,required:true,trim:true,minlength:2,maxlength:80},
 unlocode:{type:String,trim:true,uppercase:true,match:/^[A-Z]{2}[A-Z0-9]{3}$/},
 timezone:{type:String,required:true,trim:true,maxlength:80},
 status:{type:String,enum:['active','inactive'],default:'active',required:true}
},{timestamps:true,versionKey:false});
schema.index({organizationId:1,code:1},{unique:true});
schema.index({organizationId:1,unlocode:1},{unique:true,sparse:true});
export const Port:Model<PortDocument>=(mongoose.models.Port as Model<PortDocument>|undefined)??model<PortDocument>('Port',schema);
