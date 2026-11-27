import {effectiveApprovalTime} from './approvalEffectiveTime';
import type {ProcessTask,Stage} from '../types';
import {getProcessSummaryFallback,normalizeProcessFieldLabel} from './processCustomFieldDeduplication';
import {taskSaleNumber} from './processIdentity';
import {isOpenPriorityProcess,resolveProcessPriority} from './processPriority';
import {dashboardSlaBucket} from './dashboardMetrics';
import {downloadExport} from './exportDownload';

/** CSV UTF-8 para Excel pt-BR, sem fórmulas executáveis. */
export function processCsvCell(value:unknown):string{
 let text=value==null?'':String(value);
 // CSV quoting alone does not protect against spreadsheet formula injection.
 if(/^[\s\uFEFF\u200B]*[=+\-@]/u.test(text)||/^[\t\r\n]/.test(text))text="'"+text;
 return '"'+text.replace(/"/g,'""')+'"';
}
const timeZone='America/Araguaina';
const formatter=new Intl.DateTimeFormat('pt-BR',{timeZone,day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
/** Exigir timestamp completo com fuso. Uma data isolada nunca vira meia-noite. */
function instant(value:unknown):number|null{
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/i.test(value))return null;
 const day=value.slice(0,10),civil=Date.parse(day+'T00:00:00Z');
 if(!Number.isFinite(civil)||new Date(civil).toISOString().slice(0,10)!==day)return null;
 const ms=Date.parse(value);
 return Number.isFinite(ms)?ms:null;
}
function dateTime(value:unknown):[string,string]{
 const ms=instant(value);
 if(ms===null)return ['',''];
 const parts=Object.fromEntries(formatter.formatToParts(new Date(ms)).map(p=>[p.type,p.value]));
 return [parts.day+'/'+parts.month+'/'+parts.year,parts.hour+':'+parts.minute+':'+parts.second];
}
const labels:Record<string,string>={sem_sla:'Sem SLA aferível',pausado:'Pausado',prazo_vencido:'Vencido',vencendo:'Vencendo',proximo_do_vencimento:'Próximo do vencimento',dentro_do_prazo:'Dentro do prazo'};
function importedValue(task:ProcessTask,pattern:RegExp):string{
 const values=[...new Set(Object.entries(task.customFields||{}).filter(([key])=>pattern.test(normalizeProcessFieldLabel(task.customFieldLabels?.[key]||key))).map(([,v])=>String(v??'').trim()).filter(Boolean))];
 return values.length>1?'Divergência: '+values.join(' | '):values[0]||'';
}
export function buildAllProcessesSpreadsheet(tasks:readonly ProcessTask[],stages:readonly Stage[],now:Date){
 if(!Number.isFinite(now.getTime()))throw Error('Data de emissão inválida.');
 const stageList=[...new Map(stages.map(s=>[s.id,s])).values()].sort((a,b)=>a.order-b.order||a.id.localeCompare(b.id));
 const stageNames=new Map(stageList.map(s=>[s.id,s.name]));
 const ids=new Set<string>();
 const headers=['ID interno do processo','Número do processo','Nome da tarefa','Tipo de processo','Categoria','ID do cliente','Nome do titular','CPF/CNPJ','Venda','Chave cadastrada','Obra','Loteamento','Quadra','Lote','Identificação do imóvel (importada)','SPE','Cidade cadastrada (importada)','UF cadastrada (importada)','CCI/inscrição imobiliária cadastrada','Etapa atual','ID da etapa atual','Responsável atual','Departamento','Prioridade operacional','Situação do SLA','Data de abertura','Hora de abertura','Data de início da etapa atual','Hora de início da etapa atual','Data de encaminhamento para aprovação','Hora de encaminhamento para aprovação','Data da aprovação efetiva','Hora da aprovação efetiva','Fonte da aprovação','Registrado por (aprovação)','Conclusão formal registrada','Data de conclusão formal','Hora de conclusão formal','Registrado por','Etapa da conclusão formal','Arquivado','Data de arquivamento','Hora de arquivamento','Destino do arquivo',...stageList.flatMap(s=>['Último encerramento — '+s.name+' ['+s.id+'] — Data','Último encerramento — '+s.name+' ['+s.id+'] — Hora'])];
 const rows=tasks.map(task=>{
  // Não ocultar registros divergentes nem produzir uma planilha aparentemente completa.
  if(!task.id||ids.has(task.id))throw Error('A base contém identificadores internos ausentes ou duplicados. Confira os processos antes de exportar.');
  ids.add(task.id);
  const imported=getProcessSummaryFallback(task.customFields,task.customFieldLabels);
  const approval=effectiveApprovalTime(task,stages,now);
  const completion=task.completionRegistration;
  const completionValid=instant(completion?.registeredAt)!==null;
  const lastEnds=new Map<string,string>();
  for(const timer of task.timers||[]){
   if(timer.status==='em_andamento'||timer.status==='cancelado')continue;
   const start=instant(timer.startedAt),end=instant(timer.endedAt);
   if(start===null||end===null||end<start||end>now.getTime())continue;
   const previous=lastEnds.get(timer.stageId);
   if(!previous||end>(instant(previous)??-Infinity))lastEnds.set(timer.stageId,timer.endedAt!);
  }
  const priority=isOpenPriorityProcess(task,stages)?resolveProcessPriority(task,[...stages],now).level:'';
  const bucket=dashboardSlaBucket(task,[...stages],now);
  return [task.id,task.processNumber,task.taskName,task.processType,task.category,task.clientId,task.clientName,task.clientDoc,
   taskSaleNumber(task)||imported.sale,imported.key,task.enterprise,task.loteamento,task.quadra,task.lote,imported.property,task.companySpe,
   importedValue(task,/^(CIDADE DA OBRA|CIDADE DA EMPRESA|MUNICIPIO DA OBRA|CIDADE)$/),importedValue(task,/^(UF DA OBRA|UF DA EMPRESA|ESTADO DA OBRA|UF)$/),importedValue(task,/^(CCI|CCI2|INSCRICAO IMOBILIARIA|CADASTRO IMOBILIARIO)$/),
   stageNames.get(task.currentStageId)||'',task.currentStageId,task.currentAssignee,task.department,priority,labels[bucket]||bucket,
   ...dateTime(task.openedAt),...dateTime(task.currentStageStartedAt),...dateTime(task.approvalForwardedAt),...dateTime(approval?.at),approval?.source,approval?.actor,
   completionValid?'Sim':completion?'Registro sem data/hora válida':'Não',...dateTime(completion?.registeredAt),completion?.registeredBy,stageNames.get(completion?.stageId||'')||completion?.stageId,
   task.isArchived?'Sim':'Não',...dateTime(task.archivedAt),task.archiveDestination,
   ...stageList.flatMap(stage=>dateTime(lastEnds.get(stage.id)))];
 });
 const csv='\uFEFF'+[headers,...rows].map(row=>row.map(processCsvCell).join(';')).join('\r\n');
 return {headers,rows,csv,count:rows.length};
}
export function exportAllProcessesSpreadsheet(tasks:readonly ProcessTask[],stages:readonly Stage[],now:Date){
 const result=buildAllProcessesSpreadsheet(tasks,stages,now);
 const name='FLOWTASK_Todos_os_Processos_'+now.toISOString().slice(0,10)+'.csv';
 downloadExport(new Blob([result.csv],{type:'text/csv;charset=utf-8;'}),name);
 return result;
}
