export type ConfirmedProcessDocument={id:string;document:Record<string,unknown>};
export type ConfirmedProcessBackup={capturedAt:string;documents:ConfirmedProcessDocument[]};
export type ProcessBackupEntry={id:string;sha256:string;fileId:string;filename:string};
export type ProcessBackupManifest={format:'flowtask-process-backup-v1';complete:true;capturedAt:string;createdAt:string;generation:string;previousManifestId:string|null;count:number;entries:ProcessBackupEntry[];removedIds:string[]};
export type PreparedBackupRecord={id:string;sha256:string;filename:string;json:string};

export function captureConfirmedProcessDocuments(docs:readonly {id:string;data:()=>Record<string,unknown>}[],capturedAt=new Date().toISOString(),copies?:WeakMap<object,ConfirmedProcessDocument>):ConfirmedProcessBackup|null{
 const seen=new Set<string>();const documents:ConfirmedProcessDocument[]=[];
 for(const doc of docs){
  const data=doc.data(),task=data.task as {id?:unknown}|undefined;
  if(!doc.id||seen.has(doc.id)||!task||task.id!==doc.id)return null;
  seen.add(doc.id);
  // Copy server documents in full, preserving the task, nested history, and metadata.
  let copy=copies?.get(doc);
  if(!copy){
    copy={id:doc.id,document:JSON.parse(JSON.stringify(data))};
    copies?.set(doc,copy);
  }
  documents.push(copy);
 }
 return {capturedAt,documents:documents.sort((a,b)=>a.id.localeCompare(b.id))};
}
export async function prepareBackupRecords(snapshot:ConfirmedProcessBackup):Promise<PreparedBackupRecord[]>{
 if(!snapshot.documents.length)throw Error('A base confirmada está vazia. O backup anterior será preservado.');
 return Promise.all(snapshot.documents.map(async row=>{
  const json=JSON.stringify({format:'flowtask-process-document-v1',documentId:row.id,document:row.document},null,2);
  const bytes=new TextEncoder().encode(json);
  const hash=await crypto.subtle.digest('SHA-256',bytes);
  const sha256=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
  return {id:row.id,sha256,filename:'processo-'+encodeURIComponent(row.id)+'-'+sha256.slice(0,16)+'.json',json};
 }));
}
export function changedBackupRecords(records:PreparedBackupRecord[],previous:readonly ProcessBackupEntry[]){
 const prior=new Map(previous.map(p=>[p.id,p.sha256]));
 return records.filter(record=>prior.get(record.id)!==record.sha256);
}
export function buildProcessBackupManifest(snapshot:ConfirmedProcessBackup,generation:string,entries:ProcessBackupEntry[],previous:readonly ProcessBackupEntry[],previousManifestId:string|null,createdAt=new Date().toISOString()):ProcessBackupManifest{
 const ids=new Set(snapshot.documents.map(row=>row.id));
 if(!ids.size||entries.length!==ids.size||new Set(entries.map(row=>row.id)).size!==ids.size||entries.some(row=>!ids.has(row.id)||!row.fileId||!row.sha256))throw Error('Manifesto incompleto. Nenhum backup completo será registrado.');
 return {format:'flowtask-process-backup-v1',complete:true,capturedAt:snapshot.capturedAt,createdAt,generation,previousManifestId,count:ids.size,entries:[...entries].sort((a,b)=>a.id.localeCompare(b.id)),removedIds:previous.filter(p=>!ids.has(p.id)).map(p=>p.id).sort()};
}
