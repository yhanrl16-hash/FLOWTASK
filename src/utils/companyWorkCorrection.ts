import type {ProcessTask} from '../types';
import {standardTaskName} from './processIdentity';
import {companyKey,companyWorkAlias,companyWorkMetadata,findCompanyWorkByLoteamento,isCommissionWork,type CompanyWork} from '../services/companyWorks';
import {canonicalKeyPart,taskZohoProcessKey,zohoProcessKey} from '../services/zohoSyncKey';

/** Preserva a identidade de venda quando existe uma chave explícita de origem. */
export function companyCorrectionConflictsWithSale(fields:Record<string,string>,workCode:string):boolean{
 const sourceKey=canonicalKeyPart(fields['Chave']||fields['CHAVE']);
 if(!sourceKey)return false;
 const sale=fields['Venda']||fields['VENDA']||fields['Número da venda'];
 const code=canonicalKeyPart(workCode);
 if(!code)return true;
 try{
  return sale?sourceKey!==zohoProcessKey(workCode,sale):
   !(sourceKey.startsWith(code)&&sourceKey.length>code.length);
 }catch{return true;}
}

export function companyCorrectionForTask(task:ProcessTask,catalog:readonly CompanyWork[]){
 const fields=task.customFields||{};
 const lot=(task.loteamento||'').trim();
 const enterprise=task.enterprise||'';
 const code=companyKey(enterprise);
 const matches=catalog.filter(row=>code&&[row.workCode,companyWorkAlias(row)].some(value=>companyKey(value)===code));
 // A obra da comissão não pode ser substituída automaticamente pela SPE do imóvel.
 if(matches.length===1&&isCommissionWork(matches[0]))return null;
 const row=lot?findCompanyWorkByLoteamento(lot,catalog):
  findCompanyWorkByLoteamento(enterprise,catalog)||
  findCompanyWorkByLoteamento(fields['Loteamento cadastrado']||'',catalog)||
  (matches.length===1?matches[0]:undefined);
 if(!row)return null;
 const metadata=Object.fromEntries(Object.entries(companyWorkMetadata(row)).filter(([,value])=>value));
 if('CÓD. OBRA' in fields)metadata['CÓD. OBRA']=row.workCode;
 const corrected={enterprise:row.workCode,companySpe:row.company,loteamento:row.loteamento||task.loteamento||''};
 const taskName=standardTaskName({...task,...corrected});
 const after={...corrected,taskName};
 const previous={enterprise:task.enterprise,companySpe:task.companySpe,loteamento:task.loteamento,taskName:task.taskName};
 if(Object.keys(after).every(key=>after[key as keyof typeof after]===previous[key as keyof typeof previous])&&
  Object.entries(metadata).every(([key,value])=>!value||fields[key]===value))return null;

 const sale=fields['Venda']||fields['VENDA']||fields['Número da venda'];
 const blocked=companyCorrectionConflictsWithSale(fields,row.workCode);
 const before={...previous,sourceKey:fields['Chave']||fields['CHAVE']||'',sale:sale||'',metadata:Object.fromEntries(Object.keys(metadata).map(key=>[key,fields[key]??null]))};
 return {before,after,metadata,blocked};
}

export function planCompanyWorkCorrections(tasks:readonly ProcessTask[],catalog:readonly CompanyWork[]){
 const key=(task:ProcessTask)=>{try{return taskZohoProcessKey(task);}catch{return '';}};
 const owners=new Map<string,Set<string>>();
 const add=(value:string,id:string)=>{
  if(!value)return;
  const ids=owners.get(value)||new Set<string>();
  ids.add(id);
  owners.set(value,ids);
 };
 const candidates=tasks.flatMap(task=>{
  add(key(task),task.id);
  const change=companyCorrectionForTask(task,catalog);
  if(!change)return [];
  const targetKey=key({...task,...change.after,customFields:{...task.customFields,...change.metadata}});
  if(!change.blocked)add(targetKey,task.id);
  return [{id:task.id,processNumber:task.processNumber,...change,targetKey}];
 });
 return candidates.map(row=>({...row,blocked:row.blocked||(owners.get(row.targetKey)?.size||0)>1}));
}
export type CompanyWorkCorrection=ReturnType<typeof planCompanyWorkCorrections>[number];
