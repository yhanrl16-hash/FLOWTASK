import type {ProcessTask,ProcessRemittance,RemittanceDestination} from '../types';
export const REMITTANCE_DESTINATIONS:RemittanceDestination[]=['Arquivo Geral','Depto Financeiro','Arquivo & Financeiro'];
export function validateRemittance(ids:string[],destination:RemittanceDestination,notes:string){
 if(!ids.length||ids.length>50||new Set(ids).size!==ids.length)throw Error('Selecione de 1 a 50 processos distintos.');
 if(!REMITTANCE_DESTINATIONS.includes(destination))throw Error('Selecione um destino válido.');
 if(notes.length>2000)throw Error('Use até 2.000 caracteres nas observações.');
}
export function appendProcessRemittance(task:ProcessTask,entry:ProcessRemittance):ProcessTask{
 if(task.remittances?.some(row=>row.batchId===entry.batchId))return task;
 return {...task,remittances:[entry,...(task.remittances||[])],auditLogs:[{id:entry.id,taskId:task.id,processNumber:task.processNumber,timestamp:entry.sentAt,user:entry.sentBy,action:'Demanda encaminhada',newValue:entry.destination,details:entry.notes},...(task.auditLogs||[])]};
}
export const selectedVisibleProcesses=(tasks:ProcessTask[],ids:string[])=>tasks.filter(task=>ids.includes(task.id));

export function getRemittanceTasks(tasks:ProcessTask[],singleProcessNumber?:string,explicitSelection=false):ProcessTask[]{
 return singleProcessNumber?tasks.filter(t=>t.processNumber===singleProcessNumber):explicitSelection?tasks:tasks.filter(t=>t.isArchived||Boolean(t.remittances?.length));
}
