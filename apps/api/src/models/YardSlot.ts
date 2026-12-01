import mongoose, { Schema, model, type Model, type Types } from 'mongoose';
export interface YardSlotDocument {
 organizationId:Types.ObjectId; portId:Types.ObjectId; terminalId:Types.ObjectId;
 code:string; zone:string; capacity:number; status:'active'|'blocked';
}
const schema=new Schema<YardSlotDocument>({
 organizationId:{type:Schema.Types.ObjectId,ref:'Organization',required:true,index:true},
 portId:{type:Schema.Types.ObjectId,ref:'Port',required:true},
 terminalId:{type:Schema.Types.ObjectId,ref:'Terminal',required:true},
 code:{type:String,required:true,trim:true,uppercase:true,maxlength:24},
 zone:{type:String,required:true,trim:true,maxlength:40},
 capacity:{type:Number,required:true,min:1,max:100},
 status:{type:String,enum:['active','blocked'],default:'active',required:true}
},{timestamps:true,versionKey:false});
schema.index({organizationId:1,terminalId:1,code:1},{unique:true});
export const YardSlot:Model<YardSlotDocument>=(mongoose.models.YardSlot as Model<YardSlotDocument>|undefined)??model<YardSlotDocument>('YardSlot',schema);
