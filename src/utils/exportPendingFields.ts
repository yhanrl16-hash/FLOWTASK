import type {AdministrativeCancellationData,ProcessTask,Stage} from '../types';
import {ADMIN_EXPORT_HEADERS,administrativeExportFields,inspectionExempt} from './processSpreadsheet';
import {EXPORT_COMPLETENESS_PENDING_PREFIX,exportCompletenessPendings} from './exportCompletenessPendings';
import {normalizeProcessFieldLabel} from './processCustomFieldDeduplication';
import {approvalLocalDateTimeToIso} from './approvalForwardingPending';
import {validPaymentReference} from './paymentDataValidation';

type Header=typeof ADMIN_EXPORT_HEADERS[number];
export type ExportPendingEditorSpec={label:string;kind:'text'|'date'|'datetime-local'|'boolean'|'property'|'financial'|'payment'|'forward'|'approval'|'identity'|'stage'|'category'|'key';hint?:string};
export function exportPendingHeader(id:string):Header|undefined{
 if(!id.startsWith(EXPORT_COMPLETENESS_PENDING_PREFIX))return undefined;
 try{const value=decodeURIComponent(id.slice(EXPORT_COMPLETENESS_PENDING_PREFIX.length));return ADMIN_EXPORT_HEADERS.find(h=>h===value);}catch{return undefined;}
}
export function exportPendingEditorSpec(id:string,task:ProcessTask):ExportPendingEditorSpec|undefined{
 const h=exportPendingHeader(id);if(!h)return undefined;
 switch(h){
  case 'CHAVE':return {label:'Obra e venda',kind:'key',hint:'A chave é gerada automaticamente quando obra e venda são informadas.'};
  case 'IDENTIFICADOR':return {label:'Quadra e lote',kind:'property',hint:'Informe no formato QD 01 LT 02, mantendo os zeros.'};
  case 'DATA DA VISTORIA':return inspectionExempt(task)?undefined:{label:'Data da vistoria',kind:'date'};
  case 'VISTORIA COM FOTO':return inspectionExempt(task)?undefined:{label:'Possui vistoria com foto?',kind:'boolean'};
  case 'STATUS DA VISTORIA':return {label:'Possui benfeitoria?',kind:'boolean',hint:'Sim = COM CONSTRUÇÃO; Não = SEM CONSTRUÇÃO.'};
  case 'INADIMPLÊNCIA DESDE':return {label:h,kind:'date'};
  case 'DATA E HORA QUE O ACORDO FOI FEITO':case 'DATA E HORA DA LIBERAÇÃO DO DISTRATO (PARA CONFERÊNCIA)':return {label:h,kind:'datetime-local',hint:'Informe o registro efetivo; não será criada movimentação de etapa.'};
  case 'DATA E HORA DA LIBERAÇÃO DO DISTRATO (PARA APOVAÇÃO).':return {label:h,kind:'forward'};
  case 'DATA E HORA DA APROVAÇÃO':return {label:h,kind:'approval'};
  case 'VALOR DO DISTRATO':case 'VALOR A SER PROVISIONADO':return {label:h,kind:'financial',hint:'Preencha a fonte financeira abaixo; o total é calculado, não sobrescrito.'};
  case 'PROCESSOS DE PGTO':return {label:h,kind:(task.paymentEntries||[]).length?'payment':'text',hint:'Informe a referência real do processo de pagamento, sem declarar liquidação.'};
  case 'Nº DO PROCESSO':return {label:h,kind:'identity'};
  case 'STATUS DO PROCESSO DE DISTRATO':return undefined; // Derivado da etapa; não possui edição independente.
  case 'STATUS DO PROCESSO':return {label:h,kind:'stage'};
  case 'TIPO DO DISTRATO':return {label:h,kind:'category'};
  default:return {label:h,kind:'text'};
 }
}
const emptyAdmin=():AdministrativeCancellationData=>({inspectionCost:0,inspectionPhotoDate:'',inspectionStatus:'valida',daysSincePhoto:0,hasConstruction:false,hadCartorioNotification:false,cartorioCostsAmount:0,iptuCostsAmount:0,iptuBaseValue:0,iptuAdminRate:0,iptuProportionalMonths:0,iptuPendingAmount:0,legacyIptuConfirmed:false});
function custom(task:ProcessTask,header:string,value:string):ProcessTask{
 const fields={...task.customFields};
 const normalized=normalizeProcessFieldLabel(header);
 const matches=Object.keys(fields).filter(k=>normalizeProcessFieldLabel(task.customFieldLabels?.[k]||k)===normalized);
 if(matches.some(k=>String(fields[k]||'').trim()&&fields[k]!==value&&!(['DATA DA VISTORIA','VISTORIA COM FOTO'].includes(header)&&normalizeProcessFieldLabel(fields[k])==='DISPENSA DE VISTORIA')))throw Error('Já existe uma informação diferente na origem. Confira antes de alterar.');
 for(const k of matches.length?matches:[header])fields[k]=value;
 return {...task,customFields:fields};
}
const validDay=(value:string,now:Date)=>/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value+'T00:00:00Z'))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value&&value<=now.toISOString().slice(0,10);
export function applyExportPendingValue(task:ProcessTask,id:string,raw:string,stages:Stage[],now:Date):ProcessTask{
 const h=exportPendingHeader(id),spec=exportPendingEditorSpec(id,task),value=raw.trim();
 if(!h||!spec||!exportCompletenessPendings(task,stages,now).some(p=>p.id===id))throw Error('A pendência não está mais ativa. Atualize o processo.');
 if(!value||value.length>500||/^(?:n\/?a|não informado|nao informado|pendente|a definir|preenchimento pendente|aguardando cadastro|aguardando conferência|aguardando aprovação|aguardando programação financeira|etapa não identificada|etapa não definida|processo cancelado|[-–—]+)$/i.test(value))throw Error('Informe o dado real, sem marcadores de preenchimento.');
 if(!['text','date','datetime-local','boolean','property'].includes(spec.kind))throw Error('Utilize a edição vinculada à fonte deste campo.');
 let next:ProcessTask;
 const a=task.adminCancellationData||emptyAdmin();
 switch(h){
  case 'Obra':next={...task,enterprise:value};break;
  case 'LOTEAMENTO':next={...task,loteamento:value};break;
  case 'VENDA':next=custom(task,'Venda',value);break;
  case 'CÓD. CLIENTE':next={...task,clientId:value};break;
  case 'NOME DO CLIENTE':next={...task,clientName:value};break;
  case 'CPF/CNPJ DO CLIENTE':{const digits=value.replace(/\D/g,'');if(!/^(?:\d{11}|\d{14})$/.test(digits))throw Error('Informe CPF ou CNPJ com a quantidade correta de dígitos.');next={...task,clientDoc:digits};break;}
  case 'ANO REF. IPTU':next=task.adminCancellationData?{...task,adminCancellationData:{...task.adminCancellationData,iptuYearsDescription:value}}:custom(task,h,value);break;
  case 'Nº DE PARCELAS':{if(!/^[1-9]\d*$/.test(value)||!Number.isSafeInteger(Number(value)))throw Error('Informe uma quantidade inteira positiva.');next=task.adminCancellationData?{...task,adminCancellationData:{...task.adminCancellationData,refundInstallmentsCount:Number(value)}}:custom(task,h,value);break;}
  case 'IDENTIFICADOR':{
   const m=value.match(/^(?:QD|QUADRA)\s+([A-Z0-9-]+)\s+(?:LT|LOTE)\s+([A-Z0-9-]+)$/i);
   if(!m)throw Error('Use QD 01 LT 02.');
   if((task.quadra&&task.quadra!==m[1])||(task.lote&&task.lote!==m[2]))throw Error('Quadra ou lote já informado diverge do valor. Confira o cadastro.');
   next={...task,quadra:m[1],lote:m[2]};break;
  }
  case 'DATA DA VISTORIA':
   if(!validDay(value,now))throw Error('Informe a data real da vistoria, sem data futura.');
   next=task.adminCancellationData?{...task,adminCancellationData:{...task.adminCancellationData,inspectionPhotoDate:value}}:custom(task,h,value);break;
  case 'VISTORIA COM FOTO':
   if(value!=='SIM'&&value!=='NÃO')throw Error('Selecione SIM ou NÃO.');
   next=task.adminCancellationData?{...task,adminCancellationData:{...task.adminCancellationData,hasInspectionPhoto:value==='SIM'}}:custom(task,h,value);break;
  case 'STATUS DA VISTORIA':
   if(value!=='SIM'&&value!=='NÃO')throw Error('Selecione SIM ou NÃO.');
   next=task.adminCancellationData?{...task,adminCancellationData:{...task.adminCancellationData,hasImprovements:value==='SIM'}}:custom(task,'POSSUI BENFEITORIA',value);break;
  case 'INADIMPLÊNCIA DESDE':
   if(!validDay(value,now))throw Error('Informe uma data válida, sem data futura.');
   next={...task,adminCancellationData:{...a,defaultingSinceDate:value}};break;
  case 'DATA E HORA QUE O ACORDO FOI FEITO':case 'DATA E HORA DA LIBERAÇÃO DO DISTRATO (PARA CONFERÊNCIA)':{
   const iso=approvalLocalDateTimeToIso(value);if(!iso||Date.parse(iso)>now.getTime())throw Error('Informe data e hora reais, sem horário futuro.');
   next=custom(task,h,iso);
   break;
  }
  case 'PROCESSOS DE PGTO':
   if(!value.split(/\s*\/\s*/).every(v=>validPaymentReference(v)))throw Error('Informe referências válidas, separadas por /.');
   next=custom(task,h,[...new Set(value.split(/\s*\/\s*/).map(v=>v.trim()))].join(' / '));break;
  case 'CCI':case 'USR. CADASTRO':next=custom(task,h,value);break;
  default:throw Error('Este campo precisa ser preenchido na fonte correspondente.');
 }
 if(!String(administrativeExportFields(next,stages,now)[h]??'').trim())throw Error('A origem ainda não fornece o valor necessário. Confira a informação.');
 return next;
}
