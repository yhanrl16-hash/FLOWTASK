import type {Stage} from '../types';

export const ARCHIVE_FINANCE_STAGE_NAME='ARQUIVO/FINANCEIRO';
export const ARCHIVE_FINANCE_STAGE_ID='stage-archive-finance';
const normalize=(name:string)=>name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase();
export function isArchiveFinanceStageName(name:string):boolean{
 return /^ARQUIVO\s*(?:\/|&|E)\s*FINANCEIRO$/.test(normalize(name));
}
export function isArchiveFinanceStage(stage:Pick<Stage,'name'|'isCanceled'>|undefined):boolean{
 return Boolean(stage&&!stage.isCanceled&&isArchiveFinanceStageName(stage.name));
}
export function isOrdinaryArchiveStageName(name:string):boolean{
 return /^(?:ARQUIVO(?: GERAL)?|ARQUIVADOS?|ENCAMINHAD[OA]S? (?:AO|PARA O) ARQUIVO(?: GERAL)?)$/.test(normalize(name));
}
/** New stage inherits the real published Archive stage rather than imposing
 * a guessed catalog or rewriting existing IDs/order. */
export function addArchiveFinanceStage(stages:Stage[]):Stage[]{
 if(stages.some(isArchiveFinanceStage))return stages;
 const archive=stages.find(s=>!s.isCanceled&&normalize(s.name)==='ARQUIVO')||
  stages.find(s=>!s.isCanceled&&isOrdinaryArchiveStageName(s.name));
 if(!archive)throw Error('Cadastre a etapa Arquivo antes de criar ARQUIVO/FINANCEIRO.');
 if(stages.length>=100)throw Error('O catálogo atingiu o limite de 100 etapas.');
 if(stages.some(s=>s.id===ARCHIVE_FINANCE_STAGE_ID))throw Error('Identificador da nova etapa já está em uso. Confira o catálogo.');
 if(!Number.isInteger(archive.order)||archive.order<1)throw Error('Posição do Arquivo inválida.');
 const order=archive.order+1;
 // O editor exige posições inteiras. Deslocar somente a sequência posterior
 // quando a posição contígua estiver ocupada; IDs e ordem relativa não mudam.
 const occupied=stages.some(s=>s.order===order);
 const existing=occupied?stages.map(s=>s.order>=order?{...s,order:s.order+1}:s):stages;
 const next:Stage={...archive,id:ARCHIVE_FINANCE_STAGE_ID,name:ARCHIVE_FINANCE_STAGE_NAME,order,
  sidebarGroup:'archive',sidebarGroups:['archive'],isInitial:false,isCanceled:false,isPaymentStage:false,isApprovalStage:false,isFinal:false};
 return [...existing,next].sort((a,b)=>a.order-b.order);
}
