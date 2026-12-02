import React,{useState} from 'react';
import type {Stage} from '../types';
export type BulkStageAdvance=(ids:string[],stageId:string,reason:string)=>Promise<{id:string;number:string;ok:boolean;message:string}[]>;
export function BulkStageControls({stages,ids,visibleIds,onSelectAll,onAdvance,onSucceeded}:{stages:Stage[];ids:string[];visibleIds:string[];onSelectAll:(checked:boolean)=>void;onAdvance:BulkStageAdvance;onSucceeded:(ids:string[])=>void}){
 const [stageId,setStageId]=useState(''),[reason,setReason]=useState(''),[busy,setBusy]=useState(false),[result,setResult]=useState('');
 const selected=[...new Set(ids.filter(id=>visibleIds.includes(id)))];
 const submit=async()=>{
  if(busy||!selected.length||!stageId||!reason.trim())return;
  if(!window.confirm('Alterar a etapa de '+selected.length+' processo(s) para '+stages.find(s=>s.id===stageId)?.name+'?'))return;
  setBusy(true);setResult('');
  try{const rows=await onAdvance(selected,stageId,reason.trim());const ok=rows.filter(r=>r.ok);const failed=rows.filter(r=>!r.ok);onSucceeded(ok.map(r=>r.id));setResult(ok.filter(x=>x.message!=='Já estava nesta etapa').length+' processo(s) alterado(s). '+ok.filter(x=>x.message==='Já estava nesta etapa').length+' já na etapa. '+failed.length+' falha(s). '+failed.map(r=>r.number+': '+r.message).join(' | '));}
  catch(error){setResult(error instanceof Error?error.message:String(error));}finally{setBusy(false);}
 };
 return <section aria-label="Avançar etapas em lote" className="rounded-xl border border-blue-200 bg-white p-3 space-y-2">
  <h3 className="text-sm font-bold">Avançar etapas em lote</h3>
  <label className="flex gap-2 text-xs"><input type="checkbox" checked={!!visibleIds.length&&selected.length===visibleIds.length} disabled={busy||!visibleIds.length} onChange={e=>onSelectAll(e.target.checked)}/>Selecionar todos os processos visíveis ({selected.length}/{visibleIds.length})</label>
  <div className="flex flex-wrap items-end gap-2"><label className="flex-1 text-xs">Etapa de destino<select className="block w-full rounded border p-2" disabled={busy} value={stageId} onChange={e=>setStageId(e.target.value)}><option value="">Selecione</option>{[...stages].sort((a,b)=>a.order-b.order).map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label><label className="flex-1 text-xs">Motivo obrigatório<input className="block w-full rounded border p-2" disabled={busy} maxLength={500} value={reason} onChange={e=>setReason(e.target.value)}/></label><button type="button" disabled={busy||!selected.length||!stageId||!reason.trim()} onClick={()=>void submit()} className="rounded bg-indigo-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Avançar selecionados</button></div>
  {result&&<p role="status" className="text-xs whitespace-pre-wrap">{result}</p>}
 </section>;
}
