import {useArchiveSignerDefaults} from '../hooks/useArchiveSignerDefaults';
import React,{useState} from 'react';
import type {ProcessTask,Stage} from '../types';
import type {AssigneeDirectoryEntry} from '../utils/processAssigneeRouting';
import {directoryPersonLabel} from '../utils/processAssigneeRouting';
import type {ArchiveReportSelection,ArchiveReportSignatures} from '../utils/archiveReport';
import type {ForwardProcesses} from './BatchRemittancePanel';
import {financeDispatchExpectation,type FinanceDispatchExpectation} from '../utils/financeDispatchActions';
import {financeDispatchAmount,financeDispatchBuckets,financeRemittances,financeDispatchEligible} from '../utils/financeDispatch';
import {exportFinanceDispatchPdf} from '../utils/financeDispatchReport';
import {formatRemittanceDelivery,validateRemittanceDateTime} from '../utils/processRemittance';
import {SearchableSelect} from './SearchableSelect';
import {allowsFinanceArchiveProtocol} from '../utils/documentMedium';
const money=(v:number)=>v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
type Props={userId?:string;tasks:ProcessTask[];stages:Stage[];directory:AssigneeDirectoryEntry[];signatures:(tasks:ProcessTask[],selection:ArchiveReportSelection)=>Promise<ArchiveReportSignatures>;onForward?:ForwardProcesses;onReturn?:(expected:FinanceDispatchExpectation[])=>Promise<void>;onOpen:(task:ProcessTask)=>void};
export function FinanceDispatchView({userId='',tasks,stages,directory,signatures,onForward,onReturn,onOpen}:Props){
 const [tab,setTab]=useState<'pending'|'sent'>('pending'),[search,setSearch]=useState(''),[selected,setSelected]=useState<string[]>([]),[focus,setFocus]=useState(''),[date,setDate]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
 const {selection,update,storageError}=useArchiveSignerDefaults(userId,'finance');
 const senderId=selection.senderId||'',receiverId=selection.receiverId||'';
 const setSender=(value:string)=>update('senderId',value),setReceiver=(value:string)=>update('receiverId',value);
 const buckets=financeDispatchBuckets(tasks,stages);
 const rows=buckets[tab].filter(t=>[t.clientName,t.processNumber,t.enterprise,t.quadra,t.lote].join(' ').toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR')));
 const chosen=rows.filter(t=>selected.includes(t.id)),current=rows.find(t=>t.id===focus)||rows[0];
 const people=directory.filter(p=>p.active);
 const reportCandidates=(chosen.length?chosen:rows).filter(allowsFinanceArchiveProtocol);
 const report=async(candidates:ProcessTask[],sent=tab==='sent',batchId?:string)=>{
  candidates=candidates.filter(allowsFinanceArchiveProtocol);
  if(!candidates.length)throw Error('Não há processos elegíveis para o protocolo financeiro. Processos digitais não são incluídos.');
  if(!senderId||!receiverId)throw Error('Selecione os responsáveis pelo envio e recebimento.');
  const actual=await signatures(candidates,{senderId,receiverId});
  if(!actual.sender||!actual.receiver)throw Error(actual.warning||'Responsáveis indisponíveis.');
  exportFinanceDispatchPdf(candidates,stages,{sent,batchId,sender:actual.sender,receiver:actual.receiver});
 };
 const run=async(action:()=>Promise<void>)=>{setBusy(true);setError('');setMessage('');try{await action();}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}};
 const submit=(alreadyDelivered=false)=>run(async()=>{
  if(!onForward||!chosen.length||chosen.length>50)throw Error('Selecione até 50 processos e confira a permissão.');
  validateRemittanceDateTime(date);
  if(alreadyDelivered){
   if(!window.confirm('Confirmar que os '+chosen.length+' processo(s) já foram entregues ao Financeiro na data e hora informadas? Eles sairão do relatório de pendentes.'))return;
   const batchId=crypto.randomUUID();
   const updated=await onForward(chosen.map(t=>t.id),'Depto Financeiro','Baixa de processo já entregue ao Financeiro.',batchId,date);
   setSelected([]);setFocus('');setTab('sent');setMessage('Baixa registrada para '+updated.length+' processo(s), sem emitir PDF. Protocolo de registro: '+batchId);
   return;
  }
  if(!senderId||!receiverId)throw Error('Selecione os responsáveis.');
  const actual=await signatures(chosen,{senderId,receiverId});
  if(!actual.sender||!actual.receiver)throw Error(actual.warning||'Responsáveis indisponíveis.');
  const batchId=crypto.randomUUID();
  const updated=await onForward(chosen.map(t=>t.id),'Depto Financeiro','Responsáveis indicados: '+actual.sender.name+' / '+actual.receiver.name,batchId,date);
  setSelected([]);setTab('sent');setMessage('Entrega registrada para '+updated.length+' processo(s). Protocolo: '+batchId);
  try{exportFinanceDispatchPdf(updated,stages,{sent:true,batchId,sender:actual.sender,receiver:actual.receiver});}catch(e){setError('A entrega foi registrada; falha na emissão do PDF. Consulte os encaminhados para reemitir.');}
 });
 const returnToPending=()=>run(async()=>{
  if(!onReturn||!chosen.length||chosen.length>50)throw Error('Selecione de 1 a 50 processos.');
  if(!window.confirm('Retornar '+chosen.length+' processo(s) para Pendentes de envio do Financeiro? A entrega ao Arquivo Geral e os pagamentos serão preservados.'))return;
  await onReturn(chosen.map(financeDispatchExpectation));
  setSelected([]);setFocus('');setTab('pending');setMessage('Processos retornados para Pendentes de envio.');
 });
 return <section aria-label="Central de encaminhamentos ao Financeiro" className="space-y-4">
  <div className="grid gap-2 sm:grid-cols-3">
   {(['pending','sent'] as const).map(key=><button type="button" key={key} aria-pressed={tab===key} onClick={()=>{setTab(key);setSelected([]);setFocus('');}} className={'rounded-xl border p-3 text-left '+(tab===key?'border-emerald-500':'border-slate-400/30')}><span className="block text-xs">{key==='pending'?'Pendentes de envio':'Encaminhados'}</span><strong className="text-2xl">{buckets[key].length}</strong></button>)}
   <div className="rounded-xl border border-slate-400/30 p-3"><span className="block text-xs">Valor total pendente</span><strong className="text-lg">{money(buckets.pending.reduce((sum,t)=>sum+Math.round(financeDispatchAmount(t)*100),0)/100)}</strong></div>
  </div>
  <p className="text-xs">Processos digitais não integram o protocolo de arquivo financeiro. Remessas anteriores permanecem no histórico de encaminhamentos.</p>
  <input aria-label="Pesquisar processos financeiros" placeholder="Pesquisar cliente, processo, obra, quadra ou lote..." value={search} onChange={e=>{setSearch(e.target.value);setSelected([]);}} className="w-full rounded-lg border border-slate-400/30 bg-transparent p-2 text-sm"/>
  <div className="grid gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
   <div className="rounded-xl border border-slate-400/30 overflow-hidden">
    <div className="flex items-center gap-2 border-b border-slate-400/30 p-3"><input type="checkbox" aria-label="Selecionar todos os processos visíveis" checked={rows.length>0&&rows.every(t=>selected.includes(t.id))} onChange={e=>setSelected(e.target.checked?rows.map(t=>t.id):[])}/><strong className="text-sm">{rows.length} processos</strong><span className="ml-auto text-xs">{chosen.length} selecionados</span></div>
    {rows.map(t=><div key={t.id} className={'flex items-center gap-3 border-b border-slate-400/20 p-3 '+(current?.id===t.id?'bg-emerald-500/10':'')}><input type="checkbox" aria-label={'Selecionar '+t.processNumber} checked={selected.includes(t.id)} onChange={e=>setSelected(old=>e.target.checked?[...old,t.id]:old.filter(id=>id!==t.id))}/><button type="button" onClick={()=>setFocus(t.id)} className="min-w-0 flex-1 text-left"><strong className="block truncate text-sm">{t.clientName}</strong><span className="block text-xs">Processo {t.processNumber||'não cadastrado'} · {t.enterprise} · QD {t.quadra} LT {t.lote}</span></button><span className="whitespace-nowrap text-sm font-semibold">{money(financeDispatchAmount(t))}</span></div>)}
    {!rows.length&&<p className="p-4 text-sm">Nenhum processo encontrado.</p>}
   </div>
   <aside className="space-y-3 rounded-xl border border-slate-400/30 p-4">
    <h3 className="font-semibold">Detalhes do processo</h3>
    {current?<><strong>{current.clientName}</strong><p className="text-sm">Nº Processo: {current.processNumber||'Não cadastrado'}</p><p className="text-sm">{current.enterprise} · QD {current.quadra} LT {current.lote}</p><p className="font-semibold">{money(financeDispatchAmount(current))}</p><p className="text-xs">Financeiro: {financeRemittances(current).length?'Encaminhado':'Pendente de envio'}</p>{financeRemittances(current).map(r=><div key={r.id} className="border-t border-slate-400/30 pt-2 text-xs break-all"><p>Protocolo: {r.batchId}</p><p>{r.effectiveSentAt?formatRemittanceDelivery(r.effectiveSentAt):'Entrega efetiva não registrada'}</p><p>Registrado por: {r.sentBy}</p></div>)}<button type="button" onClick={()=>onOpen(current)} className="rounded border border-slate-400/40 px-3 py-2 text-xs">Abrir processo</button></>:<p className="text-xs">Selecione um processo.</p>}
   </aside>
  </div>
  <div className="grid gap-3 rounded-xl border border-slate-400/30 p-3 sm:grid-cols-2">
   {([{label:'Responsável pelo envio',value:senderId,set:setSender},{label:'Responsável pelo recebimento',value:receiverId,set:setReceiver}]).map(f=><label key={f.label} className="text-xs font-semibold">{f.label}<SearchableSelect value={f.value} onChange={e=>f.set(e.target.value)} className="mt-1 w-full rounded border p-2"><option value="">Selecione</option>{people.map(p=><option key={p.id} value={p.id}>{directoryPersonLabel(p)}</option>)}{f.value&&!people.some(p=>p.id===f.value)&&<option value={f.value} disabled>Cadastro indisponível; selecione novamente</option>}</SearchableSelect></label>)}
   <p className="text-xs sm:col-span-2">Os responsáveis selecionados permanecem como padrão neste navegador até a próxima edição.</p>{storageError&&<p role="alert" className="text-xs text-rose-600 sm:col-span-2">Não foi possível salvar o padrão neste navegador.</p>}
   {tab==='pending'&&onForward&&<label className="text-xs">Data e hora efetivas da entrega<input type="datetime-local" value={date} onChange={e=>setDate(e.target.value)} className="mt-1 block w-full rounded border border-slate-400/30 bg-transparent p-2"/></label>}
   <div className="flex flex-wrap items-end gap-2"><button type="button" disabled={busy||!reportCandidates.length} onClick={()=>void run(()=>report(reportCandidates))} className="rounded border border-slate-400/40 px-3 py-2 text-xs font-semibold disabled:opacity-50">Emitir relatório (PDF)</button>{tab==='pending'&&onForward&&<button type="button" disabled={busy||!chosen.length||chosen.length>50||!date||chosen.some(t=>!financeDispatchEligible(t,stages))} onClick={()=>void submit()} className="rounded bg-emerald-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">Confirmar entrega e emitir protocolo</button>}{tab==='pending'&&onForward&&<button type="button" disabled={busy||!chosen.length||chosen.length>50||!date||chosen.some(t=>!financeDispatchEligible(t,stages))} onClick={()=>void submit(true)} className="rounded bg-emerald-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">Dar baixa — já entregue</button>}</div>
   {tab==='pending'&&onForward&&<p className="text-xs sm:col-span-2">A baixa de processos já entregues registra a data e hora reais, sem exigir assinaturas para novo relatório ou gerar PDF. Não altera pagamentos nem a entrega ao Arquivo Geral.</p>}
  </div>
  {tab==='sent'&&onReturn&&<div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-400/30 p-3"><button type="button" disabled={busy||!chosen.length||chosen.length>50} onClick={()=>void returnToPending()} className="rounded border border-amber-500 px-3 py-2 text-xs font-bold disabled:opacity-50">Retornar para Pendentes de envio ({chosen.length})</button><span className="text-xs">Somente o encaminhamento financeiro será cancelado.</span></div>}
  {tab==='pending'&&chosen.some(t=>!financeDispatchEligible(t,stages))&&<p role="status" className="text-xs">Regularize os pagamentos sem número, data ou valor válido antes de confirmar uma nova entrega.</p>}
  {message&&<p role="status" className="text-sm">{message}</p>}{error&&<p role="alert" className="text-sm text-rose-500">{error}</p>}
 </section>;
}
