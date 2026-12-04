import {collection,doc,getDocFromServer,getDocsFromServer,runTransaction} from 'firebase/firestore';
import {accessDb} from './accountAccess';
import type {AccountProfile} from './accessPolicy';
import {localBackupKeys,SHARED_RESTORE_FIELDS,SHARED_REFERENCE_PATHS,canRestoreSettingsRow,type SettingsBackupRow} from '../utils/settingsBackup';
function requireAdmin(actor:AccountProfile){if(!actor.active||actor.role!=='Administrador')throw Error('Somente administradores ativos podem gerenciar backups de configurações.');}
const own=(obj:object,key:string)=>Object.prototype.hasOwnProperty.call(obj,key);
export async function collectSettingsBackup(actor:AccountProfile):Promise<SettingsBackupRow[]>{
 requireAdmin(actor);const rows:SettingsBackupRow[]=[];
 const paths=[...Object.keys(SHARED_RESTORE_FIELDS),...SHARED_REFERENCE_PATHS];
 await Promise.all(paths.map(async path=>{try{const s=await getDocFromServer(doc(accessDb,path));rows.push(s.exists()?{scope:own(SHARED_RESTORE_FIELDS,path)?'shared':'reference',path,value:s.data()}:{scope:'notice',path,value:'Configuração não gravada no servidor'});}catch(e){rows.push({scope:'notice',path,value:'Leitura indisponível: '+String(e)});}}));
 for(const name of ['flowtaskAccounts','flowtaskDepartments','flowtaskJobTitles','flowtaskParticipants','flowtaskInvitations'] as const){
  try{const snap=await getDocsFromServer(collection(accessDb,name));
   for(const s of snap.docs){
    const d=s.data();
    const keys=name==='flowtaskAccounts'?['id','name','email','department','departmentId','jobTitle','role','active','canEditProcesses','processPermissions','createdAt','updatedAt']:name==='flowtaskInvitations'?['email','name','role','department','departmentId','jobTitle','active','claimedUid','updatedAt','canEditProcesses','processPermissions']:name==='flowtaskParticipants'?['id','name','department','jobTitle','functions','active','linkedUserId','createdAt','createdBy','updatedAt']:['id','name','active'];
    const value=Object.fromEntries(keys.filter(k=>d[k]!==undefined).map(k=>[k,d[k]]));
    rows.push({scope:'reference',path:name+'/'+s.id,value});
   }
   if(!snap.size)rows.push({scope:'notice',path:name,value:'Coleção sem registros'});
  }catch(e){rows.push({scope:'notice',path:name,value:'Leitura indisponível: '+String(e)});}
 }
 for(const key of localBackupKeys(actor.id)){try{const value=localStorage.getItem(key);rows.push(value===null?{scope:'notice',path:key,value:'Sem personalização gravada neste navegador'}:{scope:'local',path:key,value});}catch(e){rows.push({scope:'notice',path:key,value:'Leitura local indisponível: '+String(e)});}}
 return rows.sort((a,b)=>a.scope.localeCompare(b.scope)||a.path.localeCompare(b.path));
}
/** Cada grupo é aplicado separadamente para não alegar atomicidade entre navegador e servidor. */
export async function restoreSettingsBackup(rows:SettingsBackupRow[],actor:AccountProfile){
 requireAdmin(actor);if(!rows.length||rows.some(row=>!canRestoreSettingsRow(row,actor.id)))throw Error('Seleção inválida para restauração.');
 if(new Set(rows.map(r=>r.path)).size!==rows.length)throw Error('Configurações duplicadas.');
 const shared=rows.filter(r=>r.scope==='shared'),local=rows.filter(r=>r.scope==='local');
 if(shared.length&&local.length)throw Error('Restaure configurações locais e compartilhadas separadamente.');
 const now=new Date().toISOString();
 if(shared.length)await runTransaction(accessDb,async tx=>{
  const refs=shared.map(r=>doc(accessDb,r.path));await Promise.all(refs.map(ref=>tx.get(ref)));
  shared.forEach((r,i)=>{
   const data=r.value as Record<string,unknown>;
   const patch:Record<string,unknown>=Object.fromEntries(SHARED_RESTORE_FIELDS[r.path].map(k=>[k,data[k]]));
   if(r.path!=='flowtaskSettings/seasonalThemes')patch.updatedAt=now;
   if(['flowtaskSettings/seasonalThemes','flowtaskSettings/dashboardLayout','flowtaskSettings/slaWorkSchedule'].includes(r.path))patch.updatedBy=actor.id;
   tx.set(refs[i],patch);
  });
 });
 if(local.length){
  const prior=local.map(r=>[r.path,localStorage.getItem(r.path)] as const);
  try{for(const r of local)localStorage.setItem(r.path,r.value as string);}
  catch(e){for(const [key,value] of prior){if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value);}throw e;}
 }
 return rows.length;
}
