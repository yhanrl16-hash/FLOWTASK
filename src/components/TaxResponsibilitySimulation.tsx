import React from 'react';
import {SearchableSelect} from './SearchableSelect';
import type {ProcessTask} from '../types';
import {buildTaxResponsibility,reconcileTaxRow} from '../utils/taxResponsibilitySimulation';
import {formatBRL} from '../utils/processCalculations';

const money=(cents:number|null)=>cents===null?'—':formatBRL(cents/100);
const field='w-28 rounded border border-slate-300 bg-transparent p-1.5 text-right tabular-nums';
function TaxDetails({task}:{task:ProcessTask}){
 const {rows,warnings}=buildTaxResponsibility(task.adminCancellationData);
 const [overrides,setOverrides]=React.useState<Record<string,{bill?:string;client?:string}>>({});
 const [status,setStatus]=React.useState('');
 const data=rows.map(row=>({...row,...reconcileTaxRow(row,overrides[row.id]?.bill,overrides[row.id]?.client)}));
 const valid=data.length>0&&data.every(row=>row.valid)&&warnings.length===0;
 const total=(key:'bill'|'client'|'company')=>data.some(row=>row[key]===null)?null:data.reduce((sum,row)=>sum+(row[key]??0),0);
 const edit=(id:string,key:'bill'|'client',value:string)=>{setOverrides(old=>({...old,[id]:{...old[id],[key]:value}}));setStatus('');};
 const textFor=(side:'client'|'company')=>data.filter(row=>(row[side]??0)>0).map(row=>row.revenue+' ('+row.year+'): '+money(row[side])).concat('TOTAL: '+money(total(side))).join('\n');
 async function copy(side:'client'|'company'){
  try{await navigator.clipboard.writeText(textFor(side));setStatus('Valores copiados.');}
  catch{setStatus('Não foi possível copiar automaticamente. Selecione o texto abaixo.');}
 }
 return <div className="space-y-3">
  <div className="flex flex-wrap gap-4 text-xs text-slate-700"><span>Venda: <strong>{task.adminCancellationData?.saleDate||'Não informada'}</strong></span><span>Data de cálculo: <strong>{task.adminCancellationData?.calculationDate||'Não informada'}</strong></span><span>Divisor: <strong>{task.adminCancellationData?.iptuYearDivisor??360}</strong></span></div>
  {warnings.map(warning=><p key={warning} role="status" className="rounded border border-amber-300 p-2 text-sm font-medium text-amber-700">{warning}</p>)}
  {!rows.length?<p className="text-sm text-slate-600">Não há receitas anuais discriminadas neste processo.</p>:<>
   <div className="grid gap-2 sm:grid-cols-3">{(['bill','client','company'] as const).map((key,i)=><div key={key} className="rounded-lg border p-3"><p className="text-xs text-slate-600">{['Total dos boletos','Cliente (sem taxa administrativa)','Empresa'][i]}</p><p className="text-xl font-bold tabular-nums">{money(total(key))}</p></div>)}</div>
   <div className="overflow-auto rounded border"><table className="w-full min-w-[840px] text-xs">
    <thead className="bg-slate-100 text-slate-800"><tr>{['Exercício','Receita / período','Base do processo','Boleto integral (R$)','Cliente sem taxa (R$)','Empresa','Conferência'].map(label=><th key={label} scope="col" className="p-2 text-left">{label}</th>)}</tr></thead>
    <tbody>{data.map(row=><tr key={row.id} className="border-t">
     <td className="p-2 font-semibold">{row.year??'Não identificado'}</td>
     <td className="p-2">{row.revenue}{row.periods.filter(p=>p!==String(row.year)).map(p=><span key={p} className="block text-[10px]">{p}</span>)}</td>
     <td className="p-2 tabular-nums">{money(row.sourceCents)}</td>
     <td className="p-2"><input aria-label={row.revenue+' '+row.year+' boleto integral'} type="number" min="0" step="0.01" className={field} value={overrides[row.id]?.bill??(row.billCents/100).toFixed(2)} onChange={e=>edit(row.id,'bill',e.target.value)}/></td>
     <td className="p-2"><input aria-label={row.revenue+' '+row.year+' cliente sem taxa'} type="number" min="0" step="0.01" className={field} value={overrides[row.id]?.client??(row.clientCents/100).toFixed(2)} onChange={e=>edit(row.id,'client',e.target.value)}/></td>
     <td className={'p-2 font-bold tabular-nums '+(!row.valid?'text-red-700':'text-slate-800')}>{money(row.company)}</td>
     <td className={'p-2 font-semibold '+(row.valid?'text-emerald-700':'text-red-700')}>{row.valid?'Conciliado':'Revisar'}{(overrides[row.id]?.bill!==undefined||overrides[row.id]?.client!==undefined)&&<span className="block text-[10px]">Ajuste local</span>}</td>
    </tr>)}</tbody>
   </table></div>
   <div className="flex flex-wrap items-center justify-between gap-2"><p role="status" className={'text-sm font-semibold '+(valid?'text-emerald-700':'text-red-700')}>{valid?'Valores conciliados com os boletos informados.':'Conciliação pendente: confira as receitas e os valores.'}</p><button type="button" className="rounded border px-3 py-1.5 text-xs" onClick={()=>{setOverrides({});setStatus('');}}>Restaurar dados do processo</button></div>
   <div className="grid gap-3 md:grid-cols-2">{(['client','company'] as const).map(side=><section key={side} className="space-y-2 rounded border p-3"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">Lançamento — {side==='client'?'Cliente':'Empresa'}</h3><button type="button" disabled={!valid} onClick={()=>void copy(side)} className="rounded bg-indigo-700 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">Copiar valores</button></div><textarea aria-label={'Lançamentos '+side} readOnly value={valid?textFor(side):'Concilie as receitas antes de copiar.'} rows={Math.min(10,data.length+2)} className="w-full rounded border bg-transparent p-2 font-mono text-xs"/></section>)}</div>
   {status&&<p role="status" className="text-sm">{status}</p>}
  </>}
 </div>;
}
export function TaxResponsibilitySimulation({tasks}:{tasks:ProcessTask[]}){
 const [taskId,setTaskId]=React.useState('');
 const task=tasks.find(item=>item.id===taskId);
 return <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
  <header><h2 className="text-lg font-bold text-slate-900">Composição proporcional de tributos</h2><p className="text-sm text-slate-600">Importe IPTU, lixo, CIP e honorários por exercício para lançar no Controle de Tributos. A taxa administrativa não compõe o boleto.</p></header>
  <label className="block text-sm font-semibold">Processo<SearchableSelect aria-label="Processo para composição tributária" value={taskId} onChange={e=>setTaskId(e.target.value)} className="mt-1 block w-full rounded border border-slate-300 bg-transparent p-2 text-sm"><option value="">Selecione um processo</option>{tasks.map(item=><option key={item.id} value={item.id}>{item.processNumber} — {item.clientName} — {item.quadra}/{item.lote} — {item.loteamento}</option>)}</SearchableSelect></label>
  <p className="text-xs text-slate-600">Confira o integral de cada boleto atualizado. A parcela da empresa é a diferença entre o integral e o proporcional do cliente. Ajustes são apenas para esta simulação; não alteram o distrato nem gravam pagamentos.</p>
  {task&&<TaxDetails key={task.id} task={task}/>}
 </section>;
}
