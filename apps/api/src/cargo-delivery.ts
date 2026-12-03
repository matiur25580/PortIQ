export type HandoverInput={expectedPackages:number;deliveredPackages:number;appointmentAt:Date|string;actualHandoverAt:Date|string;recipientRole:string;recipientReference:string;disputed?:boolean};
export function classifyHandover(input:HandoverInput){
 const blockers:string[]=[];
 if(!Number.isInteger(input.deliveredPackages)||input.deliveredPackages<0||input.deliveredPackages>input.expectedPackages)blockers.push('Delivered package count must be a whole number between zero and expected packages.');
 if(!input.recipientRole.trim()||!input.recipientReference.trim())blockers.push('Recipient role and reference are required.');
 const appointment=new Date(input.appointmentAt).getTime(),actual=new Date(input.actualHandoverAt).getTime();
 if(!Number.isFinite(appointment)||!Number.isFinite(actual))blockers.push('Appointment and actual handover timestamps must be valid.');
 if(blockers.length)return {valid:false as const,blockers,classification:'exception' as const,variancePackages:input.expectedPackages-input.deliveredPackages};
 const variancePackages=input.expectedPackages-input.deliveredPackages;
 const late=actual>appointment;
 const classification=input.disputed?'disputed':variancePackages>0?'partial':late?'exception':'completed';
 return {valid:true as const,blockers:[] as string[],classification,variancePackages,requiresReview:classification!=='completed'};
}
export function canReviewDelivery(input:{status:string;creatorId:string;reviewerId:string;decision:string;rationale:string;expectedVersion:number;version:number}){
 return ['handed_over','under_review','disputed'].includes(input.status)&&input.creatorId!==input.reviewerId&&['accept','reject','request_correction'].includes(input.decision)&&input.rationale.trim().length>=10&&input.rationale.trim().length<=1000&&input.expectedVersion===input.version;
}
