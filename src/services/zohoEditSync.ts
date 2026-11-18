import type {ProcessTask,Stage} from '../types';
import {loadFormCatalog} from './formCatalog';
import {stageNameForTask,taskZohoProcessKey} from './zohoSyncKey';
import {getZohoSaleTarget} from './syncedSaleLookup';
import {extractZohoResourceId,updateZohoFields} from './zohoSheet';

/** Configuração explícita por categoria. Nunca gravar automaticamente CPF, valores ou colunas de identidade. */
export const ZOHO_EDIT_SETTINGS_KEY='flowtask_zoho_edit_settings_v1';
export const ZOHO_EDITABLE_FIELDS={
 clientName:'Nome do titular',
 clientId:'ID do cliente',
 loteamento:'Loteamento',
 quadra:'Quadra',
 lote:'Lote',
 currentAssignee:'Responsável',
 department:'Departamento',
 priority:'Prioridade',
 description:'Descrição',
 notes:'Observações',
 paymentDate:'Data do pagamento',
 paymentProcessNumber:'Número do processo de pagamento',
 generatedProcessComment:'Comentário do processo',
 generatedPaymentComment:'Comentário de pagamento',
 taskName:'Nome da tarefa',
 processNumber:'Número do processo',
 processType:'Tipo de processo',
 sublote:'Sublote',
 companySpe:'Empresa/SPE',
 openedAt:'Data de abertura',
 expectedEndAt:'Previsão de conclusão',
 'distratoData.distratoNotes':'Observações da tela de distrato',
 'agreementData.iptuPeriod':'Período de IPTU do acordo',
 'agreementData.firstDueDate':'Primeiro vencimento do acordo',
 'agreementData.lawyerFirstDueDate':'Primeiro vencimento dos honorários',
 'agreementData.hasConstruction':'Acordo — possui construção',
 'agreementData.hasIptuPayment':'Acordo — possui pagamento de IPTU',
 'agreementData.iptuPaymentPeriod':'Período de IPTU a pagar',
 'agreementData.terminationReason':'Motivo do distrato/acordo',
 'agreementData.hasAddendum':'Acordo — possui aditivo',
 'agreementData.addendumNumber':'Número do aditivo',
 'agreementData.addendumDate':'Data do aditivo',
 'agreementData.addendumNotes':'Observações do aditivo',
 'agreementData.hasCompensation':'Acordo — possui indenização',
 'agreementData.compensationNotes':'Observações da indenização',
 'adminCancellationData.inspectionPhotoDate':'Data da foto de vistoria',
 'adminCancellationData.inspectionStatus':'Status da vistoria',
 'adminCancellationData.inspectionNotes':'Observações da vistoria',
 'adminCancellationData.hasConstruction':'Cancelamento — possui construção',
 'adminCancellationData.hasInspectionPhoto':'Vistoria com foto',
 'adminCancellationData.hasImprovements':'Possui benfeitorias',
 'adminCancellationData.cartorioName':'Cartório / comarca',
 'adminCancellationData.cartorioNotificationNumber':'Número da notificação de cartório',
 'adminCancellationData.cartorioSentDate':'Data de envio ao cartório',
 'adminCancellationData.cartorioReturnDate':'Data de retorno do cartório',
 'adminCancellationData.cartorioStatus':'Situação da notificação',
 'adminCancellationData.defaultingSinceDate':'Inadimplente desde',
 'adminCancellationData.iptuYearsDescription':'Exercícios de IPTU',
 'adminCancellationData.wasteFeeYearsDescription':'Exercícios de taxa de lixo',
 'adminCancellationData.iptuOriginalPeriodAsOf':'Data de referência do IPTU',
 'adminCancellationData.saleDate':'Data da venda',
 'adminCancellationData.calculationDate':'Data do cálculo',
 'adminCancellationData.iptuStartDate':'Início do período de IPTU',
 'adminCancellationData.terminationReason':'Motivo do cancelamento',
 'adminCancellationData.refundFirstDueDate':'Primeiro vencimento da restituição',
 'adminCancellationData.forwardingStatusText':'Texto de encaminhamento',
 'adminCancellationData.administrativeNotes':'Observações do cancelamento',
 'adminCancellationData.requestDate':'Data do requerimento',
 'adminCancellationData.formalizationDate':'Data de formalização',
 'adminCancellationData.analystName':'Analista responsável',
} as const;
/** Campos financeiros cadastrados manualmente. Disponíveis para associar
 * à estrutura Zoho; nenhum desses valores é atualizado por /api/update-fields. */
export const ZOHO_FINANCIAL_FIELDS={
 'distratoData.paidPrincipalAmount':'Valor principal pago (R$)',
 'distratoData.contractInterestAmount':'Juros contratual (R$)',
 'distratoData.monetaryCorrectionAmount':'Correção (R$)',
 'distratoData.additionAmount':'Acréscimo (R$)',
 'distratoData.discountAmount':'Desconto (R$)',
 'distratoData.assignmentOfRightsAmount':'Cessão de direito (R$)',
 'distratoData.retentionPercentage':'Percentual de retenção',
 'distratoData.totalPaidAmount':'Total pago calculado (R$)',
 'distratoData.calculatedRetentionAmount':'Retenção calculada (R$)',
 'distratoData.totalToReceive':'Restituição calculada (R$)',
 'adminCancellationData.cartorioCostsAmount':'Custas de cartório (R$)',
 'adminCancellationData.iptuCostsAmount':'Custas de IPTU (R$)',
 'adminCancellationData.iptuBaseValue':'Base do IPTU (R$)',
 'adminCancellationData.iptuAdminRate':'Taxa administrativa IPTU (%)',
 'adminCancellationData.iptuYearDivisor':'Divisor anual IPTU',
 'adminCancellationData.iptuPendingAmount':'IPTU em aberto (R$)',
 'adminCancellationData.iptuOriginalPeriodAmount':'IPTU original do período (R$)',
 'adminCancellationData.provisionedRefundAmount':'Valor de restituição provisionado (R$)',
 'adminCancellationData.iptuAndWasteTotalAmount':'IPTU e lixo total (R$)',
 'adminCancellationData.refundInstallmentsCount':'Parcelas de restituição',
 'adminCancellationData.refundInstallmentAmount':'Valor da parcela de restituição (R$)',
 'agreementData.agreementAmount':'Valor do acordo (R$)',
 'agreementData.iptuWithheldAmount':'IPTU retido do acordo (R$)',
 'agreementData.netAmountToReceive':'Valor líquido do acordo (R$)',
 'agreementData.installmentsCount':'Número de parcelas do acordo',
 'agreementData.firstDueDate':'Primeiro vencimento',
 'agreementData.lawyerFeesAmount':'Honorários advocatícios (R$)',
 'agreementData.lawyerInstallmentsCount':'Parcelas de honorários',
 'agreementData.iptuPaymentAmount':'IPTU do acordo a pagar (R$)',
 'agreementData.compensationAmount':'Indenização do acordo (R$)',
} as const;
export type EditableProcessField=keyof typeof ZOHO_EDITABLE_FIELDS | `customFields.extra:${string}`;
export function zohoFieldLabel(field:EditableProcessField):string{
 if(Object.hasOwn(ZOHO_EDITABLE_FIELDS,field))return ZOHO_EDITABLE_FIELDS[field as keyof typeof ZOHO_EDITABLE_FIELDS];
 const extra=loadFormCatalog().fields.find(f=>'customFields.extra:'+f.id===field);
 return extra?.label||field;
}
export function permittedZohoField(field:string):field is EditableProcessField{
 if(Object.hasOwn(ZOHO_EDITABLE_FIELDS,field))return true;
 return loadFormCatalog().fields.some(f=>f.active&&f.kind!=='number'&&
  !/CPF|CNPJ|TELEFONE|CELULAR|EMAIL|SENHA|TOKEN|DOCUMENTO|CHAVE|VALOR|IPTU|CUSTAS|SALDO/i.test(f.label)&&
  field==='customFields.extra:'+f.id);
}
export type ZohoEditSetting={category:string;enabled:boolean;columns:Partial<Record<EditableProcessField,string>>;financialColumns?:Partial<Record<keyof typeof ZOHO_FINANCIAL_FIELDS,string>>};
export type ZohoEditSettings=ZohoEditSetting[];
const blocked=/CPF|CNPJ|TELEFONE|CELULAR|E-?MAIL|SENHA|TOKEN|DOCUMENTO|CHAVE|\bVENDA\b|C[ÓO]D(?:IGO|\.)?\s*(?:DA\s*)?OBRA|^OBRA$|^ROW_INDEX$|^VALOR\b|CUSTAS|SALDO|IPTU|^ID$|^STATUS DO PROCESSO(?: DE DISTRATO)?$/i;
/** Rejeita controles, aspas e barra invertida, sem regex de escape ambígua. */
const invalidFinancialColumnName=(column:string):boolean=>
 [...column].some(character=>character.charCodeAt(0)<32||character==='"'||character.charCodeAt(0)===92);
export function permittedZohoColumn(column:string):boolean{
 return Boolean(column.trim())&&column.length<=110&&!/[\x00-\x1f"\\]/.test(column)&&!blocked.test(column.normalize('NFD').replace(/[\u0300-\u036f]/g,''));
}
export function readZohoEditSettings():ZohoEditSettings{
 try{
  const raw:unknown=JSON.parse(localStorage.getItem(ZOHO_EDIT_SETTINGS_KEY)||'[]');
  if(!Array.isArray(raw))return [];
  return raw.filter((entry):entry is ZohoEditSetting=>Boolean(entry&&typeof entry==='object'&&typeof entry.category==='string'&&typeof entry.enabled==='boolean'&&entry.columns&&typeof entry.columns==='object'))
   .map(entry=>({
    category:entry.category,enabled:entry.enabled,
    columns:Object.fromEntries(Object.entries(entry.columns).filter(([field,col])=>permittedZohoField(field)&&typeof col==='string'&&permittedZohoColumn(col))) as ZohoEditSetting['columns'],
    financialColumns:Object.fromEntries(Object.entries(entry.financialColumns||{}).filter(([field,col])=>Object.hasOwn(ZOHO_FINANCIAL_FIELDS,field)&&typeof col==='string'&&col.length<=110&&!invalidFinancialColumnName(col))) as ZohoEditSetting['financialColumns']
   }));
 }catch{return [];}
}
export function getZohoEditSetting(category:string):ZohoEditSetting{
 return readZohoEditSettings().find(x=>x.category===category)||{category,enabled:false,columns:{}};
}
/** Mesma validação da escrita local, também usada ANTES da confirmação remota. */
export function validateZohoEditSetting(setting:ZohoEditSetting):void{
 if(!setting.category.trim())throw Error('Categoria inválida.');
 if(Object.entries(setting.columns).some(([field,col])=>!permittedZohoField(field)||typeof col!=='string'||!permittedZohoColumn(col)))
  throw Error('Há uma coluna inválida ou protegida. Chave, Venda, Obra, documentos e valores financeiros não podem ser editados automaticamente.');
 if(Object.entries(setting.financialColumns||{}).some(([field,column])=>!Object.hasOwn(ZOHO_FINANCIAL_FIELDS,field)||typeof column!=='string'||column.length>110||invalidFinancialColumnName(column)))throw Error('Coluna financeira de referência inválida.');
 const names=Object.values(setting.columns).map(x=>x!.trim().toUpperCase());
 if(new Set(names).size!==names.length)throw Error('Duas informações não podem apontar para a mesma coluna Zoho.');
}
export function saveZohoEditSetting(setting:ZohoEditSetting):void{
 validateZohoEditSetting(setting);
 const updated=[...readZohoEditSettings().filter(x=>x.category!==setting.category),setting];
 localStorage.setItem(ZOHO_EDIT_SETTINGS_KEY,JSON.stringify(updated));
 if(typeof window!=='undefined'&&typeof CustomEvent!=='undefined')window.dispatchEvent(new CustomEvent('flowtask-zoho-edit-setting-changed',{detail:{category:setting.category}}));
}
/** Resolve apenas caminhos constantes da lista permitida, sem executar expressões. */
export function zohoProcessFieldValue(task:ProcessTask,field:EditableProcessField):string{
 if(field.startsWith('customFields.extra:'))return task.customFields?.[field.slice('customFields.'.length)]||'';
 const path=field.split('.');
 let value:unknown=task;
 for(const segment of path){
  if(!value||typeof value!=='object')return '';
  value=(value as Record<string,unknown>)[segment];
 }
 if(typeof value==='boolean')return value?'Sim':'Não';
 if(typeof value==='string')return value;
 if(typeof value==='number'&&Number.isFinite(value))return String(value);
 return '';
}
export type ZohoEditPatch={key:string;category:string;fields:Record<string,string>};
export function buildZohoEditPatch(
 before:ProcessTask,after:ProcessTask,stages:readonly Pick<Stage,'id'|'name'>[],
 setting:ZohoEditSetting
):ZohoEditPatch|null{
 if(!setting.enabled||before.category!==after.category)return null;
 const previousKey=taskZohoProcessKey(before);
 const key=taskZohoProcessKey(after);
 if(previousKey!==key)throw Error('Obra ou Venda foi alterada: confirme a Chave na Zoho antes de sincronizar outros dados.');
 const fields:Record<string,string>={};
 // Status de etapa é um vínculo obrigatório quando a sincronização automática está ativada.
 if(before.currentStageId!==after.currentStageId){
  const target=getZohoSaleTarget(after.category);
  if(!target)throw Error('Planilha Zoho não configurada para esta categoria.');
  fields[target.statusColumn||'STATUS DO PROCESSO']=stageNameForTask(after,stages);
 }
 for(const [field,column] of Object.entries(setting.columns) as [EditableProcessField,string][]){
  if(!column||!permittedZohoColumn(column))continue;
  const oldValue=zohoProcessFieldValue(before,field);
  const newValue=zohoProcessFieldValue(after,field);
  if(oldValue!==newValue){
   if(newValue.length>4000)throw Error('O campo '+zohoFieldLabel(field)+' excede 4.000 caracteres e não pode ser enviado.');
   fields[column]=newValue;
  }
 }
 return Object.keys(fields).length?{key,category:after.category,fields}:null;
}
/** Reenvio manual, sem reescrever colunas não mapeadas. Valores vazios são ignorados
 * para não apagar involuntariamente campos pré-existentes na Zoho. */
export async function retryZohoMappedProcess(
 task:ProcessTask,stages:readonly Pick<Stage,'id'|'name'>[]
):Promise<{kind:'disabled'|'no-target'|'updated'|'already-current';key?:string;columns?:string[]}>{
 const setting=getZohoEditSetting(task.category);
 if(!setting.enabled)return {kind:'disabled'};
 const target=getZohoSaleTarget(task.category);
 if(!target)return {kind:'no-target'};
 const key=taskZohoProcessKey(task);
 const fields:Record<string,string>={
  [target.statusColumn||'STATUS DO PROCESSO']:stageNameForTask(task,stages)
 };
 for(const [field,column] of Object.entries(setting.columns) as [EditableProcessField,string][]){
  if(!column||!permittedZohoColumn(column))continue;
  const value=zohoProcessFieldValue(task,field);
  if(value&&value.length<=4000)fields[column]=value;
 }
 const result=await updateZohoFields({
  resourceId:extractZohoResourceId(target.link),worksheet:target.worksheet,
  headerRow:target.headerRow||2,key,fields
 });
 return {kind:result.updated?'updated':'already-current',key,columns:Object.keys(fields)};
}
export async function syncZohoEditedProcess(
 before:ProcessTask,after:ProcessTask,stages:readonly Pick<Stage,'id'|'name'>[]
):Promise<{kind:'disabled'|'no-target'|'no-change'|'updated'|'already-current';key?:string;columns?:string[]}>{
 const setting=getZohoEditSetting(after.category);
 if(!setting.enabled)return {kind:'disabled'};
 const target=getZohoSaleTarget(after.category);
 if(!target)return {kind:'no-target'};
 const patch=buildZohoEditPatch(before,after,stages,setting);
 if(!patch)return {kind:'no-change'};
 const result=await updateZohoFields({resourceId:extractZohoResourceId(target.link),worksheet:target.worksheet,
  headerRow:target.headerRow||2,key:patch.key,fields:patch.fields});
 return {kind:result.updated?'updated':'already-current',key:patch.key,columns:Object.keys(patch.fields)};
}
