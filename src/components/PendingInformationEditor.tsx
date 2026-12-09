import React,{useState} from 'react';
import type {PendingItem,ProcessTask,AdminConferenceData} from '../types';
export type PendingField='commissionSaleNumber'|'clientIncludedInSpc'|'notes';
export function pendingInformationField(pending:PendingItem):PendingField{
 if(['review-pending:doc:doc-3','review-pending:rule:conf-1','review-pending:rule:conf-2'].includes(pending.id))return 'commissionSaleNumber';
 if(pending.id==='review-pending:rule:conf-9')return 'clientIncludedInSpc';
 return 'notes';
}
export function pendingInformationValue(task:ProcessTask,pending:PendingItem):string{
 const field=pendingInformationField(pending);
 const c=task.adminCancellationData?.conferenceData;
 if(field!=='notes')return c?.[field]||'';
 if(pending.id.startsWith('review-pending:')&&c){
  const [,kind,encoded]=pending.id.split(':');
  const id=decodeURIComponent(encoded||'');
  const item=kind==='doc'?c.documents?.find(d=>d.id===id):kind==='rule'?c.rules?.find(r=>r.id===id):kind==='block'?c.clientBlocks?.find(b=>b.code===id):undefined;
  return item?.notes??pending.notes??'';
 }
 return pending.notes||'';
}
/** Update only the actual identified field; never fabricate a financial value or resolve a checklist. */
export function patchPendingConference(c:AdminConferenceData,pending:PendingItem,value:string):AdminConferenceData{
 const field=pendingInformationField(pending);
 if(field==='commissionSaleNumber'){
  if(!value||value.length>120)throw Error('Informe o número da venda constante no extrato.');
  return {...c,commissionSaleNumber:value};
 }
 if(field==='clientIncludedInSpc'){
  if(value!=='sim'&&value!=='nao')throw Error('Selecione Sim ou Não.');
  return {...c,clientIncludedInSpc:value};
 }
 const [,kind,encoded]=pending.id.split(':');
 const id=decodeURIComponent(encoded||'');
 if(kind==='doc'&&c.documents.some(d=>d.id===id))return {...c,documents:c.documents.map(d=>d.id===id?{...d,notes:value}:d)};
 if(kind==='rule'&&c.rules.some(r=>r.id===id))return {...c,rules:c.rules.map(r=>r.id===id?{...r,notes:value}:r)};
 if(kind==='block'&&c.clientBlocks.some(b=>b.code===id))return {...c,clientBlocks:c.clientBlocks.map(b=>b.code===id?{...b,notes:value}:b)};
 return c;
}
export function PendingInformationEditor({task,pending,onSave}:{task:ProcessTask;pending:PendingItem;onSave:(value:string,expected:string)=>Promise<boolean>}){
 const field=pendingInformationField(pending);
 const current=pendingInformationValue(task,pending);
 const [value,setValue]=useState(current),[baseline,setBaseline]=useState(current),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const save=async()=>{
  if(busy)return;
  if(current!==baseline){setMessage('A informação mudou durante a edição. Atualize o campo antes de salvar.');return;}
  setBusy(true);setMessage('');
  try{const ok=await onSave(value.trim(),baseline);if(ok){setBaseline(value.trim());setMessage('Informação registrada no processo. Acompanhe a sincronização; a conclusão depende da conferência exigida.');}else setMessage('Salvamento não confirmado. Confira antes de continuar.');}
  catch(e){setMessage(e instanceof Error?e.message:'Falha ao salvar.');}finally{setBusy(false);}
 };
 return <section className="mt-2 space-y-2 rounded border p-3 text-xs" aria-label="Preencher informação da pendência">
  <label className="block font-semibold">{field==='commissionSaleNumber'?'Número da venda no extrato de comissão':field==='clientIncludedInSpc'?'Cliente incluído no SPC?':'Informação / evidência da pendência'}
   {field==='clientIncludedInSpc'?<select className="mt-1 block w-full rounded border p-2" value={value} disabled={busy} onChange={e=>setValue(e.target.value)}><option value="">Não informado</option><option value="sim">Sim</option><option value="nao">Não</option></select>:field==='commissionSaleNumber'?<input className="mt-1 block w-full rounded border p-2" value={value} maxLength={120} disabled={busy} onChange={e=>setValue(e.target.value)}/>:<textarea className="mt-1 block w-full rounded border p-2" rows={3} maxLength={3000} value={value} disabled={busy} onChange={e=>setValue(e.target.value)}/>}
  </label>
  <div className="flex flex-wrap gap-2"><button type="button" disabled={busy||!value.trim()||value.trim()===current} className="rounded bg-indigo-700 px-3 py-2 font-bold text-white disabled:opacity-50" onClick={()=>void save()}>{busy?'Salvando...':'Salvar informação'}</button><button type="button" disabled={busy} className="rounded border px-3 py-2" onClick={()=>{setValue(current);setBaseline(current);setMessage('');}}>Atualizar campo</button></div>
  <p>{field==='notes'?'Registra a informação na pendência e na observação da revisão correspondente, quando vinculada. Não substitui dados financeiros ou comprovantes.':'Altera o campo original da Revisão, sem criar outro cadastro.'}</p>
  {message&&<p role="status">{message}</p>}
 </section>;
}
