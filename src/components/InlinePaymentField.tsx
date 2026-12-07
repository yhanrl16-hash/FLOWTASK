import React,{useState} from 'react';
export function InlinePaymentField({value,display,label,kind,disabled,onSave}:{value:string;display?:string;label:string;kind:'date'|'notes';disabled:boolean;onSave:(value:string)=>Promise<boolean>}){
 const [editing,setEditing]=useState(false),[draft,setDraft]=useState(value),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const submit=async()=>{if(busy||disabled)return;setBusy(true);setError('');try{if(await onSave(draft))setEditing(false);else setError('Alteração não confirmada.');}catch{setError('Falha ao salvar.');}finally{setBusy(false);}};
 if(!editing)return <button type="button" disabled={disabled} aria-label={label} title={display||value||undefined} onClick={()=>{setDraft(value);setError('');setEditing(true);}} className="max-w-full text-left whitespace-pre-wrap break-words underline underline-offset-2 disabled:no-underline">{display||value||(kind==='notes'?'+ Adicionar observação':'Informar data')}</button>;
 return <div className="min-w-[132px] space-y-1">
  {kind==='date'?<input type="date" aria-label={label} value={draft} disabled={disabled||busy} onChange={e=>setDraft(e.target.value)} className="w-full rounded border px-1 py-1 text-xs"/>:<textarea aria-label={label} rows={2} maxLength={4000} value={draft} disabled={disabled||busy} onChange={e=>setDraft(e.target.value)} className="w-full min-w-[150px] resize-y rounded border p-1 text-xs"/>}
  <div className="flex flex-wrap gap-2"><button type="button" className="rounded bg-sky-700 px-2 py-1 text-white" disabled={disabled||busy||kind==='date'&&!draft} onClick={()=>void submit()}>{busy?'Salvando…':'Salvar'}</button><button type="button" disabled={busy} onClick={()=>setEditing(false)}>Cancelar</button></div>
  {error&&<p role="alert" className="text-xs">{error}</p>}
 </div>;
}
