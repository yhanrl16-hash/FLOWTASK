import React from 'react';
import {formatBRL} from '../utils/processCalculations';
import {calculateJudicialScenario,judicialPaidCents,type JudicialCalculation,type JudicialPaid,type JudicialRetention,type JudicialScenario} from '../utils/judicialRetentionCalculation';
const fields:[keyof JudicialPaid,string][]=[['principal','Principal'],['interest','Juros contratuais'],['correction','Correção monetária'],['addition','Acréscimos'],['discount','Descontos concedidos'],['cession','Cessão de direito']];
const amount=(v:number|undefined)=>v===undefined?'Não informado':formatBRL(v/100);
const numberInput=(value:number|undefined,onChange:(v:number|undefined)=>void,disabled:boolean,label:string,max?:number)=><input aria-label={label} className="w-full rounded border p-2 text-sm" type="number" step="0.01" min="0" max={max} value={value??''} disabled={disabled} onChange={e=>onChange(e.target.value===''?undefined:e.target.valueAsNumber)}/>;
export function JudicialRetentionPanel({value,onChange,canEdit}:{value:JudicialCalculation;onChange:(v:JudicialCalculation)=>void;canEdit:boolean}){
 let paid:number|undefined;try{paid=judicialPaidCents(value.paid)}catch{/* Sem base completa. */}
 const updateScenario=(key:'original'|'addendum',scenario:JudicialScenario)=>onChange({...value,[key]:scenario});
 return <section className="space-y-4 rounded-xl border border-indigo-200 p-4" aria-label="Cálculo judicial por demonstrativo">
  <h4 className="font-bold">Cálculo por demonstrativo UAU — distrato e aditivo</h4>
  <p className="text-xs">Informe a composição paga. Principal obrigatório; demais componentes vazios são considerados zero somente neste cálculo. As retenções têm bases independentes e arredondamento por rubrica.</p>
  <div className="grid gap-2 sm:grid-cols-3">{fields.map(([key,label])=><label className="text-xs font-semibold" key={key}>{label}{numberInput(value.paid[key],v=>onChange({...value,paid:{...value.paid,[key]:v}}),!canEdit,label)}</label>)}</div>
  <p className="font-semibold">Total pago: {amount(paid)}</p>
  <div className="grid gap-3 lg:grid-cols-2">{(['original','addendum'] as const).map(key=>{
   const scenario=value[key],title=key==='original'?'Distrato original':'Aditivo';
   let result:ReturnType<typeof calculateJudicialScenario>|undefined,error='';try{result=calculateJudicialScenario(value.paid,scenario)}catch(e){error=e instanceof Error?e.message:String(e)}
   const editRow=(id:string,patch:Partial<JudicialRetention>)=>updateScenario(key,{...scenario,rows:scenario.rows.map(row=>row.id===id?{...row,...patch}:row)});
   return <section key={key} className="space-y-3 rounded-lg border border-slate-300 p-3" aria-label={title}>
    <h5 className="font-bold">{title}</h5>
    {scenario.rows.map((row,i)=><div key={row.id} className="space-y-2 rounded border p-2">
     <label className="block text-xs">Descrição da retenção {i+1}<input className="block w-full rounded border p-2" value={row.description} disabled={!canEdit} onChange={e=>editRow(row.id,{description:e.target.value})}/></label>
     <label className="block text-xs">Modalidade<select className="block w-full rounded border p-2" value={row.mode} disabled={!canEdit} onChange={e=>editRow(row.id,{mode:e.target.value as JudicialRetention['mode']})}><option value="percent">Percentual</option><option value="fixed">Valor fixo</option></select></label>
     {row.mode==='percent'?<><label className="block text-xs">Incidência<select className="block w-full rounded border p-2" value={row.basis} disabled={!canEdit} onChange={e=>editRow(row.id,{basis:e.target.value as JudicialRetention['basis']})}><option value="paid">Parcelas recebidas (total pago)</option><option value="free">Livre — base específica</option><option value="subtotal">Subtotal após descontos anteriores</option></select></label>
     {row.basis==='free'&&<label className="block text-xs">Valor base (R$){numberInput(row.base,v=>editRow(row.id,{base:v}),!canEdit,title+' base '+(i+1))}</label>}
     <label className="block text-xs">Percentual (%) {numberInput(row.percent,v=>editRow(row.id,{percent:v}),!canEdit,title+' percentual '+(i+1),100)}</label></>:<label className="block text-xs">Valor fixo (R$){numberInput(row.amount,v=>editRow(row.id,{amount:v}),!canEdit,title+' valor fixo '+(i+1))}</label>}
     <p className="text-xs font-semibold">Retenção calculada: {amount(result?.rows[i]?.amountCents)}</p>
     <button type="button" disabled={!canEdit} className="rounded border px-2 py-1 text-xs" onClick={()=>updateScenario(key,{...scenario,rows:scenario.rows.filter(r=>r.id!==row.id)})}>Remover rubrica</button>
    </div>)}
    <button type="button" disabled={!canEdit} className="rounded border px-3 py-2 text-xs font-bold" onClick={()=>updateScenario(key,{...scenario,rows:[...scenario.rows,{id:crypto.randomUUID(),description:'',mode:'percent',basis:'free'}]})}>+ Adicionar retenção</button>
    <div className="grid gap-2 sm:grid-cols-2"><label className="text-xs">Custas (se houver){numberInput(scenario.costs,v=>updateScenario(key,{...scenario,costs:v}),!canEdit,title+' custas')}</label><label className="text-xs">Seguro (se houver){numberInput(scenario.insurance,v=>updateScenario(key,{...scenario,insurance:v}),!canEdit,title+' seguro')}</label></div>
    {error&&<p className="text-xs text-amber-700">{error}</p>}
    <p>Total retido: <strong>{amount(result?.retainedCents)}</strong></p><p>Valor a restituir: <strong>{amount(result?.refundCents)}</strong></p>
    {result&&result.balanceCents<0&&<p role="alert">Saldo contábil negativo: {formatBRL(result.balanceCents/100)}. Confira as rubricas.</p>}
    <button type="button" disabled={!canEdit||!result||result.balanceCents<0} className="rounded bg-indigo-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50" onClick={()=>onChange({...value,selected:key})}>{value.selected===key?'Selecionado para o acordo':'Usar '+title.toLowerCase()+' como valor do acordo'}</button>
   </section>
  })}</div>
  <label className="block text-xs">Valor devolvido anteriormente (informativo — não descontado automaticamente){numberInput(value.previousRefund,v=>onChange({...value,previousRefund:v}),!canEdit,'Valor devolvido anteriormente')}</label>
  <p className="text-xs">O aditivo é recalculado sobre o valor pago original. Não somar os dois resultados nem presumir quitação. A restituição efetiva depende do acordo e das baixas confirmadas.</p>
  <button type="button" className="rounded border px-3 py-2 text-xs" disabled={!canEdit||value.selected==='manual'} onClick={()=>onChange({...value,selected:'manual'})}>Usar valor do acordo informado manualmente</button>
 </section>
}
