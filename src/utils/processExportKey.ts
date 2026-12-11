import type {ProcessTask} from '../types';
import {getProcessSummaryFallback,normalizeProcessFieldLabel} from './processCustomFieldDeduplication';
import {taskSaleNumber} from './processIdentity';
const text=(v:unknown)=>typeof v==='string'?v.trim():'';
const valid=(v:string)=>v&&!/^(?:0+|[-–—]+|n\/?a|não informado|nao informado|a definir|pendente)$/i.test(v)&&!/^Divergência/i.test(v);
function csvField(task:ProcessTask,aliases:readonly string[]):string{
 const csv=task.csvImport;
 if(!csv)return '';
 const index=csv.headers.findIndex(h=>aliases.includes(normalizeProcessFieldLabel(h)));
 return index<0?'':text(csv.row[index]);
}
/** A CHAVE é externa e não substitui o ID da tarefa ou o número interno.
 * Chaves importadas/confirmadas são preservadas; só gerar quando ausentes. */
export function processExportKey(task:ProcessTask):string{
 const imported=getProcessSummaryFallback(task.customFields,task.customFieldLabels);
 const existing=[text(task.csvImport?.key),text(imported.key),csvField(task,['CHAVE'])].find(v=>valid(v));
 if(existing)return existing;
 if(imported.key&&/^Divergência/i.test(imported.key))return imported.key;
 const work=text(task.enterprise)||text(imported.enterprise)||csvField(task,['OBRA','COD OBRA','CODIGO OBRA']);
 const sale=taskSaleNumber(task)||text(imported.sale)||csvField(task,['VENDA','NUMERO DA VENDA','NUMERO VENDA']);
 return valid(work)&&valid(sale)?work+sale:'';
}
export function withMissingProcessExportKey(task:ProcessTask,actor:string,at:string):ProcessTask{
 const imported=getProcessSummaryFallback(task.customFields,task.customFieldLabels);
 if(valid(text(task.csvImport?.key))||valid(text(imported.key))||/^Divergência/i.test(imported.key||'')||valid(csvField(task,['CHAVE'])))return task;
 const key=processExportKey(task);
 if(!valid(key))return task;
 const fields={...task.customFields};
 const existingName=Object.keys(fields).find(name=>normalizeProcessFieldLabel(task.customFieldLabels?.[name]||name)==='CHAVE')||'Chave';
 fields[existingName]=key;
 return {...task,customFields:fields,auditLogs:[...(task.auditLogs||[]),{
  id:'export-key-'+task.id+'-'+at,taskId:task.id,processNumber:task.processNumber,timestamp:at,user:actor,
  action:'Geração automática da CHAVE',previousValue:'',newValue:key,details:'Combinação Obra + Venda. Identificadores e valores preservados.'
 }]};
}
