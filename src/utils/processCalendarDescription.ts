import type {ProcessTask,Stage} from '../types';

type Commitment={label:string;date:string;amount?:number;paid?:boolean;kind?:string};
const clean=(v:unknown)=>typeof v==='string'?v.replace(/[<>\r\n\t]/g,' ').trim().slice(0,240):'';
const line=(name:string,value:unknown)=>clean(value)?name+': '+clean(value):'';
const day=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v)?v.split('-').reverse().join('/'):clean(v);
function workflowLines(task:ProcessTask,stages:Stage[]){
 const stage=stages.find(s=>s.id===task.currentStageId);
 const priority=task.priorityOverride||task.priority;
 return [
  line('Etapa atual',stage?.name),
  line('Prioridade',priority&&priority.charAt(0).toUpperCase()+priority.slice(1)),
 ];
}
export function processCalendarTitle(task:ProcessTask,event:Commitment):string{
 const label=event.kind==='prazo'?'Prazo previsto':event.label.split(' · Proc. ')[0];
 return [clean(task.processNumber),clean(label),'FLOWTASK'].filter(Boolean).join(' · ');
}
export function processCalendarDescription(task:ProcessTask,stages:Stage[]=[],event?:Commitment):string{
 const property=[clean(task.quadra)?'QD '+clean(task.quadra):'',clean(task.lote)?'LT '+clean(task.lote):''].filter(Boolean).join(' · ');
 const lines=['DETALHES DO PROCESSO',line('Processo',task.processNumber),line('ID do cliente',task.clientId),line('Titular',task.clientName),line('Tipo',task.category||task.processType),line('Obra',task.enterprise),line('Loteamento',task.loteamento),line('Identificador',property),...workflowLines(task,stages),line('Responsável',task.currentAssignee),
  task.expectedEndAt&&event?.kind!=='prazo'?line('Prazo previsto do processo',day(task.expectedEndAt.slice(0,10))):''];
 if(event){
  lines.push('\nCOMPROMISSO',line('Evento',event.label),line('Data',day(event.date)));
  if(typeof event.amount==='number'&&Number.isFinite(event.amount))lines.push('Valor registrado: '+event.amount.toLocaleString('pt-BR',{style:'currency',currency:'BRL'}));
  if(event.paid===true)lines.push('Situação: pagamento registrado como confirmado no FLOWTASK.');
  else if(event.kind==='pagamento'||event.kind==='parcela')lines.push('Situação: sem baixa confirmada neste evento; conferir no processo.');
 }
 return lines.filter(s=>s!=='').join('\n');
}
/** No personal or financial details in the default Google export. */
export function publicProcessCalendarDescription(task:ProcessTask,event:Commitment,stages:Stage[]=[]):string{
 return [line('Processo',task.processNumber),line('Compromisso',event.label.split(' · Proc. ')[0]),line('Data',day(event.date)),...workflowLines(task,stages)].filter(Boolean).join('\n');
}
export function combineCalendarDescription(notes:string,details?:string):string{
 return [notes.trim(),details||''].filter(Boolean).join('\n\n');
}
