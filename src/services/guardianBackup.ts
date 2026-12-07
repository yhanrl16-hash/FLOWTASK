import {auth} from './googleAuth';
import {workerCall} from './calendarConnection';
import {requireOfficialAdmin} from './driveProcessBackup';
import type {ProcessTask} from '../types';

export const GUARDIAN_FORMAT='FLOWTASK_PROCESS_SNAPSHOT_V1';
export const GUARDIAN_BACKUP_INTERVAL=15*60*1000;
const key=(uid:string)=>'flowtask_guardian_backup_v1:'+encodeURIComponent(uid);
export type BackupSettings={folderId:string;enabled:boolean;lastAt:string;lastHash:string;lastFileId:string};
const defaults=():BackupSettings=>({folderId:'',enabled:false,lastAt:'',lastHash:'',lastFileId:''});
export function readGuardianBackup(uid:string):BackupSettings{
 try{const x=JSON.parse(localStorage.getItem(key(uid))||'null');if(!x||typeof x.folderId!=='string')return defaults();return {folderId:x.folderId,enabled:x.enabled===true,lastAt:String(x.lastAt||''),lastHash:String(x.lastHash||''),lastFileId:String(x.lastFileId||'')};}catch{return defaults();}
}
export function saveGuardianBackupSettings(uid:string,settings:BackupSettings){localStorage.setItem(key(uid),JSON.stringify(settings));}
async function driveToken(uid:string){
 await requireOfficialAdmin(uid);
 if(auth.currentUser?.uid!==uid)throw Error('Sessão alterada. Backup interrompido.');
 const {data}=await workerCall<{accessToken:string}>('token');
 if(auth.currentUser?.uid!==uid||!data.accessToken)throw Error('Autorização do Drive indisponível.');
 return data.accessToken;
}
export async function verifyGuardianFolder(uid:string,folderId:string){
 if(!/^[\w-]{10,200}$/.test(folderId))throw Error('Identificador de pasta inválido.');
 const token=await driveToken(uid);
 const r=await fetch('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(folderId)+'?fields=id,mimeType,trashed,ownedByMe,shared,capabilities(canAddChildren)',{headers:{Authorization:'Bearer '+token}});
 if(!r.ok)throw Error('O OAuth do FLOWTASK ainda não tem acesso a esta pasta (HTTP '+r.status+'). Autorize a pasta neste aplicativo ou crie uma pasta pelo FLOWTASK.');
 const folder=await r.json();
 if(folder.mimeType!=='application/vnd.google-apps.folder'||folder.trashed||folder.ownedByMe!==true||folder.shared!==false||folder.capabilities?.canAddChildren!==true||auth.currentUser?.uid!==uid)throw Error('Pasta não confirmada como privada, de propriedade da conta e autorizada para gravação.');
 return folderId;
}
export async function createGuardianFolder(uid:string){
 const token=await driveToken(uid);
 const response=await fetch('https://www.googleapis.com/drive/v3/files?fields=id,name',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({name:'FLOWTASK - Backup de contingência',mimeType:'application/vnd.google-apps.folder',description:'Backups privados, somente para recuperação e consulta autorizada.'})});
 if(!response.ok)throw Error('Não foi possível criar a pasta privada no Drive (HTTP '+response.status+').');
 const result=await response.json();
 if(typeof result.id!=='string'||auth.currentUser?.uid!==uid)throw Error('Não foi possível confirmar a pasta criada.');
 return result.id as string;
}
async function digest(text:string){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),b=>b.toString(16).padStart(2,'0')).join('');}
export async function makeGuardianSnapshot(tasks:readonly ProcessTask[]){
 const sorted=[...tasks].sort((a,b)=>a.id.localeCompare(b.id));
 if(sorted.some(t=>!t.id)||new Set(sorted.map(t=>t.id)).size!==sorted.length)throw Error('Identificadores inválidos ou duplicados no backup.');
 const payload=JSON.stringify(sorted);
 return {format:GUARDIAN_FORMAT,capturedAt:new Date().toISOString(),count:sorted.length,sha256:await digest(payload),processes:JSON.parse(payload) as ProcessTask[]};
}
/** Only receives a complete server-confirmed snapshot, never local drafts. */
export async function uploadGuardianSnapshot(uid:string,folderId:string,snapshot:Awaited<ReturnType<typeof makeGuardianSnapshot>>){
 if(!/^[\w-]{10,200}$/.test(folderId))throw Error('Configure uma pasta de backup válida.');
 const token=await driveToken(uid);
 const folderResponse=await fetch('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(folderId)+'?fields=id,mimeType,trashed,ownedByMe,shared,capabilities(canAddChildren)',{headers:{Authorization:'Bearer '+token}});
 if(!folderResponse.ok)throw Error('Não foi possível confirmar a privacidade da pasta de contingência.');
 const folder=await folderResponse.json();
 if(folder.mimeType!=='application/vnd.google-apps.folder'||folder.trashed||folder.ownedByMe!==true||folder.shared!==false||folder.capabilities?.canAddChildren!==true||auth.currentUser?.uid!==uid)throw Error('A pasta precisa permanecer privada e pertencer à conta autorizada.');
 if(!snapshot.count)throw Error('Base vazia: backup anterior preservado.');
 const body=new Blob([JSON.stringify(snapshot)],{type:'application/json'});
 if(body.size>20*1024*1024)throw Error('Backup superior a 20 MB; requer divisão em volumes antes de publicar.');
 const metadata={name:'FLOWTASK-PROCESSOS-'+snapshot.capturedAt.replace(/[:.]/g,'-')+'-'+crypto.randomUUID()+'.json',parents:[folderId],mimeType:'application/json',appProperties:{format:GUARDIAN_FORMAT}};
 const init=await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,size,createdTime',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json','X-Upload-Content-Type':'application/json','X-Upload-Content-Length':String(body.size)},body:JSON.stringify(metadata)});
 if(!init.ok)throw Error('Drive não iniciou o backup (HTTP '+init.status+').');
 const location=init.headers.get('Location');
 if(!location||new URL(location).origin!=='https://www.googleapis.com')throw Error('Sessão de upload inválida.');
 if(auth.currentUser?.uid!==uid)throw Error('Sessão alterada antes do envio.');
 const uploaded=await fetch(location,{method:'PUT',headers:{'Content-Type':'application/json'},body});
 if(!uploaded.ok)throw Error('Drive não confirmou o backup (HTTP '+uploaded.status+').');
 const file=await uploaded.json();
 if(!file.id||Number(file.size)!==body.size)throw Error('Tamanho do arquivo não confirmado pelo Drive.');
 return String(file.id);
}
