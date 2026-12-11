import {SearchableSelect} from './SearchableSelect';
import React,{useState,useRef} from 'react';
import type {ProcessTask,RemittanceDestination} from '../types';
import {REMITTANCE_DESTINATIONS,validateRemittanceDateTime} from '../utils/processRemittance';
import {exportArchiveRemittancePDF} from '../utils/processPdfExport';
import {allowsFinanceArchiveProtocol} from '../utils/documentMedium';
export type ForwardProcesses=(ids:string[],destination:RemittanceDestination,notes:string,batchId:string,effectiveSentAt?:string)=>Promise<ProcessTask[]>;
export function BatchRemittancePanel({tasks,onForward,onClear,archiveOnly=false,compactHeading=false}:{tasks:ProcessTask[];onForward:ForwardProcesses;onClear:(ids?:string[])=>void;archiveOnly?:boolean;compactHeading?:boolean}){
 const [destination,setDestination]=useState<RemittanceDestination>(archiveOnly?'Arquivo Geral':'Arquivo & Financeiro');
 const [effectiveSentAt,setEffectiveSentAt]=useState('');
 const [notes,setNotes]=useState('');const [busy,setBusy]=useState(false);const [message,setMessage]=useState('');const [error,setError]=useState('');
 const [completed,setCompleted]=useState<ProcessTask[]>([]);const batch=useRef('');const batchKey=useRef('');const [completedBatch,setCompletedBatch]=useState('');
 const digitalSelected=tasks.some(t=>!allowsFinanceArchiveProtocol(t));
 const financeBlocked=destination!=='Arquivo Geral'&&digitalSelected;
 const submit=async(alreadyDelivered=false)=>{
  if(busy||!tasks.length)return;
  try{validateRemittanceDateTime(effectiveSentAt);}catch(e){setError(e instanceof Error?e.message:String(e));return;}
  const target=alreadyDelivered?'Arquivo Geral':destination;
  if(target!=='Arquivo Geral'&&digitalSelected){setError('A seleção contém processos digitais. Use Arquivo Geral ou selecione apenas os processos não digitais para o Financeiro.');return;}
  const recordedNotes=alreadyDelivered?['Baixa de processo já entregue ao Arquivo Geral.',notes.trim()].filter(Boolean).join(' '):notes;
  if(alreadyDelivered&&!window.confirm('Confirmar que os '+tasks.length+' processo(s) selecionado(s) já foram entregues ao Arquivo Geral na data e hora informadas? Eles sairão do relatório de pendentes.'))return;
  setBusy(true);setError('');setMessage('');
  const key=JSON.stringify([tasks.map(t=>t.id).sort(),target,recordedNotes,effectiveSentAt]);
  if(!batch.current||batchKey.current!==key){batch.current=crypto.randomUUID();batchKey.current=key;}
  try{const updated=await onForward(tasks.map(t=>t.id),target,recordedNotes,batch.current,effectiveSentAt);if(!alreadyDelivered){setCompleted(updated);setCompletedBatch(batch.current);}else{setCompleted([]);setCompletedBatch('');}setMessage(alreadyDelivered?`${updated.length} baixa(s) registrada(s). Os processos entregues saem das pendências do Arquivo.`:`${updated.length} entrega(s) registrada(s) para ${target}.`);batch.current='';onClear(tasks.map(t=>t.id));}
  catch(e){setError(e instanceof Error?e.message:'Não foi possível registrar a remessa.');}
  finally{setBusy(false);}
 };
 const download=()=>{try{exportArchiveRemittancePDF(completed,undefined,{explicitSelection:true,batchId:completedBatch});}catch{setError('A remessa está salva. Não foi possível gerar a guia; tente novamente.');}};
 return <section aria-label="Encaminhamento de processos selecionados" className="space-y-3 rounded-xl border border-purple-200 bg-purple-50 p-4">
  {!compactHeading&&<h2 className="text-sm font-bold text-purple-950">{archiveOnly?'Encaminhar processos para o Arquivo':'Encaminhar demandas para Arquivo e Financeiro'}</h2>}
  <p className="text-xs">Selecione processos pelas caixas da lista. Apenas os selecionados e visíveis entram nesta remessa. O encaminhamento registra destino e histórico sem finalizar ou arquivar automaticamente o processo.</p>
  <p className="text-sm font-semibold">{compactHeading?'Máximo de 50 processos por remessa':tasks.length+' processo(s) selecionado(s) · máximo de 50'}</p>
  {tasks.length>0&&<p className="text-xs break-words">{tasks.map(t=>t.processNumber).join(', ')}</p>}
  <label className="block text-xs font-semibold">Destino<SearchableSelect aria-label="Destino das demandas" value={destination} disabled={busy} onChange={e=>{batch.current='';setDestination(e.target.value as RemittanceDestination);}} className="ml-2 rounded border bg-white p-2">{REMITTANCE_DESTINATIONS.filter(d=>!archiveOnly||d!=='Depto Financeiro').map(d=><option key={d}>{d}</option>)}</SearchableSelect></label>
  {financeBlocked&&<p role="status" className="text-xs font-semibold text-rose-800">A seleção contém processos digitais. Para estes, utilize somente Arquivo Geral; remova-os da seleção para enviar ao Financeiro.</p>}
  {archiveOnly&&<p className="text-xs font-semibold text-emerald-900">Para processos já entregues, informe a data e hora reais e use Dar baixa — já entregue. A baixa registra somente o Arquivo Geral, sem exigir emissão de relatório.</p>}
  <label className="block text-xs font-semibold">Data e hora efetivas da entrega ao departamento<input type="datetime-local" aria-label="Data e hora efetivas da entrega ao departamento" required value={effectiveSentAt} disabled={busy} onChange={e=>{batch.current='';setEffectiveSentAt(e.target.value);}} className="ml-2 rounded border bg-white p-2"/><span className="block text-xs font-normal">Horário de Brasília. Informe quando a entrega realmente ocorreu.</span></label>
  <label className="block text-xs font-semibold">Demanda / observações<textarea aria-label="Demanda e observações da remessa" maxLength={2000} disabled={busy} value={notes} onChange={e=>{batch.current='';setNotes(e.target.value);}} className="mt-1 w-full rounded border bg-white p-2"/></label>
  <div className="flex flex-wrap gap-2"><button type="button" disabled={busy||!tasks.length||tasks.length>50||!effectiveSentAt||financeBlocked} onClick={()=>void submit()} className="rounded bg-purple-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-50">{busy?'Registrando remessa…':'Confirmar entrega dos selecionados'}</button>{archiveOnly&&<button type="button" disabled={busy||!tasks.length||tasks.length>50||!effectiveSentAt} onClick={()=>void submit(true)} className="rounded bg-emerald-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-50">Dar baixa — já entregue</button>}<button type="button" disabled={busy||!tasks.length} onClick={()=>onClear()} className="rounded border px-3 py-2 text-xs">Limpar seleção</button>{completed.length>0&&<button type="button" onClick={download} className="rounded border border-purple-400 bg-white px-3 py-2 text-xs font-bold">Baixar guia da última remessa ({completed.length})</button>}</div>
  {message&&<p role="status" className="text-sm text-emerald-800">{message}</p>}{error&&<p role="alert" className="text-sm text-rose-800">{error}</p>}
 </section>;
}
