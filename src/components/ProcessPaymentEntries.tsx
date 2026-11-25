import {processPaymentSources,type PaymentSourceRow} from '../utils/processPaymentSources';
import React,{useState} from 'react';
import type {ProcessTask,ProcessPaymentEntry} from '../types';
import {summarizePaymentEntries,validatePaymentEntry} from '../utils/paymentEntries';
import {formatBRL} from '../utils/processCalculations';
const money=(c:number)=>formatBRL(c/100);
const day=(d:string)=>d?d.split('-').reverse().join('/'):'Não informada';
const field='w-full rounded border border-slate-400 p-2 text-sm';
export function PaymentEntriesSummary({tasks,onOpen}:{tasks:ProcessTask[];onOpen?:(task:ProcessTask)=>void}){
 const groups=summarizePaymentEntries(tasks.flatMap(task=>(task.paymentEntries||[]).map(entry=>({...entry,task}))));
 const total=groups.reduce((s,g)=>s+g.totalCents,0),paid=groups.reduce((s,g)=>s+g.paidCents,0);
 return <section className="rounded-xl border p-4 space-y-3">
 <h3 className="font-bold">Resumo dos pagamentos cadastrados por data prevista</h3>
 <p className="text-xs">Somente registros deste painel; não soma previsões calculadas, manutenção ou liquidação legada. Cancelados excluídos.</p>
 <div className="grid sm:grid-cols-3 gap-2 text-sm"><div>Total: <strong>{money(total)}</strong></div><div>Pago: <strong>{money(paid)}</strong></div><div>A pagar: <strong>{money(total-paid)}</strong></div></div>
 {!groups.length&&<p>Nenhum pagamento cadastrado.</p>}
 {groups.map(g=><details key={g.date} className="rounded border p-2"><summary className="cursor-pointer font-semibold">{day(g.date)} — {g.entries.length} registro(s) — {money(g.totalCents)} (a pagar: {money(g.pendingCents)})</summary>
 <div className="overflow-x-auto"><table className="w-full text-xs"><thead><tr>{['Obra','Titular','Quadra','Lote','Parcela','Finalidade','Processo de pagamento','Valor','Situação','Data efetiva'].map(h=><th key={h} className="text-left p-2">{h}</th>)}</tr></thead><tbody>{g.entries.map(e=><tr key={e.task.id+':'+e.id} className="border-t"><td className="p-2">{e.task.enterprise}</td><td>{onOpen?<button type="button" className="underline" onClick={()=>onOpen(e.task)}>{e.task.clientName||'Não informado'}</button>:e.task.clientName}</td><td>{e.task.quadra}</td><td>{e.task.lote}</td><td>{e.parcel}</td><td>{e.purpose}</td><td>{e.processNumber}</td><td>{money(e.amountCents)}</td><td>{e.status}</td><td>{day(e.paidDate)}</td></tr>)}</tbody></table></div></details>)}
 </section>
}
export function ProcessPaymentEntries({task,actor,onSave}:{task:ProcessTask;actor:string;onSave?:(entries:ProcessPaymentEntry[])=>Promise<boolean>}){
 const records=task.paymentEntries||[];
 const sources=processPaymentSources(task);
 const agreement=task.agreementData;
 const [sourceId,setSourceId]=useState('');
 const allocated=(id:string,except='')=>records.filter(r=>r.id!==except&&r.sourceId===id&&r.status!=='cancelado').reduce((s,r)=>s+r.amountCents,0);
 const [draft,setDraft]=useState<ProcessPaymentEntry|null>(null),[amount,setAmount]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[baseline,setBaseline]=useState('');
 const start=(r?:ProcessPaymentEntry,source?:PaymentSourceRow)=>{setSourceId(source?.id||r?.sourceId||'');setDraft(r?{...r}:{id:crypto.randomUUID(),parcel:source?.parcel||'',purpose:source?.purpose||'IPTU',amountCents:source?Math.max(0,source.amountCents-allocated(source.id)):0,plannedDate:source?.dueDate||'',processNumber:source?.processNumber||'',status:'programado',paidDate:'',proof:'',updatedAt:'',updatedBy:''});setAmount(r?(r.amountCents/100).toFixed(2):source?(Math.max(0,source.amountCents-allocated(source.id))/100).toFixed(2):'');setBaseline(JSON.stringify(records));setError('');setNotice('');};
 const save=async()=>{
 if(!draft||!onSave||busy)return;
 if(baseline!==JSON.stringify(records)){setError('Registros alterados em outra sessão. Reabra a edição.');return;}
 const raw=amount.trim().replace(',','.');
 const entry={...draft,...(sourceId?{sourceId}:{}),amountCents:/^\d+(?:\.\d{1,2})?$/.test(raw)?Math.round(Number(raw)*100):NaN,paidDate:draft.status==='pago'?draft.paidDate:'',proof:draft.status==='pago'?draft.proof.trim():'',updatedBy:actor,updatedAt:new Date().toISOString()};
 const source=sources.find(s=>s.id===sourceId);
 if(sourceId&&(!source||entry.status!=='cancelado'&&allocated(sourceId,entry.id)+entry.amountCents>source.amountCents)){setError('O valor ultrapassa o saldo da parcela de origem ou o cronograma mudou.');return;}
 const issue=validatePaymentEntry(entry,records);if(issue){setError(issue);return;}
 setBusy(true);setError('');
 try{if(await onSave([...records.filter(r=>r.id!==entry.id),entry])){setDraft(null);setNotice('Registro salvo.');}else setError('Salvamento não confirmado.');}catch{setError('Falha ao salvar.');}finally{setBusy(false);}
 };
 return <section className="rounded-xl border p-4 space-y-3">
 <h3 className="font-bold">Cadastro de pagamentos</h3>
 <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">{[['Titular',task.clientName],['ID do cliente',task.clientId],['Obra',task.enterprise],['Empresa',task.companySpe],['Quadra',task.quadra],['Lote',task.lote],['Loteamento',task.loteamento],['Processo',task.processNumber]].map(([label,value])=><div key={label}>{label}<div className="font-semibold">{value||'Não informado'}</div></div>)}</div>
 <h4 className="font-bold">Parcelas recuperadas do processo</h4>
 {agreement&&<div className="flex flex-wrap gap-4 text-xs">{[['Líquido do requerente',agreement.netAmountToReceive],['Aditivo financeiro',agreement.financialAddendumAmount],['Indenização',agreement.compensationAmount]].map(([label,value])=><div key={String(label)}>{label}: <strong>{typeof value==='number'?formatBRL(value):'Não informado'}</strong></div>)}<p className="w-full">Aditivo e indenização compõem o acordo; não são somados novamente ao cronograma.</p></div>}
 {!sources.length&&<p className="text-xs">Nenhuma parcela válida recuperada. Confira o cronograma salvo.</p>}
 {!!sources.length&&<div className="overflow-x-auto"><table className="w-full text-xs"><thead><tr>{['Parcela','Finalidade','Vencimento','Valor original','Saldo a vincular','Ação'].map(h=><th key={h} className="text-left p-2">{h}</th>)}</tr></thead><tbody>{sources.map(s=><tr key={s.id} className="border-t"><td className="p-2">{s.parcel}</td><td>{s.purpose}</td><td>{day(s.dueDate)}</td><td>{money(s.amountCents)}</td><td>{money(s.amountCents-allocated(s.id))}</td><td>{onSave&&<button type="button" disabled={busy||!!draft||allocated(s.id)>=s.amountCents} className="underline" onClick={()=>start(undefined,s)}>Vincular pagamento</button>}</td></tr>)}</tbody></table></div>}
 <p className="text-xs">Não recadastre pagamentos já controlados pela manutenção ou liquidação legada. Este cadastro não modifica os cálculos oficiais.</p>
 {onSave&&<button type="button" disabled={busy||!!draft} className="rounded bg-sky-700 text-white px-3 py-2 font-bold" onClick={()=>start()}>+ Adicionar pagamento</button>}
 {records.map(r=><div key={r.id} className="flex flex-wrap gap-3 border-b py-2 text-xs"><strong>Parcela {r.parcel} · {r.purpose}</strong><span>{day(r.plannedDate)}</span><span>Proc. {r.processNumber}</span><strong>{money(r.amountCents)}</strong><span>{r.status}</span>{onSave&&<button type="button" className="underline" disabled={busy||!!draft} onClick={()=>start(r)}>Editar</button>}</div>)}
 {draft&&onSave&&<div className="grid sm:grid-cols-2 gap-2 border rounded p-3">
 {([['Parcela','parcel'],['Finalidade','purpose'],['Número do processo de pagamento','processNumber'],['Data prevista','plannedDate']] as const).map(([label,key])=><label key={key}>{label}<input className={field} type={key==='plannedDate'?'date':'text'} value={draft[key]} readOnly={!!sourceId&&key==='parcel'} list={key==='purpose'?'payment-purpose-options':undefined} onChange={e=>setDraft({...draft,[key]:e.target.value})}/></label>)}
 <datalist id="payment-purpose-options">{['Provisionado','Aditivo','Indenização','Honorários','IPTU','Custas','Restituição do requerente'].map(p=><option key={p} value={p}/>)}</datalist>
 <label>Valor (R$)<input className={field} inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)}/></label>
 <label>Situação<select className={field} value={draft.status} onChange={e=>setDraft({...draft,status:e.target.value as ProcessPaymentEntry['status']})}>{['programado','pago','cancelado'].map(s=><option key={s}>{s}</option>)}</select></label>
 {draft.status==='pago'&&<><label>Data efetiva<input className={field} type="date" value={draft.paidDate} onChange={e=>setDraft({...draft,paidDate:e.target.value})}/></label><label>Referência do comprovante<input className={field} value={draft.proof} onChange={e=>setDraft({...draft,proof:e.target.value})}/></label></>}
 <button type="button" disabled={busy} className="rounded bg-sky-700 text-white p-2" onClick={()=>void save()}>{busy?'Salvando…':'Salvar pagamento'}</button><button type="button" disabled={busy} onClick={()=>{setDraft(null);setError('')}}>Cancelar edição</button></div>}
 {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
 <PaymentEntriesSummary tasks={[task]}/>
 </section>;
}
