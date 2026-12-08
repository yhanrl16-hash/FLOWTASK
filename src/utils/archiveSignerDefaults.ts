import type {ArchiveReportSelection} from './archiveReport';
export type ArchiveSignerDestination='archive'|'finance';
type StorageLike=Pick<Storage,'getItem'|'setItem'>;
const key=(userId:string,destination:ArchiveSignerDestination)=>'flowtask:archive-signers:v1:'+encodeURIComponent(userId)+':'+destination;
function normalize(value:unknown):ArchiveReportSelection{
 const input=value&&typeof value==='object'?value as ArchiveReportSelection:{};
 return {senderId:typeof input.senderId==='string'&&input.senderId.trim()?input.senderId:undefined,receiverId:typeof input.receiverId==='string'&&input.receiverId.trim()?input.receiverId:undefined};
}
export function readArchiveSignerDefaults(storage:StorageLike|undefined,userId:string,destination:ArchiveSignerDestination):ArchiveReportSelection{
 if(!storage||!userId)return {};
 try{return normalize(JSON.parse(storage.getItem(key(userId,destination))||'null'));}catch{return {};}
}
export function saveArchiveSignerDefaults(storage:StorageLike|undefined,userId:string,destination:ArchiveSignerDestination,selection:ArchiveReportSelection):boolean{
 if(!storage||!userId)return false;
 try{storage.setItem(key(userId,destination),JSON.stringify(normalize(selection)));return true;}catch{return false;}
}
