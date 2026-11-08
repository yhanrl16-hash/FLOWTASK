import type {ProcessTask,Stage} from '../types';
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
} as const;
export type EditableProcessField=keyof typeof ZOHO_EDITABLE_FIELDS;
export type ZohoEditSetting={category:string;enabled:boolean;columns:Partial<Record<EditableProcessField,string>>};
export type ZohoEditSettings=ZohoEditSetting[];
const blocked=/CPF|CNPJ|TELEFONE|CELULAR|E-?MAIL|SENHA|TOKEN|DOCUMENTO|CHAVE|\bVENDA\b|C[ÓO]D(?:IGO|\.)?\s*(?:DA\s*)?OBRA|^OBRA$|^ROW_INDEX$|^VALOR\b|CUSTAS|SALDO|IPTU|^ID$/i;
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
    columns:Object.fromEntries(Object.entries(entry.columns).filter(([field,col])=>field in ZOHO_EDITABLE_FIELDS&&typeof col==='string'&&permittedZohoColumn(col))) as ZohoEditSetting['columns']
   }));
 }catch{return [];}
}
export function getZohoEditSetting(category:string):ZohoEditSetting{
 return readZohoEditSettings().find(x=>x.category===category)||{category,enabled:false,columns:{}};
}
export function saveZohoEditSetting(setting:ZohoEditSetting):void{
 if(!setting.category.trim())throw Error('Categoria inválida.');
 if(Object.entries(setting.columns).some(([field,col])=>!(field in ZOHO_EDITABLE_FIELDS)||typeof col!=='string'||!permittedZohoColumn(col)))
  throw Error('Há uma coluna inválida ou protegida. Chave, Venda, Obra, documentos e valores financeiros não podem ser editados automaticamente.');
 const names=Object.values(setting.columns).map(x=>x!.trim().toUpperCase());
 if(new Set(names).size!==names.length)throw Error('Duas informações não podem apontar para a mesma coluna Zoho.');
 const updated=[...readZohoEditSettings().filter(x=>x.category!==setting.category),setting];
 localStorage.setItem(ZOHO_EDIT_SETTINGS_KEY,JSON.stringify(updated));
 if(typeof window!=='undefined'&&typeof CustomEvent!=='undefined')window.dispatchEvent(new CustomEvent('flowtask-zoho-edit-setting-changed',{detail:{category:setting.category}}));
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
  const oldValue=String(before[field]??'');
  const newValue=String(after[field]??'');
  if(oldValue!==newValue){
   if(newValue.length>4000)throw Error('O campo '+ZOHO_EDITABLE_FIELDS[field]+' excede 4.000 caracteres e não pode ser enviado.');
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
  const value=String(task[field]??'');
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
