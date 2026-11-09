import type {ProcessTask,Stage} from '../types';
import {lookupWorkCode} from '../services/companyWorks';
import {parseQuadraLote} from '../services/sheetProcessMapping';

/**
 * Sistema Corrente: identificação robusta de processos duplicados.
 * Não considere nome do titular isolado: uma pessoa pode ter mais de um lote.
 * Bloqueie apenas identidades suficientemente específicas, sem tentar adivinhar campos vazios.
 */
export type ProcessIdentityFields=Pick<ProcessTask,'clientId'|'clientName'|'enterprise'|'loteamento'|'quadra'|'lote'> & {
 id?:string;
 processNumber?:string;
 currentStageId?:string;
 companySpe?:string;
 customFields?:Record<string,string>;
};
export type ProcessDuplicateMatch={
 task:ProcessTask;
 stageName:string;
 reasons:string[];
};
const normalized=(value:unknown)=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toUpperCase();
const identifier=(value:unknown)=>normalized(value).replace(/[^A-Z0-9]/g,'');
const lotCode=(value:unknown)=>identifier(value).replace(/^0+(?=\d)/,'');
const field=(values:Record<string,string>|undefined,...names:string[])=>{
 if(!values)return '';
 const keys=new Set(names.map(identifier));
 return Object.entries(values).find(([key,val])=>keys.has(identifier(key))&&val.trim())?.[1]||'';
};
export function processRegistrationIdentity(candidate:ProcessIdentityFields){
 const work=lookupWorkCode(candidate.enterprise||'')||lookupWorkCode(candidate.loteamento||'')||
  identifier(candidate.enterprise||candidate.loteamento||candidate.companySpe||'');
 const rawAddress=field(candidate.customFields,'Identificador','Identificação do imóvel','Identificacao do imovel');
 const address=parseQuadraLote(rawAddress);
 const quadra=lotCode(candidate.quadra||address.quadra);
 const lote=lotCode(candidate.lote||address.lote);
 const clientId=identifier(candidate.clientId);
 const clientName=identifier(candidate.clientName);
 const sale=identifier(field(candidate.customFields,'Venda','Número da venda','Numero da venda','Chave'));
 const number=identifier(candidate.processNumber);
 return {work,quadra,lote,clientId,clientName,sale,number};
}
export function duplicateIdentityKeys(candidate:ProcessIdentityFields):string[]{
 const x=processRegistrationIdentity(candidate);
 if(!x.work)return [];
 const keys:string[]=[];
 // Venda + código da obra identifica a contratação sem depender do titular.
 if(x.sale)keys.push(['sale',x.work,x.sale].join(':'));
 // Mesmo lote e mesmo titular ou mesmo ID identificam duplicação de processo.
 if(x.quadra&&x.lote){
  if(x.clientId)keys.push(['client-id',x.work,x.quadra,x.lote,x.clientId].join(':'));
  if(x.clientName)keys.push(['client-name',x.work,x.quadra,x.lote,x.clientName].join(':'));
 }
 return keys;
}
export function findDuplicateProcesses(
 candidate:ProcessIdentityFields,
 existing:readonly ProcessTask[],
 stages:readonly Pick<Stage,'id'|'name'>[]=[]
):ProcessDuplicateMatch[]{
 const left=processRegistrationIdentity(candidate);
 const result:ProcessDuplicateMatch[]=[];
 for(const task of existing){
  if(candidate.id&&candidate.id===task.id)continue;
  const right=processRegistrationIdentity(task);
  if(!left.work||left.work!==right.work)continue;
  // Vendas diferentes identificam contratações distintas, mesmo com o mesmo titular e lote.
  if(left.sale&&right.sale&&left.sale!==right.sale)continue;
  const reasons:string[]=[];
  if(left.sale&&right.sale&&left.sale===right.sale)
   reasons.push('Mesma Venda e Obra');
  if(left.quadra&&left.lote&&right.quadra===left.quadra&&right.lote===left.lote){
   if(left.clientId&&right.clientId===left.clientId)
    reasons.push('Mesmo ID do titular, Quadra, Lote e Empreendimento');
   if(left.clientName&&right.clientName===left.clientName)
    reasons.push('Mesmo titular, Quadra, Lote e Empreendimento');
  }
  if(!reasons.length)continue;
  const stageName=stages.find(x=>x.id===task.currentStageId)?.name||
    [...(task.history||[])].reverse().find(x=>x.newStageName)?.newStageName||
    task.currentStageId||'Etapa não identificada';
  result.push({task,stageName,reasons});
 }
 return result.sort((a,b)=>b.reasons.length-a.reasons.length||
  a.task.processNumber.localeCompare(b.task.processNumber));
}
export function formatDuplicateProcessMessage(match:ProcessDuplicateMatch):string{
 const task=match.task;
 return 'Cadastro impedido: já existe o processo '+task.processNumber+
  ' na etapa '+match.stageName+'. '+
  match.reasons.join('; ')+'. '+
  'Titular: '+(task.clientName||'não informado')+
  '; Empreendimento: '+(task.loteamento||task.enterprise||'não informado')+
  '; Quadra '+(task.quadra||'—')+', Lote '+(task.lote||'—')+'.';
}
