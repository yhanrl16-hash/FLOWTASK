import {iptuCostTotal,isIptuCost} from './administrativeCharges';
import {costIsInspection} from '../services/formCatalog';
import {exportMissingReason} from './exportStagePolicy';
import {csvHeaderKey} from './administrativeCsv';
import {getAdministrativeRefund} from './refundDeductions';
import {processPaymentSources} from './processPaymentSources';
import {effectiveApprovalTime} from './approvalEffectiveTime';
import type {ProcessTask,Stage} from '../types';
import {getProcessSummaryFallback,normalizeProcessFieldLabel} from './processCustomFieldDeduplication';
import {taskSaleNumber} from './processIdentity';
import {isOpenPriorityProcess,resolveProcessPriority} from './processPriority';
import {dashboardSlaBucket} from './dashboardMetrics';
import {downloadExport} from './exportDownload';
import {exportedPaymentReferences} from './exportedPaymentReferences';
import {processExportKey} from './processExportKey';
import {validPaymentReference} from './paymentDataValidation';
import {processTerminationReason} from './terminationReason';
import {processRegistrationUser} from './processRegistrationUser';
import type {ProcessXlsxSheet} from './processXlsx';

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
export function buildTechnicalProcessesSpreadsheet(tasks:readonly ProcessTask[],stages:readonly Stage[],now:Date){
 if(!Number.isFinite(now.getTime()))throw Error('Data de emissão inválida.');
 const stageList=[...new Map(stages.map(s=>[s.id,s])).values()].sort((a,b)=>a.order-b.order||a.id.localeCompare(b.id));
 const stageNames=new Map(stageList.map(s=>[s.id,s.name]));
 const ids=new Set<string>();
 const headers=['ID interno do processo','Número do processo','Números dos processos de pagamento','Nome da tarefa','Tipo de processo','Categoria','ID do cliente','Nome do titular','CPF/CNPJ','Venda','Chave cadastrada','Obra','Loteamento','Quadra','Lote','Identificação do imóvel (importada)','SPE','Cidade cadastrada (importada)','UF cadastrada (importada)','CCI/inscrição imobiliária cadastrada','Etapa atual','ID da etapa atual','Responsável atual','Departamento','Prioridade operacional','Situação do SLA','Data de abertura','Hora de abertura','Data de início da etapa atual','Hora de início da etapa atual','Data de encaminhamento para aprovação','Hora de encaminhamento para aprovação','Data da aprovação efetiva','Hora da aprovação efetiva','Fonte da aprovação','Registrado por (aprovação)','Conclusão formal registrada','Data de conclusão formal','Hora de conclusão formal','Registrado por','Etapa da conclusão formal','Arquivado','Data de arquivamento','Hora de arquivamento','Destino do arquivo',...stageList.flatMap(s=>['Último encerramento — '+s.name+' ['+s.id+'] — Data','Último encerramento — '+s.name+' ['+s.id+'] — Hora'])];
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
  return [task.id,task.processNumber,exportedPaymentReferences(task),task.taskName,task.processType,task.category,task.clientId,task.clientName,task.clientDoc,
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
export const ADMIN_EXPORT_HEADERS=['Obra','CHAVE','LOTEAMENTO','VENDA','IDENTIFICADOR','CÓD. CLIENTE','NOME DO CLIENTE','CPF/CNPJ DO CLIENTE','CCI','VALOR DO DISTRATO','IPTU EM ABERTO (CLIENTE)','ANO REF. IPTU','INADIMPLÊNCIA DESDE','Nº DE PARCELAS','VALOR NOTIF. CARTÓRIO','PUBLICAÇÃO EDITAL','TAXA DE CARTÓRIO','CARTA COBRANÇA','CUSTAS DE IPTU','DATA DA VISTORIA','STATUS DA VISTORIA','VALOR DA VISTORIA','VISTORIA COM FOTO','TIPO DO DISTRATO','VALOR DAS CUSTAS','VALOR A SER PROVISIONADO','USR. CADASTRO','DATA E HORA QUE O ACORDO FOI FEITO','DATA E HORA DA LIBERAÇÃO DO DISTRATO (PARA CONFERÊNCIA)','STATUS DO PROCESSO DE DISTRATO','DATA E HORA DA LIBERAÇÃO DO DISTRATO (PARA APOVAÇÃO).','DATA E HORA DA APROVAÇÃO','STATUS DO PROCESSO','Nº DO PROCESSO','PROCESSOS DE PGTO'] as const;
export function normalizeAdminExportHeaders(order: readonly unknown[] = []) {
 const headers = new Set<typeof ADMIN_EXPORT_HEADERS[number]>();
 for(const value of order){
  const migrated=value==='N° ASSISTENTE'||value==='Nº ASSISTENTE'?'PROCESSOS DE PGTO':value;
  const header = ADMIN_EXPORT_HEADERS.find(item=>item===migrated);
  if(header)headers.add(header);
 }
 const normalized=[...headers, ...ADMIN_EXPORT_HEADERS.filter(header=>!headers.has(header))];
 // Migrate saved legacy orders without moving other customized columns.
 if(!headers.has('CCI')){
  normalized.splice(normalized.indexOf('CCI'),1);
  normalized.splice(normalized.indexOf('CPF/CNPJ DO CLIENTE')+1,0,'CCI');
 }
 return normalized;
}
const moneyCell=(value:unknown)=>typeof value==='number'&&Number.isFinite(value)?value.toFixed(2).replace('.',','):'';
const fullDateTime=(value:unknown)=>dateTime(value).filter(Boolean).join(' ');
const importedDateTime=(value:string)=>fullDateTime(value)||value;
const civilDate=(value:unknown)=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value+'T00:00:00Z'))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value?value.split('-').reverse().join('/'):fullDateTime(value);
/** A dispensa é exclusiva de bilateral e acordo jurídico. */
export const inspectionExempt=(task:Pick<ProcessTask,'category'>)=>task.category==='Distrato Bilateral'||task.category==='Acordo Jurídico';
function validInspectionDate(value:string,now:Date):string{
 const input=value.trim(),m=input.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
 const day=m?m[3]+'-'+m[2]+'-'+m[1]:input;
 if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day+'T00:00:00Z'))||new Date(day+'T00:00:00Z').toISOString().slice(0,10)!==day||day>now.toISOString().slice(0,10))return '';
 return civilDate(day);
}
function originalColumn(task:ProcessTask,label:string):string{
 const key=csvHeaderKey(label);
 const aliases=key==='OBRA'?['OBRA','CODOBRA']:key==='TAXADECARTORIO'?['TAXADECARTORIO','TAXACARTORIO']:[key];
 const mapped=task.csvImport?.columnMapping?.[key];
 const values=[...new Set(Object.entries(task.customFields||{}).filter(([k])=>aliases.includes(csvHeaderKey(task.customFieldLabels?.[k]||k))).map(([,v])=>String(v??'').trim()).filter(Boolean))];
 if(values.length>1)return 'Divergência: '+values.join(' | ');
 if(values.length)return values[0];
 const index=task.csvImport?.headers.findIndex(h=>mapped?h===mapped:aliases.includes(csvHeaderKey(h)))??-1;
 return index>=0?task.csvImport?.row[index]||'':'';
}
/** Zero é uma convenção de exportação para rubricas individuais ausentes, não um lançamento financeiro. */
export const ADMIN_EXPORT_ZERO_FIELDS=['IPTU EM ABERTO (CLIENTE)','ANO REF. IPTU','Nº DE PARCELAS','VALOR NOTIF. CARTÓRIO','PUBLICAÇÃO EDITAL','TAXA DE CARTÓRIO','CARTA COBRANÇA','CUSTAS DE IPTU','VALOR DA VISTORIA','VALOR DAS CUSTAS'] as const;
export const ADMIN_EXPORT_OPTIONAL_FIELDS=['CPF/CNPJ DO CLIENTE'] as const;
function legacyAssistantReference(task:ProcessTask):string{
 const legacy=originalColumn(task,'PROCESSOS DE PGTO')||originalColumn(task,'N° ASSISTENTE')||originalColumn(task,'Nº ASSISTENTE');
 if(/^Divergência/i.test(legacy))return legacy;
 return [...new Set(legacy.split(/\s+\/\s+/).map(v=>v.trim()).filter(v=>validPaymentReference(v)))].join(' / ');
}
/** O status da exportação descreve benfeitoria/construção, não a validade de foto. */
export function exportConstructionStatus(task:ProcessTask,legacyStatus='',legacyImprovement=''):string{
 const admin=task.adminCancellationData;
 const label=(value:boolean)=>value?'COM CONSTRUÇÃO':'SEM CONSTRUÇÃO';
 if(typeof admin?.hasImprovements==='boolean')return label(admin.hasImprovements);
 const legacy=normalizeProcessFieldLabel(legacyImprovement||legacyStatus);
 if(/^(NAO|SEM CONSTRUCAO|SEM BENFEITORIA|SEM BENFEITORIAS)$/.test(legacy))return label(false);
 if(/^(SIM|COM CONSTRUCAO|COM BENFEITORIA|COM BENFEITORIAS)$/.test(legacy))return label(true);
 if(typeof task.agreementData?.hasConstruction==='boolean'&&task.category==='Acordo Jurídico')return label(task.agreementData.hasConstruction);
 if(typeof admin?.hasConstruction==='boolean')return label(admin.hasConstruction);
 return '';
}
/** Fonte canônica dos valores administrativos; reutilizada na auditoria de completude. */
export function administrativeExportFields(task:ProcessTask,stages:readonly Stage[],now:Date){
  const a=task.adminCancellationData,d=task.distratoData;
  const imported=getProcessSummaryFallback(task.customFields,task.customFieldLabels);
  const original=(label:string)=>originalColumn(task,label);
  const financial=getAdministrativeRefund(task);
  const snapshot=financial.importedFinancials;
  const allocation=(n:number)=>financial.allocationRows.find(row=>row.number===n)?.amount;
  const hasFinance=Boolean(d||a?.refundBaseAmount!==undefined||a?.provisionedRefundAmount!==undefined||task.agreementData||task.installmentMaintenance);
  const cost=(id:string,label:string)=>{
   const items=(a?.costRevenueItems||[]).filter(item=>item.costTypeId===id);
   return items.length?moneyCell(items.reduce((sum,item)=>sum+Math.round(item.amount*100),0)/100):original(label);
  };
  const actual=(value:unknown,label:string)=>value===undefined||value===null?original(label):moneyCell(value);
  const stage=stages.find(s=>s.id===task.currentStageId)?.name||'';
  const reviewHistory=(task.history||[]).filter(h=>/conferencia|revisao/.test(normalizeProcessFieldLabel(h.newStageName).toLowerCase())&&instant(h.timestamp)!==null&&instant(h.timestamp)!<=now.getTime()&&!/importa/i.test(h.reason||'')).sort((a,b)=>instant(b.timestamp)!-instant(a.timestamp)!);
  const exemptInspection=inspectionExempt(task);
  const inspectionDate=validInspectionDate(a?.inspectionPhotoDate||'',now)||validInspectionDate(original('DATA DA VISTORIA'),now);
  const importedPhoto=normalizeProcessFieldLabel(original('VISTORIA COM FOTO'));
  const inspectionPhoto=typeof a?.hasInspectionPhoto==='boolean'?(a.hasInspectionPhoto?'SIM':'NÃO'):importedPhoto==='SIM'?'SIM':importedPhoto==='NAO'?'NÃO':inspectionDate?'SIM':'';
  const construction=exportConstructionStatus(task,original('STATUS DA VISTORIA'),original('POSSUI BENFEITORIA'));
  const paymentReferences=exportedPaymentReferences(task)||(!(task.paymentEntries||[]).length?legacyAssistantReference(task):'');
  const knownRefund=snapshot?snapshot.provisioned:(typeof d?.totalToReceive==='number'||typeof a?.refundBaseAmount==='number'||typeof a?.provisionedRefundAmount==='number'||typeof a?.provisionedAmount==='number'||typeof task.agreementData?.netAmountToReceive==='number'||task.installmentMaintenance?.totalAmount!==undefined)?financial.finalAmount:undefined;
  const zeroPayment=typeof knownRefund==='number'&&Number.isFinite(knownRefund)&&Math.round(knownRefund*100)<=0&&financial.allocationRows.every(row=>Number.isFinite(row.amount)&&Math.round(row.amount*100)<=0)&&!(task.paymentEntries||[]).some(e=>e.status!=='cancelado'&&e.amountCents>0)&&!processPaymentSources(task).length&&!(task.agreementData?.lawyerFeesAmount&&task.agreementData.lawyerFeesAmount>0)&&!(snapshot?.costs&&snapshot.costs>0);
  const approval=effectiveApprovalTime(task,stages,now);
  const fields = {
   'Obra': task.enterprise || original('Obra'),
   'CHAVE': processExportKey(task),
   'LOTEAMENTO': task.loteamento || original('LOTEAMENTO'),
   'VENDA': taskSaleNumber(task) || imported.sale || original('VENDA'),
   'IDENTIFICADOR': task.quadra && task.lote ? 'QD '+task.quadra+' LT '+task.lote : imported.property || original('IDENTIFICADOR'),
   'CÓD. CLIENTE': task.clientId || original('CÓD. CLIENTE'),
   'NOME DO CLIENTE': task.clientName || original('NOME DO CLIENTE'),
   'CPF/CNPJ DO CLIENTE': task.clientDoc || original('CPF/CNPJ DO CLIENTE'),
   'CCI': original('CCI') || importedValue(task,/^(INSCRICAO IMOBILIARIA|CADASTRO IMOBILIARIO)$/) || original('INSCRIÇÃO IMOBILIÁRIA') || original('CADASTRO IMOBILIÁRIO'),
   'VALOR DO DISTRATO': snapshot ? moneyCell(snapshot.distrato) : hasFinance ? moneyCell(financial.base) : original('VALOR DO DISTRATO'),
   'IPTU EM ABERTO (CLIENTE)': d?.outstandingIptuAmount!==undefined ? moneyCell(d.outstandingIptuAmount) : a?.legacyIptuConfirmed || a?.iptuRevenueItems?.length ? moneyCell(allocation(1)) : original('IPTU EM ABERTO (CLIENTE)'),
   'ANO REF. IPTU': a?.iptuYearsDescription || original('ANO REF. IPTU'),
   'INADIMPLÊNCIA DESDE': task.category==='Acordo Jurídico'?'Não se aplica':civilDate(a?.defaultingSinceDate) || original('INADIMPLÊNCIA DESDE'),
   'Nº DE PARCELAS': original('Nº DE PARCELAS') || (a?.refundInstallmentsCount && Number.isInteger(a.refundInstallmentsCount) && a.refundInstallmentsCount > 0 ? String(a.refundInstallmentsCount) : ''),
   'VALOR NOTIF. CARTÓRIO': cost('notificacao-cartorio','VALOR NOTIF. CARTÓRIO'),
   'PUBLICAÇÃO EDITAL': cost('publicacao-edital','PUBLICAÇÃO EDITAL'),
   'TAXA DE CARTÓRIO': actual(a?.cartorioCostsAmount,'TAXA DE CARTÓRIO'),
   'CARTA COBRANÇA': cost('carta-cobranca-adm','CARTA COBRANÇA'),
   'CUSTAS DE IPTU': actual(a&&(a.iptuCostsAmount!==undefined||a.iptuRevenueItems?.some(isIptuCost))?iptuCostTotal(a):undefined,'CUSTAS DE IPTU'),
   'DATA DA VISTORIA': exemptInspection?'DISPENSA DE VISTORIA':inspectionDate,
   'STATUS DA VISTORIA': construction,
   'VALOR DA VISTORIA': task.category==='Distrato Unilateral' ? actual(a&&(a.inspectionCost!==undefined||a.costRevenueItems?.some(item=>costIsInspection(item)))?((Math.round((a.inspectionCost||0)*100)+(a.costRevenueItems||[]).filter(item=>costIsInspection(item)).reduce((sum,item)=>sum+Math.round(item.amount*100),0))/100):undefined,'VALOR DA VISTORIA') : '',
   'VISTORIA COM FOTO': exemptInspection?'DISPENSA DE VISTORIA':inspectionPhoto,
   'TIPO DO DISTRATO': task.category || original('TIPO DO DISTRATO'),
   'VALOR DAS CUSTAS': snapshot ? moneyCell(snapshot.costs) : hasFinance ? moneyCell(allocation(2)) : original('VALOR DAS CUSTAS'),
   'VALOR A SER PROVISIONADO': snapshot ? (snapshot.provisioned===undefined ? snapshot.provisionedStatus || '' : moneyCell(snapshot.provisioned)) : hasFinance ? moneyCell(financial.finalAmount) : original('VALOR A SER PROVISIONADO'),
   'USR. CADASTRO': original('USR. CADASTRO'),
   'DATA E HORA QUE O ACORDO FOI FEITO': fullDateTime(a?.formalizationDate) || importedDateTime(original('DATA E HORA QUE O ACORDO FOI FEITO')),
   'DATA E HORA DA LIBERAÇÃO DO DISTRATO (PARA CONFERÊNCIA)': fullDateTime(reviewHistory[0]?.timestamp) || importedDateTime(original('DATA E HORA DA LIBERAÇÃO DO DISTRATO (PARA CONFERÊNCIA)')),
   'STATUS DO PROCESSO DE DISTRATO': stage,
   'DATA E HORA DA LIBERAÇÃO DO DISTRATO (PARA APOVAÇÃO).': fullDateTime(task.approvalForwardedAt) || original('DATA E HORA DA LIBERAÇÃO DO DISTRATO (PARA APOVAÇÃO).'),
   'DATA E HORA DA APROVAÇÃO': fullDateTime(approval?.at) || original('DATA E HORA DA APROVAÇÃO'),
   'STATUS DO PROCESSO': stage,
   'Nº DO PROCESSO': task.processNumber || '',
   'PROCESSOS DE PGTO': paymentReferences||(zeroPayment?'0':''),
  } satisfies Record<typeof ADMIN_EXPORT_HEADERS[number], string | undefined>;
  for(const header of ADMIN_EXPORT_ZERO_FIELDS){if(!String(fields[header]??'').trim())fields[header]='0';}
  return fields;
}
export function buildAllProcessesSpreadsheet(tasks:readonly ProcessTask[],stages:readonly Stage[],now:Date,headerOrder?:readonly string[]){
 if(!Number.isFinite(now.getTime()))throw Error('Data de emissão inválida.');
 const headers=normalizeAdminExportHeaders(headerOrder);
 const ids=new Set<string>();
 const rows=tasks.map(task=>{
  if(!task.id||ids.has(task.id))throw Error('A base contém identificadores internos ausentes ou duplicados. Confira os processos antes de exportar.');
  ids.add(task.id);
  const fields=administrativeExportFields(task,stages,now);
  return headers.map(header=>String(fields[header]??'').trim()?fields[header]!:exportMissingReason(task,header,stages));
 });
 const csv='\uFEFF'+[headers,...rows].map(row=>row.map(processCsvCell).join(';')).join('\r\n');
 return {headers,rows,csv,count:rows.length};
}
export function exportAllProcessesSpreadsheet(tasks:readonly ProcessTask[],stages:readonly Stage[],now:Date,headerOrder?:readonly string[]){
 const result=buildAllProcessesSpreadsheet(tasks,stages,now,headerOrder);
 const name='FLOWTASK_Todos_os_Processos_'+now.toISOString().slice(0,10)+'.csv';
 downloadExport(new Blob([result.csv],{type:'text/csv;charset=utf-8;'}),name);
 return result;
}

/** Colunas próprias do relatório judicial, na ordem solicitada; sem inventar dados ausentes. */
export const JUDICIAL_EXPORT_HEADERS=['Cód. obra','Loteamento','Venda','Identificador','Cód. cliente','Nome do Cliente','CPF/CNPJ do cliente','Valor pago nominal','Valor Restituído','Valor Honorários Advocatícios','Valor desconto - IPTU','Referência IPTU','Percentual a ser restituído','Valor da 1º Parcela','Nº de parcelas','Data de vencimento da 1º Parcela','Tipo de Acordo','Status da vistoria','Motivo do Distrato','Usr. Cadastro','Data e hora em que foi feito o acordo','Data e hora da liberação do distrato (Para conferencia).','Status do processo de distrato','Data e hora da liberação do distrato (Para apovação).','Data e hora da aprovação','Insumo Distrato','Insumo IPTU','Data e hora da Assistente','N° Assistente','Status do processo'] as const;
export const PROCESS_SHEET_COLORS={ 'Distrato Unilateral':'FFF59E0B','Distrato Bilateral':'FF059669','Acordo Jurídico':'FF2563EB' } as const;
export function judicialExportFields(task:ProcessTask,stages:readonly Stage[],now:Date):Record<typeof JUDICIAL_EXPORT_HEADERS[number],string>{
 const base=administrativeExportFields(task,stages,now),agreement=task.agreementData;
 const original=(label:string)=>originalColumn(task,label);
 const nominal=task.distratoData?.totalPaidAmount;
 const refund=agreement?.netAmountToReceive;
 const money=(value:number|undefined,label:string)=>moneyCell(value)||original(label);
 const first=agreement?.applicantInstallments?.find(row=>row.number===1);
 const count=agreement?.installmentsCount;
 const pct=typeof nominal==='number'&&Number.isFinite(nominal)&&nominal>0&&typeof refund==='number'&&Number.isFinite(refund)?(refund/nominal*100).toFixed(2).replace('.',',')+'%':'';
 return {
  'Cód. obra':base.Obra||'','Loteamento':base.LOTEAMENTO||'','Venda':base.VENDA||'','Identificador':base.IDENTIFICADOR||'',
  'Cód. cliente':base['CÓD. CLIENTE']||'','Nome do Cliente':base['NOME DO CLIENTE']||'','CPF/CNPJ do cliente':base['CPF/CNPJ DO CLIENTE']||'',
  'Valor pago nominal':money(nominal,'Valor pago nominal'),
  'Valor Restituído':money(refund,'Valor Restituído'),
  'Valor Honorários Advocatícios':money(agreement?.lawyerFeesAmount,'Valor Honorários Advocatícios'),
  'Valor desconto - IPTU':money(agreement?.iptuWithheldAmount,'Valor desconto - IPTU'),
  'Referência IPTU':agreement?.iptuPeriod||original('Referência IPTU'),
  'Percentual a ser restituído':pct||original('Percentual a ser restituído'),
  'Valor da 1º Parcela':money(first?.amount??(count&&count>0?agreement?.installmentAmount:undefined),'Valor da 1º Parcela'),
  'Nº de parcelas':typeof count==='number'&&Number.isInteger(count)&&count>=0?String(count):original('Nº de parcelas'),
  'Data de vencimento da 1º Parcela':civilDate(first?.dueDate||agreement?.firstDueDate)||original('Data de vencimento da 1º Parcela'),
  'Tipo de Acordo':agreement?.agreementReferenceType||original('Tipo de Acordo'),
  'Status da vistoria':base['STATUS DA VISTORIA']||'',
  'Motivo do Distrato':processTerminationReason(task)||original('Motivo do Distrato'),
  'Usr. Cadastro':processRegistrationUser(task)||base['USR. CADASTRO']||'',
  'Data e hora em que foi feito o acordo':base['DATA E HORA QUE O ACORDO FOI FEITO']||original('Data e hora em que foi feito o acordo'),
  'Data e hora da liberação do distrato (Para conferencia).':base['DATA E HORA DA LIBERAÇÃO DO DISTRATO (PARA CONFERÊNCIA)']||'',
  'Status do processo de distrato':base['STATUS DO PROCESSO DE DISTRATO']||'',
  'Data e hora da liberação do distrato (Para apovação).':base['DATA E HORA DA LIBERAÇÃO DO DISTRATO (PARA APOVAÇÃO).']||'',
  'Data e hora da aprovação':base['DATA E HORA DA APROVAÇÃO']||'',
  'Insumo Distrato':original('Insumo Distrato'),'Insumo IPTU':original('Insumo IPTU'),
  'Data e hora da Assistente':original('Data e hora da Assistente'),
  'N° Assistente':original('N° Assistente')||original('Nº Assistente')||(base['PROCESSOS DE PGTO']==='0'?'':base['PROCESSOS DE PGTO'])||'',
  'Status do processo':base['STATUS DO PROCESSO']||'',
 };
}
/** Uma aba por categoria, além da aba consolidada Processos que continua importável. */
export function buildProcessCategorySheets(tasks:readonly ProcessTask[],stages:readonly Stage[],now:Date,headerOrder?:readonly string[]):ProcessXlsxSheet[]{
 const normalized=normalizeAdminExportHeaders(headerOrder);
 const categories=Object.keys(PROCESS_SHEET_COLORS) as (keyof typeof PROCESS_SHEET_COLORS)[];
 // Preserva a identificação antes localizada no nome da aba individual, mantendo as 30 colunas judiciais na ordem original.
 const judicialHeaders=[...JUDICIAL_EXPORT_HEADERS,'Nº DO PROCESSO'];
 const groups=new Map<string,ProcessXlsxSheet & {rows:string[][]}>();
 for(const category of categories){
  groups.set(category,{name:category.toLocaleUpperCase('pt-BR'),color:PROCESS_SHEET_COLORS[category],headers:category==='Acordo Jurídico'?judicialHeaders:normalized,rows:[]});
 }
 for(const task of tasks){
  const judicial=task.category==='Acordo Jurídico';
  const fields=judicial?judicialExportFields(task,stages,now):administrativeExportFields(task,stages,now);
  let group=groups.get(task.category);
  if(!group){
   // Dados legados de tipo não reconhecido nunca são descartados.
   group=groups.get('OUTROS TIPOS');
   if(!group){group={name:'OUTROS TIPOS',headers:normalized,rows:[]};groups.set('OUTROS TIPOS',group);}
  }
  group.rows.push(group.headers.map(header=>header==='Nº DO PROCESSO'?(task.processNumber||task.id):(fields as Record<string,string|undefined>)[header]||(!judicial?exportMissingReason(task,header,stages):'')));
 }
 return [...groups.values()];
}
