import {collection,deleteDoc,doc,onSnapshot,runTransaction,serverTimestamp,setDoc,updateDoc} from 'firebase/firestore';
import {accessDb} from './accountAccess';
import {auth} from './googleAuth';

export const LEGACY_NOTES_KEY='flowtask_calendar_notes_v1';
export const NOTES_MIGRATION_PREFIX='flowtask_notes_migrated_uid_';
export type NoteVisibility='public'|'private';
export type UserNote={visibility?:NoteVisibility;category?:string;id:string;title:string;content:string;color:string;priority?:boolean;archived?:boolean;updatedAt:string;updatedById?:string;updatedByName?:string};
export type NotePatch=Partial<Pick<UserNote,'title'|'content'|'color'|'priority'|'category'|'archived'>>;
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
const categoryKey=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase().replace(/\s+/g,' ');
const CATEGORY_COLORS:Readonly<Record<string,string>>={
 'duvidas':'#fde68a','observacoes':'#bfdbfe','pendencias':'#fed7aa',
 'juridico':'#ddd6fe','financeiro':'#a7f3d0','conferencia de calculos':'#99f6e4',
 'tributario':'#bae6fd','documentacao':'#cbd5e1','orientacoes':'#f5d0fe',
 'acompanhamento':'#a5f3fc','inconsistencias':'#fecdd3','deliberacoes':'#c4b5fd',
 'lembretes':'#fef08a','atendimento':'#fbcfe8','procedimentos':'#a7f3d0','anotacoes gerais':'#bfdbfe','ideias':'#ddd6fe','checklists':'#cbd5e1'
};
/** Stable defaults for built-in and custom categories, using only allowed Firestore colors. */
export function defaultNoteCategoryColor(category?:string):string{
 const key=categoryKey(category??'');
 if(!key)return COLORS[0];
 if(Object.hasOwn(CATEGORY_COLORS,key))return CATEGORY_COLORS[key];
 let hash=0;for(const char of key)hash=(Math.imul(hash,31)+char.charCodeAt(0))>>>0;
 return COLORS[hash%COLORS.length];
}
const NOTES_COLLECTION='flowtaskSharedNotes';
const ID_PATTERN=/^[A-Za-z0-9_-]{1,100}$/;
const isNote=(value:unknown):value is UserNote=>{
 if(!value||typeof value!=='object')return false;
 const n=value as Partial<UserNote>;
 return typeof n.id==='string'&&ID_PATTERN.test(n.id)&&
  typeof n.title==='string'&&n.title.length<=100&&
  typeof n.content==='string'&&n.content.length<=10000&&
  typeof n.color==='string'&&COLORS.includes(n.color)&&
  (n.priority===undefined||typeof n.priority==='boolean')&&
  (n.archived===undefined||typeof n.archived==='boolean');
};
function ensureOwner(uid:string){
 if(!uid||auth.currentUser?.uid!==uid)throw Error('A conta autenticada mudou. Entre novamente para sincronizar suas notas.');
}
const noteCollection=(uid:string,visibility:NoteVisibility)=>visibility==='private'
 ?collection(accessDb,'flowtaskUserNotes',uid,'notes')
 :collection(accessDb,NOTES_COLLECTION);
const noteRef=(uid:string,id:string,visibility:NoteVisibility='public')=>{
 if(!ID_PATTERN.test(id))throw Error('Identificador da nota inválido.');
 return doc(noteCollection(uid,visibility),id);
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
export function watchUserNotes(uid:string,onData:(notes:UserNote[],confirmed:boolean)=>void,onError:(error:Error)=>void){
 ensureOwner(uid);
 const notesByVisibility=new Map<NoteVisibility,UserNote[]>();
 const subscribe=(visibility:NoteVisibility)=>onSnapshot(noteCollection(uid,visibility),{includeMetadataChanges:true},snapshot=>{
  // O cache não comprova que uma nota ainda está compartilhada.
  if(auth.currentUser?.uid!==uid)return;
  if(snapshot.metadata.fromCache){
   notesByVisibility.delete(visibility);
  }else{
   const notes=snapshot.docs.flatMap(entry=>{
    const data=entry.data();
    const item:UserNote={
     id:entry.id,visibility,title:data.title,content:data.content,color:data.color,
     priority:data.priority===true,archived:data.archived===true,
     ...(typeof data.category==='string'?{category:data.category}:{}),
     updatedAt:typeof data.updatedAt?.toDate==='function'?data.updatedAt.toDate().toISOString():'',
     updatedById:typeof data.updatedById==='string'?data.updatedById:undefined,
     updatedByName:typeof data.updatedByName==='string'?data.updatedByName:undefined,
    };
    return isNote(item)?[item]:[];
   });
   notesByVisibility.set(visibility,notes);
  }
  onData([...notesByVisibility.values()].flat(),notesByVisibility.size===2);
 },error=>{
  if(auth.currentUser?.uid!==uid)return;
  notesByVisibility.delete(visibility);
  onData([...notesByVisibility.values()].flat(),false);
  onError(error);
 });
 const unsubscribePublic=subscribe('public');
 const unsubscribePrivate=subscribe('private');
 return()=>{unsubscribePublic();unsubscribePrivate();};
}
export function newUserNote(visibility:NoteVisibility='public'):UserNote{
 const id=typeof crypto!=='undefined'&&typeof crypto.randomUUID==='function'
  ?crypto.randomUUID():'note-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9);
 return {id,visibility,title:'',content:'',color:COLORS[0],priority:false,updatedAt:new Date().toISOString()};
}
export async function createUserNote(uid:string,note:UserNote,actorName:string){
 ensureOwner(uid);
 if(!isNote(note))throw Error('Nota inválida. Verifique o tamanho ou a cor.');
 const ref=noteRef(uid,note.id,note.visibility);
 await setDoc(ref,{title:note.title,content:note.content,color:note.color,priority:note.priority===true,
  createdAt:serverTimestamp(),updatedAt:serverTimestamp(),
  updatedById:uid,updatedByName:actorName});
}
export async function patchUserNote(uid:string,id:string,patch:NotePatch,actorName:string,visibility:NoteVisibility='public'){
 ensureOwner(uid);
 if(!ID_PATTERN.test(id))throw Error('Nota inválida.');
 const allowed=Object.keys(patch);
 if(!allowed.length||allowed.some(key=>!['title','content','color','priority','category','archived'].includes(key)))throw Error('Campos de nota inválidos.');
 if('title'in patch&&(typeof patch.title!=='string'||patch.title.length>100)||
    'content'in patch&&(typeof patch.content!=='string'||patch.content.length>10000)||
    'color'in patch&&(typeof patch.color!=='string'||!COLORS.includes(patch.color))||
    'priority'in patch&&typeof patch.priority!=='boolean'||
    'archived'in patch&&typeof patch.archived!=='boolean'||
    'category'in patch&&(typeof patch.category!=='string'||patch.category.length>100))
   throw Error('Nota excede os limites permitidos.');
 await updateDoc(noteRef(uid,id,visibility),{...patch,updatedAt:serverTimestamp(),updatedById:uid,updatedByName:actorName});
}
export async function deleteUserNote(uid:string,id:string,visibility:NoteVisibility='public'){
 ensureOwner(uid);
 await deleteDoc(noteRef(uid,id,visibility));
}
export async function moveUserNote(uid:string,id:string,from:NoteVisibility,to:NoteVisibility,actorName:string){
 ensureOwner(uid);
 if(from===to)return;
 const source=noteRef(uid,id,from);
 const destination=noteRef(uid,id,to);
 await runTransaction(accessDb,async tx=>{
  ensureOwner(uid);
  const current=await tx.get(source);
  const existing=await tx.get(destination);
  if(!current.exists())throw Error('A nota mudou de visibilidade ou foi excluída. Confira o quadro atualizado.');
  if(existing.exists())throw Error('Já existe uma nota com o mesmo identificador no destino.');
  const data=current.data();
  tx.set(destination,{
   title:data.title,content:data.content,color:data.color,priority:data.priority===true,
   ...(typeof data.archived==='boolean'?{archived:data.archived}:{}),
   ...(typeof data.category==='string'?{category:data.category}:{}),
   createdAt:serverTimestamp(),updatedAt:serverTimestamp(),updatedById:uid,updatedByName:actorName,
  });
  tx.delete(source);
 });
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
