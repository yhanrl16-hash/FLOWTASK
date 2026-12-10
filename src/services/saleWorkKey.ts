import type {ProcessTask} from '../types';
import {lookupWorkCode} from './companyWorks';

const plain=(value:unknown)=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase().replace(/\s+/g,' ');
export const canonicalKeyPart=(value:unknown)=>plain(value).replace(/[^A-Z0-9]/g,'');
export function saleWorkKey(work:unknown,sale:unknown):string{
 const code=lookupWorkCode(work);
 const number=canonicalKeyPart(sale);
 if(!code||!number||code.length>20||number.length>35)throw Error('Obra e Venda são obrigatórias para compor a chave da planilha.');
 // Permitir informar a Chave completa no campo Venda sem duplicar o código da obra.
 if(number.startsWith(code)&&number.length>code.length)return number;
 return code+number;
}
export function taskSaleWorkKey(task:Pick<ProcessTask,'enterprise'|'loteamento'|'customFields'>):string{
 const fields=task.customFields||{};
 const sale=fields['Venda']||fields['VENDA']||fields['Número da venda']||fields['CHAVE']||fields['Chave'];
 const work=fields['Cód. obra']||fields['CÓD. OBRA']||fields['Obra']||task.enterprise||task.loteamento;
 if(!sale||!work)throw Error('O processo não possui Venda e Obra para a chave da venda.');
 // Chave armazenada na origem já pode incluir o código da obra (ex.: A45656).
 const code=lookupWorkCode(work);
 if(!code)throw Error('Código da Obra não identificado.');
 const asText=canonicalKeyPart(sale);
 if((fields['Chave']||fields['CHAVE'])===sale&&asText.startsWith(code)&&asText.length>code.length)
  return asText;
 return saleWorkKey(code,sale);
}
export type SheetRow=Record<string,unknown>;
const matchesHeader=(name:string,aliases:string[])=>aliases.some(alias=>canonicalKeyPart(alias)===canonicalKeyPart(name));
export function sheetValue(row:SheetRow,aliases:string[]):string{
 const entries=Object.entries(row).filter(([name])=>matchesHeader(name,aliases));
 return entries.length===1?String(entries[0][1]??'').trim():'';
}
export function rowSaleWorkKey(row:SheetRow):string{
 const key=canonicalKeyPart(sheetValue(row,['Chave']));
 if(key)return key;
 const work=sheetValue(row,['Cód. obra','Código da obra','Obra']);
 const sale=sheetValue(row,['Venda','Número da venda','Nº venda']);
 try{return saleWorkKey(work,sale);}catch{return '';}
}
export function rowMatchesKey(row:SheetRow,key:string):boolean{
 const expected=canonicalKeyPart(key);
 if(!expected||rowSaleWorkKey(row)!==expected)return false;
 const work=sheetValue(row,['Cód. obra','Código da obra']);
 const sale=sheetValue(row,['Venda','Número da venda']);
 if(work&&sale){try{return saleWorkKey(work,sale)===expected;}catch{return false;}}
 return true;
}
