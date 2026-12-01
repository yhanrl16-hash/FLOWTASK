import type {ProcessTask} from '../types';
const norm=(v:unknown)=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
type Lookup={value:string;kind:'display'|'internal'|'number'|'name'};
export function parseAssistantTaskLookup(message:string):Lookup|undefined{
 const q=norm(message);
 if(/\b(?:aprovar|aprove|encaminhe|encaminhar|exclua|excluir|cancelar|cancele|reprovar|reprove|alterar|altere|atualizar|atualize)\b/.test(q))return;
 const location=/^(?:onde\b|em (?:qual|que) etapa\b|qual (?:a )?etapa\b|localiz[ae]r?\b|consult[ae]r?\b|busc[ae]r?\b|abr[aeir]+\b|cad[eê]\b|(?:me )?mostr[ae]r?\b)/.test(q);
 const internal=/\bid\s+interno\s*[:#]?\s*([a-z0-9_-]+)\b/.exec(q);
 const displayed=/\bid(?:\s+(?:d[ao] (?:tarefa|processo|cliente)))?\s*[:#]?\s*(\d+)\b/.exec(q);
 const number=/\bproc-\d{4}-\d+\b/.exec(q);
 if(!location&&!/^id(?:\s|:)/.test(q)&&!/^\d+$/.test(q))return;
 if(internal)return {kind:'internal',value:internal[1]};
 if(displayed)return {kind:'display',value:displayed[1]};
 if(number)return {kind:'number',value:number[0]};
 const bare=/^(?:(?:onde (?:esta|fica|se encontra)|cade|consultar|buscar|localizar|abrir|mostrar|mostre)\s+(?:o\s+)?(?:processo\s+)?)?(\d+)\s*\??$/.exec(q);
 if(bare)return {kind:'display',value:bare[1]};
 const name=/^(?:onde (?:esta|fica|se encontra)|cade|consultar|buscar|localizar|abrir|mostrar|mostre)\s+(?:o\s+)?(?:processo\s+)?(?:d[oa]\s+)?(.+?)\s*\??$/.exec(q);
 if(name&&/\b(?:aprovados?|aprovacao|pendentes?|pendencias?|atrasados?|vencidos?|enviados?)\b/.test(name[1]))return;
 if(name&&name[1].length>=3&&!/^(?:primeiro|segundo|terceiro|ultimo|processos?|aprovacao|pendencias?)$/.test(name[1]))return {kind:'name',value:name[1]};
}
export function findAssistantTasks(tasks:readonly ProcessTask[],lookup:Lookup):ProcessTask[]{
 const value=norm(lookup.value);
 if(!value)return [];
 const seen=new Set<string>();
 return tasks.filter(task=>{
  const match=lookup.kind==='internal'?norm(task.id)===value:lookup.kind==='number'?norm(task.processNumber)===value:lookup.kind==='display'?norm(task.clientId)===value||norm(task.id)===value:norm(task.clientName).includes(value);
  if(!match||seen.has(task.id))return false;seen.add(task.id);return true;
 });
}
