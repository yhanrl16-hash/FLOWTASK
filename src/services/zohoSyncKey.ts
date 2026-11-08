import type {ProcessTask,Stage} from '../types';
import {lookupWorkCode} from './companyWorks';

const plain=(value:unknown)=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase().replace(/\s+/g,' ');
export const canonicalKeyPart=(value:unknown)=>plain(value).replace(/[^A-Z0-9]/g,'');
export function zohoProcessKey(work:unknown,sale:unknown):string{
 const code=lookupWorkCode(work);
 const number=canonicalKeyPart(sale);
 if(!code||!number||code.length>20||number.length>35)throw Error('Obra e Venda são obrigatórias para compor a chave da planilha.');
 // Permitir informar a Chave completa no campo Venda sem duplicar o código da obra.
 if(number.startsWith(code)&&number.length>code.length)return number;
 return code+number;
}
export function taskZohoProcessKey(task:Pick<ProcessTask,'enterprise'|'loteamento'|'customFields'>):string{
 const fields=task.customFields||{};
 const sale=fields['Venda']||fields['VENDA']||fields['Número da venda']||fields['CHAVE']||fields['Chave'];
 const work=fields['Cód. obra']||fields['CÓD. OBRA']||fields['Obra']||task.enterprise||task.loteamento;
 if(!sale||!work)throw Error('O processo não possui Venda e Obra para a chave de sincronização.');
 // Chave armazenada na origem já pode incluir o código da obra (ex.: A45656).
 const code=lookupWorkCode(work);
 if(!code)throw Error('Código da Obra não identificado.');
 const asText=canonicalKeyPart(sale);
 if((fields['Chave']||fields['CHAVE'])===sale&&asText.startsWith(code)&&asText.length>code.length)
  return asText;
 return zohoProcessKey(code,sale);
}
export type ZohoRow=Record<string,unknown>;
const matchesHeader=(name:string,aliases:string[])=>aliases.some(alias=>canonicalKeyPart(alias)===canonicalKeyPart(name));
export function sheetValue(row:ZohoRow,aliases:string[]):string{
 const entries=Object.entries(row).filter(([name])=>matchesHeader(name,aliases));
 return entries.length===1?String(entries[0][1]??'').trim():'';
}
export function rowZohoProcessKey(row:ZohoRow):string{
 const key=canonicalKeyPart(sheetValue(row,['Chave']));
 if(key)return key;
 const work=sheetValue(row,['Cód. obra','Código da obra','Obra']);
 const sale=sheetValue(row,['Venda','Número da venda','Nº venda']);
 try{return zohoProcessKey(work,sale);}catch{return '';}
}
export function rowMatchesKey(row:ZohoRow,key:string):boolean{
 const expected=canonicalKeyPart(key);
 if(!expected||rowZohoProcessKey(row)!==expected)return false;
 const work=sheetValue(row,['Cód. obra','Código da obra']);
 const sale=sheetValue(row,['Venda','Número da venda']);
 if(work&&sale){try{return zohoProcessKey(work,sale)===expected;}catch{return false;}}
 return true;
}
export function oneSheetRowByKey(rows:readonly ZohoRow[],key:string):ZohoRow{
 const matches=rows.filter(row=>rowMatchesKey(row,key));
 if(matches.length!==1)throw Error(matches.length?'A chave '+key+' aparece em mais de uma linha. Sincronização interrompida.':'Chave '+key+' não encontrada na planilha vinculada.');
 return matches[0];
}
export function statusHeader(columns:readonly string[],preferred='STATUS DO PROCESSO'):string{
 const found=columns.filter(column=>canonicalKeyPart(column)===canonicalKeyPart(preferred));
 if(found.length!==1)throw Error('A coluna de status "'+preferred+'" não foi encontrada de forma única. Confira o mapeamento.');
 return found[0];
}
export function stageNameForTask(task:Pick<ProcessTask,'currentStageId'>,stages:readonly Pick<Stage,'id'|'name'>[]):string{
 const stage=stages.find(row=>row.id===task.currentStageId);
 if(!stage)throw Error('Etapa do processo não cadastrada.');
 return stage.name;
}
export function sheetCsvExactShape(
 columns:readonly string[],records:readonly ZohoRow[],
 tasks:readonly ProcessTask[],stages:readonly Pick<Stage,'id'|'name'>[],
 statusColumn='STATUS DO PROCESSO'
):{headers:string[];rows:string[][];matched:number}{
 if(!columns.length||new Set(columns).size!==columns.length)throw Error('Cabeçalhos da Zoho ausentes ou repetidos.');
 const status=statusHeader(columns,statusColumn);
 const map=new Map<string,ProcessTask>();
 for(const task of tasks){
  let key='';try{key=taskZohoProcessKey(task);}catch{continue;}
  if(map.has(key))throw Error('Há processos duplicados para a chave '+key+'. Revise antes de exportar.');
  map.set(key,task);
 }
 // Uma única Chave deve representar uma única linha também no CSV.
 // Sem esta proteção, dois registros Zoho com a mesma Chave herdariam a etapa
 // do mesmo processo e criariam uma exportação aparentemente válida.
 const seenRows=new Set<string>();
 for(const row of records){
  const key=rowZohoProcessKey(row);
  if(!key)continue; // Linhas externas sem chave permanecem intactas.
  if(seenRows.has(key))throw Error('A planilha Zoho contém a chave repetida '+key+'. Corrija a duplicidade antes de exportar.');
  seenRows.add(key);
 }
 let matched=0;
 const rows=records.map(row=>{
  const key=rowZohoProcessKey(row),task=key?map.get(key):undefined;
  if(task&& !rowMatchesKey(row,key))throw Error('Chave '+key+' inconsistente nos campos Obra/Venda da Zoho.');
  if(task)matched++;
  return columns.map(header=>header===status&&task?stageNameForTask(task,stages):String(row[header]??''));
 });
 return {headers:[...columns],rows,matched};
}
export function serializeZohoCsv(headers:readonly string[],rows:readonly (readonly string[])[]):string{
 const cell=(v:string)=>'"'+String(v).replace(/"/g,'""')+'"';
 return '\uFEFF'+[headers,...rows].map(row=>row.map(cell).join(';')).join('\r\n');
}
