import {GoogleAuthProvider,reauthenticateWithPopup} from 'firebase/auth';
import {doc,getDocFromServer} from 'firebase/firestore';
import {auth} from './googleAuth';
import {accessDb} from './accountAccess';
import {hasAcceptedCurrentPolicy} from './policyAcceptance';
import type {AccountProfile,Department} from './accessPolicy';
import {canAccess,normalizeEmail} from './accessPolicy';
import {prepareBackupRecords,changedBackupRecords,buildProcessBackupManifest,type ConfirmedProcessBackup,type ProcessBackupEntry,type ProcessBackupManifest} from '../utils/driveProcessBackup';

export type DriveBackupConnection={uid:string;accessToken:string;expiresAt:number};
export type DriveBackupVersion={manifest:ProcessBackupManifest;manifestId:string;folderId:string;rootId:string;changed:number};
type DriveFile={id:string;name?:string;ownedByMe?:boolean;shared?:boolean;trashed?:boolean};
const API='https://www.googleapis.com/drive/v3/files';
const FOLDER='application/vnd.google-apps.folder';
const FIELDS='id,name,ownedByMe,shared,trashed';
const ROOT_NAME='FLOWTASK - BACKUP';
const ROOT_TAG='flowtask-process-backup-v1';

function session(connection:DriveBackupConnection){
 if(!auth.currentUser?.emailVerified||auth.currentUser.uid!==connection.uid)throw Error('Sessão alterada. Reconecte a conta de backup.');
 if(Date.now()>=connection.expiresAt)throw Error('Autorização do Drive expirada. Reconecte a conta.');
}
export async function requireOfficialAdmin(uid:string){
 const user=auth.currentUser;
 if(!user?.emailVerified||!user.email||user.uid!==uid)throw Error('Sessão não confirmada.');
 const profile=await getDocFromServer(doc(accessDb,'flowtaskAccounts',uid));
 const actor=profile.data() as AccountProfile|undefined;
 if(!profile.exists()||!actor?.active||actor.id!==uid||actor.role!=='Administrador'||normalizeEmail(actor.email)!==normalizeEmail(user.email))throw Error('Backup integral exige administrador ativo confirmado no Firestore.');
 const dept=await getDocFromServer(doc(accessDb,'flowtaskDepartments',actor.departmentId));
 if(!dept.exists()||!canAccess(actor,true,[dept.data() as Department])||!(await hasAcceptedCurrentPolicy(uid)))throw Error('Departamento ou políticas de acesso não confirmados.');
 if(auth.currentUser?.uid!==uid)throw Error('Sessão alterada.');
}
/** Explicit Google consent, same Firebase identity; never requests access to all Drive files. */
export async function connectProcessBackupDrive():Promise<DriveBackupConnection>{
 const user=auth.currentUser;
 if(!user?.emailVerified||!user.email)throw Error('Entre com uma conta Google verificada.');
 const provider=new GoogleAuthProvider();
 provider.addScope('https://www.googleapis.com/auth/drive.file');
 provider.setCustomParameters({login_hint:user.email,prompt:'consent'});
 const result=await reauthenticateWithPopup(user,provider);
 const accessToken=GoogleAuthProvider.credentialFromResult(result)?.accessToken;
 if(!accessToken||auth.currentUser?.uid!==user.uid||result.user.uid!==user.uid)throw Error('Não foi possível autorizar o Drive da mesma conta.');
 const connection={uid:user.uid,accessToken,expiresAt:Date.now()+45*60*1000};
 await requireOfficialAdmin(connection.uid);
 session(connection);
 return connection;
}
async function drive<T>(connection:DriveBackupConnection,url:string,init:RequestInit={}):Promise<T>{
 session(connection);
 const response=await fetch(url,{...init,headers:{...init.headers,Authorization:'Bearer '+connection.accessToken}});
 session(connection);
 if(!response.ok){
  if(response.status===401)throw Error('Autorização do Google Drive expirada. Reconecte a conta.');
  if(response.status===403)throw Error('Google Drive recusou a operação. Confira a Drive API, a autorização e o armazenamento disponível.');
  if(response.status===429)throw Error('Limite da API Google Drive atingido. Nenhum backup incompleto será marcado como concluído.');
  throw Error('Falha no Google Drive (HTTP '+response.status+').');
 }
 return await response.json() as T;
}
function privateFile(file:DriveFile):DriveFile{
 if(!file.id||file.ownedByMe!==true||file.shared!==false||file.trashed===true)throw Error('O arquivo ou pasta não está confirmado como privado e pertencente à conta autorizada.');
 return file;
}
async function createFolder(connection:DriveBackupConnection,name:string,parent?:string,root=false){
 const file=await drive<DriveFile>(connection,API+'?fields='+FIELDS,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,mimeType:FOLDER,...(parent?{parents:[parent]}:{}),...(root?{appProperties:{flowtaskBackup:ROOT_TAG}}:{})})});
 return privateFile(file);
}
async function rootFolder(connection:DriveBackupConnection){
 const q="'root' in parents and trashed = false and mimeType = '"+FOLDER+"' and appProperties has { key='flowtaskBackup' and value='"+ROOT_TAG+"' }";
 let pageToken:string|undefined;const found:DriveFile[]=[];
 do{
  const params=new URLSearchParams({q,spaces:'drive',pageSize:'100',fields:'nextPageToken,files('+FIELDS+')'});
  if(pageToken)params.set('pageToken',pageToken);
  const result=await drive<{files?:DriveFile[];nextPageToken?:string}>(connection,API+'?'+params);
  found.push(...(result.files||[]));pageToken=result.nextPageToken;
 }while(pageToken);
 const owned=found.filter(f=>f.ownedByMe===true&&f.shared===false&&!f.trashed&&f.id);
 if(found.length&&!owned.length)throw Error('A pasta de backup existente não é privada. Revise o compartilhamento antes de continuar.');
 return owned[0]||await createFolder(connection,ROOT_NAME,undefined,true);
}
async function uploadJson(connection:DriveBackupConnection,parent:string,name:string,json:string){
 const boundary='flowtask_'+crypto.randomUUID().replace(/-/g,'');
 const metadata=JSON.stringify({name,mimeType:'application/json',parents:[parent]});
 const body=new Blob(['--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n',metadata,'\r\n--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n',json,'\r\n--'+boundary+'--\r\n']);
 if(body.size>5*1024*1024)throw Error('Arquivo acima do limite desta integração. Backup não concluído.');
 return privateFile(await drive<DriveFile>(connection,'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields='+FIELDS,{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},body}));
}

/** Append-only backup: old files are never replaced, restored or deleted. The
 * complete manifest is uploaded last, only after all referenced files exist. */
export async function backupConfirmedProcesses(connection:DriveBackupConnection,snapshot:ConfirmedProcessBackup,previous:DriveBackupVersion|null,force=false,progress?:(done:number,total:number)=>void):Promise<DriveBackupVersion|null>{
 session(connection);
 const records=await prepareBackupRecords(snapshot);
 const prior=previous?.manifest.entries||[];
 const changed=changedBackupRecords(records,prior);
 if(!force&&previous&&!changed.length&&prior.length===records.length)return null;
 await requireOfficialAdmin(connection.uid);
 session(connection);
 const root=await rootFolder(connection);
 if(previous&&root.id!==previous.rootId)throw Error('A pasta de backup mudou. Reconecte para criar uma cópia integral.');
 // Check the existing parent immediately before sending data.
 privateFile(await drive<DriveFile>(connection,API+'/'+encodeURIComponent(root.id)+'?fields='+FIELDS));
 const generation=new Date().toISOString().replace(/[:.]/g,'-')+'_'+crypto.randomUUID().slice(0,8);
 const folder=await createFolder(connection,'Versao_'+generation,root.id);
 const entries:ProcessBackupEntry[]=[];
 const priorMap=new Map(prior.map(row=>[row.id,row]));
 const write=force?records:changed;
 const writeIds=new Set(write.map(row=>row.id));
 for(const record of records){
  if(!writeIds.has(record.id)){
   const saved=priorMap.get(record.id);
   if(!saved)throw Error('Referência anterior ausente.');
   // A deleted or newly shared file must not be declared present in a complete manifest.
   privateFile(await drive<DriveFile>(connection,API+'/'+encodeURIComponent(saved.fileId)+'?fields='+FIELDS));
   entries.push(saved);
  }else{
   const file=await uploadJson(connection,folder.id,record.filename,record.json);
   entries.push({id:record.id,sha256:record.sha256,fileId:file.id,filename:record.filename});
  }
  progress?.(entries.length,records.length);
 }
 const manifest=buildProcessBackupManifest(snapshot,generation,entries,prior,previous?.manifestId||null);
 const file=await uploadJson(connection,folder.id,'manifesto-completo.json',JSON.stringify(manifest,null,2));
 return {manifest,manifestId:file.id,folderId:folder.id,rootId:root.id,changed:write.length};
}
