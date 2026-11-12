import type {ProcessTask,Stage} from '../types';
import {getZohoSaleTarget} from './syncedSaleLookup';
import {extractZohoResourceId,insertZohoProcess} from './zohoSheet';
import {getZohoEditSetting,permittedZohoColumn,zohoProcessFieldValue} from './zohoEditSync';
import type {EditableProcessField} from './zohoEditSync';
import {taskZohoProcessKey,stageNameForTask} from './zohoSyncKey';
import {lookupWorkCode} from './companyWorks';

/** A nova venda é adicionada à aba configurada, nunca substitui uma linha. */
export async function syncNewProcessToZoho(task:ProcessTask,stages:readonly Pick<Stage,'id'|'name'>[]){
 if(task.customFields?.['Conferência da planilha']==='Pendente')
  return {kind:'no-target' as const};
 const target=getZohoSaleTarget(task.category);
 if(!target)return {kind:'no-target' as const};
 const key=taskZohoProcessKey(task);
 const work=lookupWorkCode(task.customFields?.['Obra']||task.enterprise||task.loteamento);
 if(!work||!key.startsWith(work)||key.length<=work.length)
  throw Error('Obra e Venda inválidas para inclusão na Zoho.');
 const sale=key.slice(work.length);
 const setting=getZohoEditSetting(task.category);
 const fields:Record<string,string>={
  'Chave':key,'Cód. obra':work,'Venda':sale,
  [target.statusColumn||'STATUS DO PROCESSO']:stageNameForTask(task,stages)
 };
 // O mapeamento é utilizado somente para os campos expressamente escolhidos.
 // Identidade e status são sempre incluídos na criação; dados financeiros permanecem intocados.
 const mandatory=new Set(Object.keys(fields).map(x=>x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase()));
 for(const [name,column] of Object.entries(setting.columns) as [EditableProcessField,string][]){
  if(!column||!permittedZohoColumn(column))continue;
  const normalized=column.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
  if(mandatory.has(normalized))continue;
  const value=zohoProcessFieldValue(task,name);
  if(value&&value.length<=4000)fields[column]=value;
 }
 const result=await insertZohoProcess({resourceId:extractZohoResourceId(target.link),
  worksheet:target.worksheet,headerRow:target.headerRow||2,key,fields});
 return {kind:'inserted' as const,key,columns:result.columns,rowIndex:result.rowIndex};
}
