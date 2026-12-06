import {collection,doc,onSnapshot,runTransaction,query,orderBy,limit,getDocsFromServer} from 'firebase/firestore';
import {accessDb} from './accountAccess';
import type {Stage} from '../types';
import {validDockDestination} from '../utils/stageDockRouting';

const stagesRef=doc(accessDb,'flowtaskSettings','stages');
export function watchSharedStages(
  onChange:(stages:Stage[]|null)=>void,
  onError:(error:Error)=>void
){
 return onSnapshot(stagesRef,{includeMetadataChanges:true},snapshot=>{
  // O catálogo em cache não deve reclassificar processos antes da resposta do servidor.
  if(snapshot.metadata.fromCache)return;
  if(!snapshot.exists()){onChange(null);return;}
  const value=snapshot.data().stages;
  if(!Array.isArray(value)||!value.every(item=>item&&typeof item.id==='string'&&typeof item.name==='string'&&typeof item.order==='number')){
   onError(new Error('O catálogo compartilhado de etapas possui formato inválido. Nenhum dado local foi substituído.'));
   return;
  }
  onChange(value as Stage[]);
 },onError);
}
export async function saveSharedStages(stages:Stage[],userId:string,expectedStages?:Stage[],justification='Publicação inicial do catálogo'){
 if(stages.length<2||stages.length>100)throw new Error('O catálogo deve conter entre 2 e 100 etapas.');
 if(new Set(stages.map(stage=>stage.id)).size!==stages.length)throw new Error('Há identificadores de etapa repetidos.');
 if(stages.some(stage=>stage.countsSla!==undefined&&typeof stage.countsSla!=='boolean'))
  throw new Error('A opção de SLA da etapa deve ser verdadeira ou falsa.');
 if(stages.some(stage=>stage.commentSuggestionTemplate!==undefined&&(typeof stage.commentSuggestionTemplate!=='string'||stage.commentSuggestionTemplate.length>4000)))
  throw new Error('Modelo de comentário de etapa inválido ou acima de 4.000 caracteres.');
 if(stages.some(stage=>stage.dockDestination!==undefined&&!validDockDestination(stage.dockDestination)))throw Error('Destino do contador inválido.');
 const versionRef=doc(collection(stagesRef,'versions'));
 const updatedAt=new Date().toISOString();
 await runTransaction(accessDb,async transaction=>{
  const snapshot=await transaction.get(stagesRef);
  const previous=snapshot.exists()?snapshot.data().stages:null;
  if(previous!==null&&!Array.isArray(previous))throw Error('Catálogo remoto inválido.');
  if(expectedStages&&previous!==null&&canonical(previous)!==canonical(expectedStages))throw Error('Outra pessoa publicou uma versão. Recarregue o catálogo antes de publicar.');
  transaction.set(stagesRef,{stages,updatedAt,updatedBy:userId});
  transaction.set(versionRef,{previous:previous??expectedStages??[],updatedAt,updatedBy:userId,justification});
 });
}

function canonical(value:unknown):string {
 if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
 if(value&&typeof value==='object'){const obj=value as Record<string,unknown>;return '{'+Object.keys(obj).sort().filter(k=>obj[k]!==undefined).map(k=>JSON.stringify(k)+':'+canonical(obj[k])).join(',')+'}';}
 return JSON.stringify(value)??'null';
}
export interface StageCatalogVersion {id:string;previous:Stage[];updatedAt:string;updatedBy:string;justification:string}
export async function loadStageCatalogVersions():Promise<StageCatalogVersion[]>{
 const snapshot=await getDocsFromServer(query(collection(stagesRef,'versions'),orderBy('updatedAt','desc'),limit(20)));
 return snapshot.docs.map(item=>({id:item.id,...item.data()} as StageCatalogVersion));
}
