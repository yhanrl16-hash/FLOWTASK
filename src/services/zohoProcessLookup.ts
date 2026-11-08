import {lookupWorkCode} from './companyWorks';
import {saleWorkRowMatches} from './saleWorkMatching';
import {extractZohoResourceId,lookupZohoByKey} from './zohoSheet';
import {zohoProcessKey,rowMatchesKey} from './zohoSyncKey';
import type {ZohoRecord} from './zohoSheet';

type Target={category:string;link:string;worksheet:string;headerRow?:number};
const normalize=(value:unknown)=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase().replace(/\s+/g,' ');
const find=(row:ZohoRecord,key:string)=>Object.entries(row).find(([name])=>normalize(name)===normalize(key))?.[1];
const identifier=(value:unknown)=>normalize(value).replace(/[^A-Z0-9]/g,'');
export type ZohoMatchedProcess={row:ZohoRecord;name:string;clientId:string;lot:string;identifier:string;work:string;sale:string;fields:Record<string,string>};
export async function matchZohoProcess(category:string,work:string,sale:string):Promise<ZohoMatchedProcess>{
 const workCode=lookupWorkCode(work);
 if(!workCode||!identifier(sale))throw Error('Informe a venda e o código da obra (ex.: A5, A4, A3, P4).');
 let targets:Target[]=[];
 try{const parsed:unknown=JSON.parse(localStorage.getItem('flowtask_zoho_targets_v1')||'[]');if(Array.isArray(parsed))targets=parsed.filter((v):v is Target=>!!v&&typeof v.category==='string'&&typeof v.link==='string'&&typeof v.worksheet==='string');}catch{throw Error('Configuração Zoho inválida neste navegador.');}
 const target=targets.find(t=>t.category===category);
 if(!target)throw Error('Cadastre o link Zoho para '+category+' em Configurações → Importação de dados.');
 const key=zohoProcessKey(workCode,sale);
 const response=await lookupZohoByKey({
  resourceId:extractZohoResourceId(target.link),
  worksheet:target.worksheet,headerRow:target.headerRow||2,key
 });
 const row=response.record;
 if(!rowMatchesKey(row,key)||!saleWorkRowMatches(row,sale,workCode))
  throw Error('A Zoho retornou uma linha com Chave, Venda ou Obra divergente. Preenchimento bloqueado.');
 const safeFields=Object.fromEntries(Object.entries(row).filter(([key])=>!(/CPF|CNPJ|TELEFONE|CELULAR|E-MAIL|EMAIL|DOCUMENTO PESSOAL/i.test(normalize(key)))).map(([key,value])=>[key,String(value??'')]));
 return{row,name:String(find(row,'NOME DO CLIENTE')??''),clientId:String(find(row,'CÓD. CLIENTE')??''),lot:String(find(row,'LOTEAMENTO')??''),identifier:String(find(row,'IDENTIFICADOR')??''),work:String(find(row,'CÓD. OBRA')??''),sale:String(find(row,'VENDA')??''),fields:safeFields};
}
