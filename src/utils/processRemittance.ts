import type {ProcessTask,ProcessRemittance,RemittanceDestination} from '../types';
/** Data civil de encaminhamento, independente do timestamp de gravação. */
export const currentRemittanceDay=(now=new Date())=>now.toLocaleDateString('sv-SE',{timeZone:'America/Araguaina'});
export function validateRemittanceDay(day:string,now=new Date()):string{
 const parsed=new Date(day+'T00:00:00Z');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==day||day>currentRemittanceDay(now))throw Error('Informe a data efetiva de encaminhamento, válida e não futura.');
 return day;
}
/** Hora civil de Brasília, informada pelo operador. Não confundir com sentAt (gravação). */
export function validateRemittanceDateTime(value:string,now=new Date()):string{
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))throw Error('Informe a data e hora efetivas da entrega.');
 validateRemittanceDay(value.slice(0,10),now);
 const iso=value+':00-03:00',parsed=new Date(iso);
 if(!Number.isFinite(parsed.getTime())||Number(value.slice(11,13))>23||Number(value.slice(14,16))>59||parsed.getTime()>now.getTime())throw Error('A data e hora da entrega devem ser válidas e não futuras.');
 return parsed.toISOString();
}
export const validRecordedDelivery=(entry:ProcessRemittance|undefined):boolean=>{
 if(!entry?.effectiveSentAt||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(entry.effectiveSentAt))return false;
 const delivery=Date.parse(entry.effectiveSentAt),registered=Date.parse(entry.sentAt);
 return Number.isFinite(delivery)&&Number.isFinite(registered)&&delivery<=registered&&new Date(delivery).toISOString().slice(0,19)===entry.effectiveSentAt.slice(0,19);
};
export const formatRemittanceDelivery=(value:string)=>new Date(value).toLocaleString('pt-BR',{timeZone:'America/Araguaina'});
export const REMITTANCE_DESTINATIONS:RemittanceDestination[]=['Arquivo Geral','Depto Financeiro','Arquivo & Financeiro'];
export function validateRemittance(ids:string[],destination:RemittanceDestination,notes:string){
 if(!ids.length||ids.length>50||new Set(ids).size!==ids.length)throw Error('Selecione de 1 a 50 processos distintos.');
 if(!REMITTANCE_DESTINATIONS.includes(destination))throw Error('Selecione um destino válido.');
 if(notes.length>2000)throw Error('Use até 2.000 caracteres nas observações.');
}
export function appendProcessRemittance(task:ProcessTask,entry:ProcessRemittance):ProcessTask{
 if(task.remittances?.some(row=>row.batchId===entry.batchId))return task;
 return {...task,...(entry.destination!=='Arquivo Geral'?{financeQueueRequest:undefined}:{}),...(entry.destination!=='Depto Financeiro'?{archiveReturnPendingStageId:undefined}:{}),remittances:[entry,...(task.remittances||[])],auditLogs:[{id:entry.id,taskId:task.id,processNumber:task.processNumber,timestamp:entry.sentAt,user:entry.sentBy,action:'Demanda encaminhada',newValue:entry.destination,details:[entry.effectiveSentAt?'Entrega efetiva: '+formatRemittanceDelivery(entry.effectiveSentAt):entry.effectiveSentDate?'Data efetiva: '+entry.effectiveSentDate:'',entry.notes].filter(Boolean).join(' | ')},...(task.auditLogs||[])]};
}
export const selectedVisibleProcesses=(tasks:ProcessTask[],ids:string[])=>tasks.filter(task=>ids.includes(task.id));

export function getRemittanceTasks(tasks:ProcessTask[],singleProcessNumber?:string,explicitSelection=false):ProcessTask[]{
 return singleProcessNumber?tasks.filter(t=>t.processNumber===singleProcessNumber):explicitSelection?tasks:tasks.filter(t=>t.isArchived||Boolean(t.remittances?.length));
}
