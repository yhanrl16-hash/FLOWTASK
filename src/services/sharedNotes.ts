import {collection,deleteDoc,doc,onSnapshot,runTransaction,serverTimestamp,setDoc,updateDoc} from 'firebase/firestore';
import {accessDb} from './accountAccess';
import {auth} from './googleAuth';

export const LEGACY_NOTES_KEY='flowtask_calendar_notes_v1';
export const NOTES_MIGRATION_PREFIX='flowtask_notes_migrated_uid_';
export type UserNote={id:string;title:string;content:string;color:string;priority?:boolean;updatedAt:string;updatedById?:string;updatedByName?:string};
export type NotePatch=Partial<Pick<UserNote,'title'|'content'|'color'|'priority'>>;
/** Paleta única do frontend. Espelhar os hexadecimais em firestore.rules antes de publicar. */
export const NOTE_COLORS=[
 {name:'Amarelo',value:'#fde68a'},
 {name:'Verde',value:'#a7f3d0'},
 {name:'Azul',value:'#bfdbfe'},
 {name:'Rosa',value:'#fbcfe8'},
 {name:'Roxo',value:'#ddd6fe'},
 {name:'Laranja',value:'#fed7aa'},
 {name:'Céu',value:'#bae6fd'},
 {name:'Turquesa',value:'#99f6e4'},
 {name:'Limão',value:'#d9f99d'},
 {name:'Ouro',value:'#fef08a'},
 {name:'Lilás',value:'#f5d0fe'},
 {name:'Coral',value:'#fecdd3'},
 {name:'Menta',value:'#bbf7d0'},
 {name:'Cinza',value:'#cbd5e1'},
 {name:'Pêssego',value:'#fed7c3'},
 {name:'Violeta',value:'#c4b5fd'},
 {name:'Ciano',value:'#a5f3fc'},
 {name:'Areia',value:'#e7e5e4'},
] as const;
const COLORS:readonly string[]=NOTE_COLORS.map(color=>color.value);
const NOTES_COLLECTION='flowtaskSharedNotes';
const ID_PATTERN=/^[A-Za-z0-9_-]{1,100}$/;
const isNote=(value:unknown):value is UserNote=>{
 if(!value||typeof value!=='object')return false;
 const n=value as Partial<UserNote>;
 return typeof n.id==='string'&&ID_PATTERN.test(n.id)&&
  typeof n.title==='string'&&n.title.length<=100&&
  typeof n.content==='string'&&n.content.length<=10000&&
  typeof n.color==='string'&&COLORS.includes(n.color)&&
  (n.priority===undefined||typeof n.priority==='boolean');
};
function ensureOwner(uid:string){
 if(!uid||auth.currentUser?.uid!==uid)throw Error('A conta autenticada mudou. Entre novamente para sincronizar suas notas.');
}
// Todos os membros ativos trabalham no mesmo quadro compartilhado.
const noteCollection=(_uid:string)=>collection(accessDb,NOTES_COLLECTION);
const noteRef=(uid:string,id:string)=>{
 if(!ID_PATTERN.test(id))throw Error('Identificador da nota inválido.');
 return doc(noteCollection(uid),id);
};
export function legacyNotesFromBrowser():UserNote[]{
 try{
  const parsed:unknown=JSON.parse(localStorage.getItem(LEGACY_NOTES_KEY)||'[]');
  if(!Array.isArray(parsed))return [];
  return [...new Map(parsed.filter(isNote).map(note=>[note.id,{...note,updatedAt:note.updatedAt||new Date(0).toISOString()}])).values()];
 }catch{return [];}
}
export function noteMigrationDone(uid:string):boolean{
 try{return localStorage.getItem(NOTES_MIGRATION_PREFIX+uid)==='done';}catch{return false;}
}
/**
 * Escuta em tempo real o quadro de notas da equipe, acessível somente a membros ativos.
 */
export function watchUserNotes(uid:string,onData:(notes:UserNote[],confirmed:boolean)=>void,onError:(error:Error)=>void){
 ensureOwner(uid);
 return onSnapshot(noteCollection(uid),{includeMetadataChanges:true},snapshot=>{
  const notes=snapshot.docs.flatMap(entry=>{
   const data=entry.data();
   const item:UserNote={
    id:entry.id,title:data.title,content:data.content,color:data.color,
    priority:data.priority===true,
    updatedAt:typeof data.updatedAt?.toDate==='function'?data.updatedAt.toDate().toISOString():'',
    updatedById:typeof data.updatedById==='string'?data.updatedById:undefined,
    updatedByName:typeof data.updatedByName==='string'?data.updatedByName:undefined,
   };
   return isNote(item)?[item]:[];
  });
  notes.sort((a,b)=>Number(b.priority===true)-Number(a.priority===true)||b.updatedAt.localeCompare(a.updatedAt)||a.id.localeCompare(b.id));
  onData(notes,!snapshot.metadata.fromCache);
 },onError);
}
export function newUserNote():UserNote{
 const id=typeof crypto!=='undefined'&&typeof crypto.randomUUID==='function'
  ?crypto.randomUUID():'note-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9);
 return {id,title:'',content:'',color:COLORS[0],priority:false,updatedAt:new Date().toISOString()};
}
export async function createUserNote(uid:string,note:UserNote,actorName:string){
 ensureOwner(uid);
 if(!isNote(note))throw Error('Nota inválida. Verifique o tamanho ou a cor.');
 const ref=noteRef(uid,note.id);
 await setDoc(ref,{title:note.title,content:note.content,color:note.color,priority:note.priority===true,
  createdAt:serverTimestamp(),updatedAt:serverTimestamp(),
  updatedById:uid,updatedByName:actorName});
}
export async function patchUserNote(uid:string,id:string,patch:NotePatch,actorName:string){
 ensureOwner(uid);
 if(!ID_PATTERN.test(id))throw Error('Nota inválida.');
 const allowed=Object.keys(patch);
 if(!allowed.length||allowed.some(key=>!['title','content','color','priority'].includes(key)))throw Error('Campos de nota inválidos.');
 if('title'in patch&&(typeof patch.title!=='string'||patch.title.length>100)||
    'content'in patch&&(typeof patch.content!=='string'||patch.content.length>10000)||
    'color'in patch&&(typeof patch.color!=='string'||!COLORS.includes(patch.color))||
    'priority'in patch&&typeof patch.priority!=='boolean')
   throw Error('Nota excede os limites permitidos.');
 await updateDoc(noteRef(uid,id),{...patch,updatedAt:serverTimestamp(),updatedById:uid,updatedByName:actorName});
}
export async function deleteUserNote(uid:string,id:string){
 ensureOwner(uid);
 await deleteDoc(noteRef(uid,id));
}
/**
 * Migração explícita porque o cache antigo era compartilhado entre logins no
 * mesmo navegador, sem UID. Nunca atribuir silenciosamente notas de outro usuário.
 * Uma transação por ID impede que o importador substitua notas já sincronizadas.
 */
export async function importLegacyNotesForUser(uid:string,notes:readonly UserNote[]):Promise<number>{
 ensureOwner(uid);
 let count=0;
 for(const note of notes){
  if(!isNote(note))continue;
  const added=await runTransaction(accessDb,async tx=>{
   const ref=noteRef(uid,note.id),snapshot=await tx.get(ref);
   if(snapshot.exists())return false;
   tx.set(ref,{title:note.title,content:note.content,color:note.color,
    priority:note.priority===true,createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
   return true;
  });
  if(added)count++;
 }
 try{localStorage.setItem(NOTES_MIGRATION_PREFIX+uid,'done');}catch{/* Cópia antiga preservada. */}
 return count;
}
