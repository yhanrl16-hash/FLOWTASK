import React,{useState} from 'react';
import type {DistratoScreenData,ProcessTask} from '../types';
import {JudicialRetentionPanel} from './JudicialRetentionPanel';
import {buildJudicialDistratoData,judicialDistratoDraft} from '../utils/judicialRetentionCalculation';

export function JudicialDistratoTab({task,onUpdateDistrato,canEdit}:{task:ProcessTask;onUpdateDistrato:(data:DistratoScreenData)=>boolean|void;canEdit:boolean}){
 const [draft,setDraft]=useState(()=>judicialDistratoDraft(task));
 const [notes,setNotes]=useState(task.distratoData?.distratoNotes||'');
 const [error,setError]=useState('');
 const save=()=>{
  if(!canEdit)return;
  try{
   const data=buildJudicialDistratoData(draft,task.distratoData);
   if(onUpdateDistrato({...data,distratoNotes:notes})===false)throw Error('Não foi possível salvar o distrato.');
   setError('');
  }catch(e){setError(e instanceof Error?e.message:String(e));}
 };
 return <div className="space-y-4">
  <header className="rounded-xl border border-indigo-300 p-4"><h3 className="font-bold">Tela de Distrato — Acordo Jurídico</h3><p className="text-xs">Fonte única do valor pago, retenções, distrato original e aditivo. A aba Acordo Jurídico utiliza os dados salvos aqui, sem repetir o lançamento.</p></header>
  <JudicialRetentionPanel value={draft} onChange={setDraft} canEdit={canEdit}/>
  <label className="block text-xs font-semibold">Observações do distrato<textarea className="block w-full rounded border p-2" rows={3} value={notes} disabled={!canEdit} onChange={e=>setNotes(e.target.value)}/></label>
  {task.agreementData&&<p className="text-xs text-amber-700">Salvar o distrato não modifica o acordo ou as parcelas já registrados. Confira a aba Acordo Jurídico antes de salvar uma nova distribuição.</p>}
  {error&&<p role="alert" className="text-xs font-bold text-red-700">{error}</p>}
  <button type="button" disabled={!canEdit} onClick={save} className="rounded bg-indigo-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">Salvar Distrato</button>
 </div>;
}
