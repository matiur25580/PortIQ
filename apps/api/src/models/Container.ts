import mongoose, { Schema, model, type Model, type Types } from 'mongoose';
export interface ContainerDocument {
  organizationId:Types.ObjectId; number:string; isoType:string; owner?:string;
  grossWeightKg:number; status:'empty'|'full'|'hold'|'released'; yardSlotId?:Types.ObjectId;
}
const schema=new Schema<ContainerDocument>({
 organizationId:{type:Schema.Types.ObjectId,ref:'Organization',required:true,index:true},
 number:{type:String,required:true,trim:true,uppercase:true,match:/^[A-Z]{4}[0-9]{7}$/},
 isoType:{type:String,required:true,trim:true,uppercase:true,match:/^[0-9]{2}[A-Z0-9]{2}$/},
 owner:{type:String,trim:true,maxlength:120},
 grossWeightKg:{type:Number,required:true,min:0,max:100000},
 status:{type:String,enum:['empty','full','hold','released'],default:'empty',required:true},
 yardSlotId:{type:Schema.Types.ObjectId,ref:'YardSlot'}
},{timestamps:true,versionKey:false});
schema.index({organizationId:1,number:1},{unique:true});
schema.index({organizationId:1,status:1});
schema.index({organizationId:1,yardSlotId:1});
export const Container:Model<ContainerDocument>=(mongoose.models.Container as Model<ContainerDocument>|undefined)??model<ContainerDocument>('Container',schema);
