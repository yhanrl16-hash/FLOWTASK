import type {ProcessTask,Stage} from '../types';

type Commitment={label:string;date:string;amount?:number;paid?:boolean;kind?:string};
const clean=(v:unknown)=>typeof v==='string'?v.replace(/[<>\r\n\t]/g,' ').trim().slice(0,240):'';
const line=(name:string,value:unknown)=>clean(value)?name+': '+clean(value):'';
const day=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v)?v.split('-').reverse().join('/'):clean(v);
export function processCalendarDescription(task:ProcessTask,stages:Stage[]=[],event?:Commitment):string{
 const stage=stages.find(s=>s.id===task.currentStageId);
 const property=[clean(task.quadra)?'QD '+clean(task.quadra):'',clean(task.lote)?'LT '+clean(task.lote):''].filter(Boolean).join(' · ');
 const lines=['DETALHES DO PROCESSO',line('Processo',task.processNumber),line('ID do cliente',task.clientId),line('Titular',task.clientName),line('Tipo',task.category||task.processType),line('Obra',task.enterprise),line('Loteamento',task.loteamento),line('Identificador',property),line('Etapa atual',stage?.name),line('Responsável',task.currentAssignee)];
 if(event){
  lines.push('', 'COMPROMISSO',line('Evento',event.label),line('Data',day(event.date)));
  if(typeof event.amount==='number'&&Number.isFinite(event.amount))lines.push('Valor registrado: '+event.amount.toLocaleString('pt-BR',{style:'currency',currency:'BRL'}));
  if(event.paid===true)lines.push('Situação: pagamento registrado como confirmado no FLOWTASK.');
  else if(event.kind==='pagamento'||event.kind==='parcela')lines.push('Situação: sem baixa confirmada neste evento; conferir no processo.');
 }
 return lines.filter(s=>s!=='').join('\n');
}
/** No personal or financial details in the default Google export. */
export function publicProcessCalendarDescription(task:ProcessTask,event:Commitment):string{
 return [line('Processo',task.processNumber),line('Compromisso',event.label.split(' · Proc. ')[0]),line('Data',day(event.date)),'Consulte o FLOWTASK para conferir os detalhes.'].filter(Boolean).join('\n');
}
export function combineCalendarDescription(notes:string,details?:string):string{
 return [notes.trim(),details||''].filter(Boolean).join('\n\n');
}
