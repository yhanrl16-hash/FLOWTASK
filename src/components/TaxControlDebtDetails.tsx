import React,{useState} from 'react';
import type {ProcessTask} from '../types';
import {taxControlDebtDetails} from '../utils/taxControlDebtPending';
const money=(value:number)=>value.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
export function TaxControlDebtDetails({task}:{task:ProcessTask}){
 const [notice,setNotice]=useState('');
 const rows=taxControlDebtDetails(task);
 if(!rows.length)return null;
 const total=rows.reduce((sum,row)=>sum+Math.round(row.amount*100),0)/100;
 const format=(value:number|undefined)=>value===undefined?'A conferir':money(value);
 const copy=async()=>{
  const text=['Débitos informados — Controle de Tributos',...rows.map(row=>row.label+' | '+row.period+' | Débito informado: '+money(row.amount)+' | Cliente: '+format(row.client)+' | Empresa: '+format(row.company)+(row.note?' | '+row.note:'')),'Total informado: '+money(total)].join('\n');
  try{await navigator.clipboard.writeText(text);setNotice('Detalhes copiados.');}catch{setNotice('Não foi possível copiar automaticamente.');}
 };
 return <section className="mt-2 min-w-0 space-y-2 rounded-lg border p-3 text-xs" aria-label="Detalhes dos débitos informados">
  <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="font-bold">Débitos informados no processo</h4><button type="button" className="rounded border px-2 py-1 font-semibold" onClick={()=>void copy()}>Copiar detalhes</button></div>
  <div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr className="border-b"><th className="p-1.5">Receita</th><th className="p-1.5">Exercício</th><th className="p-1.5 text-right">Informado</th><th className="p-1.5 text-right">Cliente</th><th className="p-1.5 text-right">Empresa</th></tr></thead><tbody>
   {rows.map(row=><React.Fragment key={row.id}><tr className="border-t align-top"><td className="p-1.5">{row.label}</td><td className="p-1.5">{row.period}</td><td className="whitespace-nowrap p-1.5 text-right font-semibold">{money(row.amount)}</td><td className="whitespace-nowrap p-1.5 text-right">{format(row.client)}</td><td className="whitespace-nowrap p-1.5 text-right">{format(row.company)}</td></tr>{row.note&&<tr><td colSpan={5} className="px-1.5 pb-2">{row.note}</td></tr>}</React.Fragment>)}
  </tbody><tfoot><tr className="border-t font-bold"><td colSpan={2} className="p-1.5">Total informado</td><td className="whitespace-nowrap p-1.5 text-right">{money(total)}</td><td colSpan={2}/></tr></tfoot></table></div>
  <p>Valores de origem, sem somar taxa administrativa ou custas ao débito municipal. Registre no Controle de Tributos e confirme o lançamento; isso não comprova pagamento.</p>
  {notice&&<p role="status">{notice}</p>}
 </section>;
}
