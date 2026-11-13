import {doc, onSnapshot, setDoc} from 'firebase/firestore';
import {accessDb} from './accountAccess';
import type {Stage} from '../types';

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
export async function saveSharedStages(stages:Stage[],userId:string){
 if(stages.length<2||stages.length>100)throw new Error('O catálogo deve conter entre 2 e 100 etapas.');
 if(new Set(stages.map(stage=>stage.id)).size!==stages.length)throw new Error('Há identificadores de etapa repetidos.');
 if(stages.some(stage=>stage.countsSla!==undefined&&typeof stage.countsSla!=='boolean'))
  throw new Error('A opção de SLA da etapa deve ser verdadeira ou falsa.');
 if(stages.some(stage=>stage.commentSuggestionTemplate!==undefined&&(typeof stage.commentSuggestionTemplate!=='string'||stage.commentSuggestionTemplate.length>4000)))
  throw new Error('Modelo de comentário de etapa inválido ou acima de 4.000 caracteres.');
 await setDoc(stagesRef,{stages,updatedAt:new Date().toISOString(),updatedBy:userId});
}
