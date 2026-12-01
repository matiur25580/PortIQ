import mongoose, { Schema, model, type Model, type Types } from 'mongoose';

export type VesselCallStatus = 'scheduled' | 'arrived' | 'berthed' | 'departed' | 'cancelled';
export interface VesselCallDocument {
  organizationId: Types.ObjectId; vesselId: Types.ObjectId; portId: Types.ObjectId;
  terminalId: Types.ObjectId; berthId: Types.ObjectId; reference: string;
  eta: Date; etd: Date; ata?: Date; atd?: Date; status: VesselCallStatus; notes?: string;
}
const schema = new Schema<VesselCallDocument>({
  organizationId:{type:Schema.Types.ObjectId,ref:'Organization',required:true,index:true},
  vesselId:{type:Schema.Types.ObjectId,ref:'Vessel',required:true},
  portId:{type:Schema.Types.ObjectId,ref:'Port',required:true},
  terminalId:{type:Schema.Types.ObjectId,ref:'Terminal',required:true},
  berthId:{type:Schema.Types.ObjectId,ref:'Berth',required:true},
  reference:{type:String,required:true,trim:true,uppercase:true,maxlength:32},
  eta:{type:Date,required:true}, etd:{type:Date,required:true},
  ata:{type:Date}, atd:{type:Date},
  status:{type:String,enum:['scheduled','arrived','berthed','departed','cancelled'],default:'scheduled',required:true},
  notes:{type:String,trim:true,maxlength:1000}
},{timestamps:true,versionKey:false});
schema.index({organizationId:1,reference:1},{unique:true});
schema.index({organizationId:1,berthId:1,eta:1,etd:1,status:1});
schema.index({organizationId:1,vesselId:1,eta:-1});
export const VesselCall:Model<VesselCallDocument>=(mongoose.models.VesselCall as Model<VesselCallDocument>|undefined)??model<VesselCallDocument>('VesselCall',schema);
