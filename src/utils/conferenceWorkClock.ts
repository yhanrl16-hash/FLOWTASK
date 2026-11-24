import type {Stage} from '../types';

/**
 * Tempo de permanência com a janela ativa nas guias operacionais do processo.
 * Não é SLA, não mede conformidade documental e não altera o Firestore.
 */
export type ConferenceWorkMode='editing'|'reviewing';
export type ConferenceWorkTotals={editingMs:number;reviewingMs:number};

export const EMPTY_CONFERENCE_WORK_TOTALS:ConferenceWorkTotals={editingMs:0,reviewingMs:0};

export function isConferenceStage(stage:Pick<Stage,'name'>|undefined):boolean{
 const normalized=(stage?.name||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'')
  .toLocaleLowerCase('pt-BR').trim();
 return /\bconferencia\b/.test(normalized)&&
  !/\b(?:aguardando|pendente|encaminhado|encaminhada|aprovacao|aprovado|concluido|concluida|finalizado|finalizada)\b/.test(normalized);
}

export function conferenceModeForTab(tab:string):ConferenceWorkMode|null{
 if(tab==='admin')return 'editing';
 if(tab==='revisao')return 'reviewing';
 return null;
}

export function isConferenceClockRunning(
 stage:Pick<Stage,'name'>|undefined,tab:string,windowVisible:boolean,windowFocused:boolean,coveredByModal=false,
):boolean{
 return isConferenceStage(stage)&&conferenceModeForTab(tab)!==null&&
  windowVisible&&windowFocused&&!coveredByModal;
}

export function addConferenceWorkTime(
 totals:ConferenceWorkTotals,mode:ConferenceWorkMode,elapsedMs:number,
):ConferenceWorkTotals{
 const elapsed=Number.isFinite(elapsedMs)?Math.max(0,Math.round(elapsedMs)):0;
 return {...totals,[mode==='editing'?'editingMs':'reviewingMs']:
  totals[mode==='editing'?'editingMs':'reviewingMs']+elapsed};
}

export function formatConferenceWorkTime(elapsedMs:number):string{
 const seconds=Math.floor(Math.max(0,elapsedMs)/1000);
 const pad=(n:number)=>String(n).padStart(2,'0');
 return [Math.floor(seconds/3600),Math.floor((seconds%3600)/60),seconds%60].map(pad).join(':');
}

/** Chave por usuário, processo e entrada na etapa: evita atribuir uma
 * conferência nova ao histórico de uma entrada antiga.
 */
export function conferenceWorkStorageKey(userId:string,processId:string,stageId:string,stageStartedAt?:string):string{
 return 'flowtask_conference_clock_v1:'+[
  userId,processId,stageId,stageStartedAt||'sem-data',
 ].map(encodeURIComponent).join(':');
}

export function parseConferenceWorkTotals(raw:string|null):ConferenceWorkTotals{
 if(!raw)return {...EMPTY_CONFERENCE_WORK_TOTALS};
 try{
  const data:unknown=JSON.parse(raw);
  if(!data||typeof data!=='object'||Array.isArray(data))return {...EMPTY_CONFERENCE_WORK_TOTALS};
  const row=data as Record<string,unknown>;
  const valid=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>=0?Math.floor(v):0;
  return {editingMs:valid(row.editingMs),reviewingMs:valid(row.reviewingMs)};
 }catch{return {...EMPTY_CONFERENCE_WORK_TOTALS};}
}

/** Agrega apenas o tempo real registrado na guia Revisão, por usuário e passagem.
 * Não inclui edição ADM, SLA, processos sem medição ou registros de outros usuários.
 */
export function summarizeReviewWork(storage:Pick<Storage,'length'|'key'|'getItem'>,userId:string,processIds:readonly string[]){
 const allowed=new Set(processIds);
 const byProcess=new Map<string,{processId:string;reviewingMs:number;visits:number}>();
 let totalMs=0,visits=0;
 if(userId)for(let i=0;i<storage.length;i++){
  const key=storage.key(i);
  if(!key?.startsWith('flowtask_conference_clock_v1:'))continue;
  const parts=key.slice('flowtask_conference_clock_v1:'.length).split(':');
  if(parts.length!==4)continue;
  try{
   const [uid,processId]=parts.map(decodeURIComponent);
   if(uid!==userId||!allowed.has(processId))continue;
   const ms=parseConferenceWorkTotals(storage.getItem(key)).reviewingMs;
   if(ms<=0)continue;
   const row=byProcess.get(processId)||{processId,reviewingMs:0,visits:0};
   row.reviewingMs+=ms;row.visits++;byProcess.set(processId,row);totalMs+=ms;visits++;
  }catch{/* registro local inválido */}
 }
 const rows=[...byProcess.values()].sort((a,b)=>b.reviewingMs-a.reviewingMs||a.processId.localeCompare(b.processId));
 return {rows,totalMs,visits,processCount:rows.length,averageMs:visits?totalMs/visits:null,averagePerProcessMs:rows.length?totalMs/rows.length:null};
}
