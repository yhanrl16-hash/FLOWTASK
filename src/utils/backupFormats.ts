import {SLA_MS} from './sla';
import type {ProcessTask,Stage} from '../types';
import {csvDuplicateKeys,csvHeaderKey} from './administrativeCsv';
export type ProcessBackup={format:'flowtask-process-backup';version:1;exportedAt:string;processes:ProcessTask[];stages:Stage[]};
/** Data-only backup: no credentials, browser storage or account configuration. */
export function generateProcessBackup(tasks:ProcessTask[],stages:Stage[],now=new Date().toISOString()):string{
 return JSON.stringify({format:'flowtask-process-backup',version:1,exportedAt:now,processes:tasks,stages} satisfies ProcessBackup,null,2);
}
export function validateImportedProcesses(value:unknown,max=100):asserts value is ProcessTask[]{
 if(!Array.isArray(value)||!value.length||value.length>max)throw Error(`Selecione de 1 a ${max} processos por importação.`);
 const ids=new Set<string>(),numbers=new Set<string>();
 for(let i=0;i<value.length;i++){
  const task=value[i];
  if(!task||typeof task!=='object'||Array.isArray(task))throw Error(`Registro ${i+1}: processo inválido.`);
  const required=['id','processNumber','taskName','processType','category','clientId','clientName','clientDoc','enterprise','loteamento','quadra','lote','companySpe','currentAssignee','assignedAt','department','priority','openedAt','expectedEndAt','description','currentStageId','currentStageStartedAt','currentStageDeadlineAt'];
  if(required.some(key=>typeof task[key]!=='string')||!task.id||task.id.includes('/')||!csvHeaderKey(task.processNumber)||!task.clientName.trim())throw Error(`Registro ${i+1}: identificação incompleta ou inválida.`);
  if(!['Distrato Unilateral','Distrato Bilateral','Acordo Jurídico'].includes(task.category)||!['baixa','normal','alta','urgente'].includes(task.priority)||typeof task.isOverdueEver!=='boolean')throw Error(`Registro ${i+1}: categoria, prioridade ou situação inválida.`);
  if(['timers','comments','pendings','documents','approvals','history','auditLogs'].some(key=>!Array.isArray(task[key])||task[key].some((item:unknown)=>!item||typeof item!=='object'||Array.isArray(item))))throw Error(`Registro ${i+1}: histórico ou listas incompletas.`);
  for(const field of ['adminCancellationData','distratoData','agreementData','payment','customFields']){
   const nested=task[field];
   if(nested!==undefined&&(nested===null||typeof nested!=='object'||Array.isArray(nested)))throw Error(`Registro ${i+1}: ${field} inválido.`);
  }
  if(task.customFields&&Object.values(task.customFields).some(v=>typeof v!=='string'))throw Error(`Registro ${i+1}: campos cadastrais inválidos.`);
  const admin=task.adminCancellationData;
  if(admin){
   for(const field of ['iptuRevenueItems','costRevenueItems','additionalRevenues','refundDeductions','overdueInstallments','notificationInstallments']){
    const items=admin[field];
    if(items!==undefined&&(!Array.isArray(items)||items.some((item:unknown)=>!item||typeof item!=='object'||Array.isArray(item))))throw Error(`Registro ${i+1}: ${field} inválido.`);
   }
  }
  for(const nested of [admin,task.distratoData,task.agreementData,task.payment])if(nested){
   for(const [key,number] of Object.entries(nested))if(/Amount$|Cost$|Costs$|Rate$|Percentage$|Value$|Months$|Count$/.test(key)&&number!==undefined&&(typeof number!=='number'||!Number.isFinite(number)))throw Error(`Registro ${i+1}: valor financeiro inválido (${key}).`);
  }
  const number=csvHeaderKey(task.processNumber);
  if(ids.has(task.id)||numbers.has(number))throw Error(`Registro ${i+1}: ID ou número duplicado.`);
  ids.add(task.id);numbers.add(number);
 }
}
export function readProcessBackup(text:string):ProcessBackup{
 let backup:unknown;
 try{backup=JSON.parse(text.replace(/^\uFEFF/,''));}catch{throw Error('Arquivo JSON inválido.');}
 if(!backup||typeof backup!=='object'||Array.isArray(backup))throw Error('Formato de backup não reconhecido.');
 const data=backup as ProcessBackup;
 if(data.format!=='flowtask-process-backup'||data.version!==1||!Array.isArray(data.stages)||typeof data.exportedAt!=='string')throw Error('Use um backup JSON de processos exportado pelo FLOWTASK (versão 1).');
 validateImportedProcesses(data.processes,10000);
 return data;
}
export function planBackupImport(tasks:ProcessTask[],existing:ProcessTask[]){
 const duplicates=csvDuplicateKeys(tasks,existing);
 const duplicateSet=new Set(duplicates);
 return {duplicates,newTasks:tasks.filter(t=>!duplicateSet.has(t.processNumber))};
}

/** An explicitly selected replacement applies only when the original stage is absent. */
export function restoreBackupStage(task:ProcessTask,stage:Stage,actor:string,now=new Date().toISOString()):ProcessTask{
 const deadline=new Date(new Date(now).getTime()+SLA_MS).toISOString();
 return {...task,currentStageId:stage.id,currentStageStartedAt:now,currentStageDeadlineAt:deadline,
  timers:[...task.timers.map(t=>t.status==='em_andamento'?{...t,status:'cancelado' as const,endedAt:now}:t),{id:'restore-'+now,stageId:stage.id,stageName:stage.name,startedAt:now,deadlineAt:deadline,status:'em_andamento',elapsedMs:0}],
  history:[...task.history,{id:'restore-stage-'+now,timestamp:now,user:actor,previousStageName:task.currentStageId,newStageName:stage.name,reason:'Etapa original do backup indisponível; etapa substituta escolhida na restauração.',newDeadline:deadline}]};
}
