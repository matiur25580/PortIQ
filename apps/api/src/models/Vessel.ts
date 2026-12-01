import mongoose, { Schema, model, type Model, type Types } from 'mongoose';
export interface VesselDocument { organizationId:Types.ObjectId; name:string; imo:string; mmsi?:string; callSign?:string; vesselType:'container'|'bulk'|'tanker'|'general_cargo'|'passenger'|'other'; flag:string; lengthMeters:number; beamMeters:number; maxDraftMeters:number; status:'active'|'inactive'; }
const schema=new Schema<VesselDocument>({
 organizationId:{type:Schema.Types.ObjectId,ref:'Organization',required:true,index:true},
 name:{type:String,required:true,trim:true,minlength:2,maxlength:140},
 imo:{type:String,required:true,trim:true,match:/^IMO[0-9]{7}$/},
 mmsi:{type:String,trim:true,match:/^[0-9]{9}$/},
 callSign:{type:String,trim:true,uppercase:true,maxlength:12},
 vesselType:{type:String,enum:['container','bulk','tanker','general_cargo','passenger','other'],required:true},
 flag:{type:String,required:true,trim:true,minlength:2,maxlength:80},
 lengthMeters:{type:Number,required:true,min:1,max:500},
 beamMeters:{type:Number,required:true,min:1,max:100},
 maxDraftMeters:{type:Number,required:true,min:0.1,max:35},
 status:{type:String,enum:['active','inactive'],default:'active',required:true}
},{timestamps:true,versionKey:false});
schema.index({organizationId:1,imo:1},{unique:true});
schema.index({organizationId:1,mmsi:1},{unique:true,sparse:true});
schema.index({organizationId:1,name:1});
export const Vessel:Model<VesselDocument>=(mongoose.models.Vessel as Model<VesselDocument>|undefined)??model<VesselDocument>('Vessel',schema);