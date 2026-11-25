import React,{useState} from 'react';
export function InlinePaymentNumber({value,disabled,onSave,label}:{value:string;disabled:boolean;onSave:(value:string)=>Promise<boolean>;label:string}){
 const [draft,setDraft]=useState(value),[editing,setEditing]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const submit=async()=>{
  const text=draft.trim();
  if(!text||text.length>120||/[\u0000-\u001f\u007f]/.test(text)){setError('Informe um número válido (até 120 caracteres).');return;}
  setBusy(true);setError('');
  try{if(await onSave(text)){setEditing(false);}else setError('Não foi possível salvar. Confira os dados e tente novamente.');}catch{setError('Falha no salvamento.');}finally{setBusy(false);}
 };
 if(!editing)return <button type="button" disabled={disabled} className="underline text-left" aria-label={label} onClick={()=>{setDraft(value);setError('');setEditing(true);}}>{value||'+ Informar número'}</button>;
 return <div className="min-w-[160px] space-y-1">
 <input aria-label={label} className="w-full rounded border border-slate-400 p-1.5 text-xs" value={draft} maxLength={120} disabled={busy||disabled} onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();if(!busy&&!disabled)void submit();}if(e.key==='Escape'&&!busy)setEditing(false);}}/>
 <div className="flex gap-2"><button type="button" className="rounded bg-sky-700 text-white px-2 py-1" disabled={busy||disabled} onClick={()=>void submit()}>{busy?'Salvando…':'Salvar'}</button><button type="button" disabled={busy} onClick={()=>setEditing(false)}>Cancelar</button></div>
 {error&&<p role="alert">{error}</p>}
 </div>;
}
