import {getCompanyWorks,companyKey} from '../services/companyWorks';
import type {ProcessTask} from '../types';

export type BoletoObraOption={value:string;label:string};

/**
 * Consulta o catálogo de obras e os empreendimentos de processos já carregados.
 * Sem nova consulta nem mudanças de permissão: somente dados que o usuário já vê.
 */
export function boletoObraOptions(
 tasks:ReadonlyArray<Pick<ProcessTask,'enterprise'>>,
 configured:readonly string[]=[],
 currentValue='',
):BoletoObraOption[]{
 const options:BoletoObraOption[]=[];
 const seen=new Set<string>();
 const add=(raw:string|undefined,label?:string)=>{
  const value=(raw||'').trim().replace(/\s+/g,' ');
  if(!value)return;
  const key=companyKey(value);
  if(seen.has(key))return;
  seen.add(key);
  options.push({value,label:label||value});
 };
 // Only registered works carry an authoritative municipality. Older process and
 // free-text suggestions are not treated as new registered enterprises.
 void tasks; void configured;
 for(const row of getCompanyWorks())add(row.workCode,`${row.workCode} — ${row.city}/${row.uf} · ${row.loteamento||row.company}`);
 if(currentValue)add(currentValue,currentValue+' (nome digitado)');
 return options;
}
