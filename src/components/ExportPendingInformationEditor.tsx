import React,{useState} from 'react';
import type {ProcessTask,PendingItem} from '../types';
import {exportPendingEditorSpec} from '../utils/exportPendingFields';
export function ExportPendingInformationEditor({task,pending,onSave}:{task:ProcessTask;pending:PendingItem;onSave:(value:string)=>Promise<boolean>}){
 const spec=exportPendingEditorSpec(pending.id,task);
 const [value,setValue]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 if(!spec)return null;
 const save=async()=>{if(busy||!value.trim())return;setBusy(true);setMessage('');try{if(!await onSave(value))setMessage('Salvamento não confirmado. Confira o processo antes de continuar.');else setMessage('Informação confirmada no processo.');}catch(e){setMessage(e instanceof Error?e.message:'Falha ao salvar.');}finally{setBusy(false);}};
 return <section className="ft-export-pending-editor mt-2 rounded border p-2 text-xs space-y-2" aria-label={'Preencher '+spec.label}>
  <label className="block font-semibold">{spec.label}
   {spec.kind==='boolean'?<select className="mt-1 block w-full rounded border p-2" value={value} disabled={busy} onChange={e=>setValue(e.target.value)}><option value="">Selecione</option><option value="SIM">Sim</option><option value="NÃO">Não</option></select>:<input type={spec.kind==='date'?'date':['datetime-local','forward','approval'].includes(spec.kind)?'datetime-local':'text'} value={value} disabled={busy} maxLength={500} placeholder={spec.kind==='property'?'QD 01 LT 02':undefined} className="mt-1 block w-full rounded border p-2" onChange={e=>setValue(e.target.value)}/>}
  </label>
  {spec.hint&&<p>{spec.hint}</p>}
  <button type="button" disabled={busy||!value.trim()} onClick={()=>void save()} className="rounded bg-emerald-700 px-3 py-2 font-bold text-white disabled:opacity-50">{busy?'Salvando...':'Salvar no processo'}</button>
  {message&&<p role="status">{message}</p>}
 </section>;
}
