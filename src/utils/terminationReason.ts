import type {ProcessTask} from '../types';
/** Não transforma a descrição livre do processo em motivo cadastral. */
export function importedTerminationReason(fields?:Record<string,string>):string{
 return Object.entries(fields||{}).find(([key,value])=>/^(?:MOTIVO DO DISTRATO|MOTIVO DO CANCELAMENTO|MOTIVO DO CANCELAMENTO RELATADO PELO CLIENTE)$/.test(key.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase())&&typeof value==='string'&&value.trim())?.[1]?.trim()||'';
}
export function processTerminationReason(task:Pick<ProcessTask,'category'|'terminationReason'|'adminCancellationData'|'agreementData'|'customFields'>):string{
 if(typeof task.terminationReason==='string')return task.terminationReason;
 const a=task.adminCancellationData?.terminationReason?.trim(),j=task.agreementData?.terminationReason?.trim();
 return (task.category==='Acordo Jurídico'?j||a:a||j)||importedTerminationReason(task.customFields);
}
/** Atualiza o motivo e os espelhos legados apenas se os módulos já existirem. */
export function terminationReasonPatch(task:Pick<ProcessTask,'adminCancellationData'|'agreementData'>,value:string):Partial<ProcessTask>{
 const terminationReason=value.trim();
 return {terminationReason,...(task.adminCancellationData?{adminCancellationData:{...task.adminCancellationData,terminationReason}}:{}),...(task.agreementData?{agreementData:{...task.agreementData,terminationReason}}:{})};
}
