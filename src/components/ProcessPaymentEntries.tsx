import {PaymentAdvancedQueries} from './PaymentAdvancedQueries';
import {BulkStageControls,type BulkStageAdvance} from './BulkStageControls';
import {InlinePaymentNumber} from './InlinePaymentNumber';
import {InlinePaymentField} from './InlinePaymentField';
import {planPaymentDateChange,planPaymentNoteChange} from '../utils/paymentScheduleEditing';
import {processPaymentSources,type PaymentSourceRow} from '../utils/processPaymentSources';
import {planPaymentReferenceSave,planSelectedPaymentReferences,selectablePaymentReferenceSources} from '../utils/paymentReferenceReplication';
import React,{useState} from 'react';
import type {ProcessTask,ProcessPaymentEntry} from '../types';
import {summarizePaymentEntries,validPaymentDay,paymentControlEntries,operationalPaymentStatus,summarizeOperationalPaymentEntries,paymentRowState,paymentSourceRowState,paymentDisplayTotals,manualClearanceAlertDays,manualClearanceAlertText,manualProvisionedStatus} from '../utils/paymentEntries';
import {formatBRL} from '../utils/processCalculations';
import {paymentBudget,paymentBudgetIssue,paymentDeletionIssue,paymentExcessIncrease} from '../utils/paymentBudget';
const money=(c:number)=>formatBRL(c/100);
const day=(d:string)=>d?d.split('-').reverse().join('/'):'Não informada';
const field='w-full rounded border border-slate-400 p-2 text-sm';
export function PaymentEntriesSummary({tasks,onOpen,stages=[],onBulkStageAdvance}:{tasks:ProcessTask[];onOpen?:(task:ProcessTask)=>void;stages?:import('../types').Stage[];onBulkStageAdvance?:BulkStageAdvance}){
 const [selectedIds,setSelectedIds]=useState<string[]>([]);
 const groups=summarizePaymentEntries(paymentControlEntries(tasks.flatMap(task=>(task.paymentEntries||[]).map(entry=>({...entry,task})))));
 const total=groups.reduce((s,g)=>s+g.totalCents,0);
 const operational=paymentDisplayTotals(groups.flatMap(g=>g.entries));
 const visibleIds=[...new Set(groups.flatMap(g=>g.entries.map(e=>e.task.id)))];
 return <section className="ft-payment-glass-panel rounded-xl border p-4 space-y-3">
 <h3 className="font-bold">Resumo dos pagamentos cadastrados por data prevista</h3>
 <p className="text-xs">A conferência manual excepcional do provisionado aplica-se apenas ao distrato unilateral. Confirmação por data não substitui comprovante de quitação. Somente pagamentos com data e número registrados. Não soma previsões calculadas, manutenção ou liquidação legada. Cancelados excluídos.</p>
 <div className="grid sm:grid-cols-4 gap-2 text-sm"><div>Total: <strong>{money(total)}</strong></div><div>Pago (baixas): <strong>{money(operational.paidCents)}</strong></div><div>Dos quais, por data: <strong>{money(operational.confirmedByDateCents)}</strong></div><div>Aguardando: <strong>{money(operational.awaitingCents)}</strong></div></div>
 {onBulkStageAdvance&&<BulkStageControls stages={stages} ids={selectedIds} visibleIds={visibleIds} onSelectAll={checked=>setSelectedIds(checked?visibleIds:[])} onAdvance={onBulkStageAdvance} onSucceeded={ids=>setSelectedIds(old=>old.filter(id=>!ids.includes(id)))}/>}
 {!groups.length&&<p>Nenhum pagamento cadastrado.</p>}
 {groups.map(g=><details key={g.date} className="ft-payment-glass-group rounded border p-2"><summary className="cursor-pointer font-semibold">{day(g.date)} — {g.entries.length} registro(s) — {money(g.totalCents)} (aguardando: {money(summarizeOperationalPaymentEntries(g.entries).awaitingCents)})</summary>
 <div className="overflow-x-auto"><table className="w-full text-xs"><thead><tr>{['Obra','Titular','Quadra','Lote','Parcela','Finalidade','Processo de pagamento','Valor','Situação','Data efetiva'].map(h=><th key={h} className="text-left p-2">{h}</th>)}</tr></thead><tbody>{g.entries.map(e=><tr key={e.task.id+':'+e.id} data-payment-row-state={paymentRowState(e)} className="border-t"><td className="p-2">{onBulkStageAdvance&&<input type="checkbox" className="mr-2" aria-label={'Selecionar '+e.task.processNumber} checked={selectedIds.includes(e.task.id)} onChange={()=>setSelectedIds(old=>old.includes(e.task.id)?old.filter(id=>id!==e.task.id):[...old,e.task.id])}/>} {e.task.enterprise}</td><td>{onOpen?<button type="button" className="underline" onClick={()=>onOpen(e.task)}>{e.task.clientName||'Não informado'}</button>:e.task.clientName}</td><td>{e.task.quadra}</td><td>{e.task.lote}</td><td>{e.parcel}</td><td>{e.purpose}{e.notes&&<p className="whitespace-pre-wrap break-words">Observações: {e.notes}</p>}</td><td>{e.processNumber}</td><td>{money(e.amountCents)}</td><td><span data-provisioned-status={manualProvisionedStatus(e)?.tone}>{operationalPaymentStatus(e)}</span></td><td>{day(e.paidDate)}</td></tr>)}</tbody></table></div></details>)}
 </section>
}
type PaymentCommentOption={id:string;label:string;text:string};
/** Consulta somente textos existentes no próprio processo, sem gerar ou alterar comentários. */
export function paymentCommentOptions(task:ProcessTask):PaymentCommentOption[]{
 const options:PaymentCommentOption[]=[];
 const seen=new Set<string>();
 const deleted=new Set(task.deletedCommentIds||[]);
 const add=(id:string,label:string,text:string|undefined)=>{
  if(!text?.trim()||seen.has(text.trim()))return;
  seen.add(text.trim());options.push({id,label,text});
 };
 const comments=[...(task.comments||[])].filter(c=>!deleted.has(c.id)).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
 for(const comment of comments){
  const generated=comment.content.match(/^\[COMENTÁRIO GERADO — ([^\]\r\n]+)\]\r?\n/);
  const content=generated?comment.content.slice(generated[0].length):comment.content;
  const name=generated?.[1]||'Comentário registrado';
  add('history:'+comment.id,name+' · '+(comment.authorName||'Autor não informado')+' · '+day(comment.createdAt.slice(0,10)),content);
 }
 add('legacy:payment','Comentário de pagamento / tesouraria (salvo)',task.generatedPaymentComment);
 for(const [model,text] of Object.entries(task.generatedFinancialComments||{}))add('financial:'+model,model+' (salvo)',text);
 return options;
}

function PaymentCommentSelector({task}:{task:ProcessTask}){
 const [selectedId,setSelectedId]=useState('');
 const [notice,setNotice]=useState('');
 const options=paymentCommentOptions(task);
 const selected=options.find(item=>item.id===selectedId);
 const copy=async()=>{
  if(!selected)return;
  try{await navigator.clipboard.writeText(selected.text);setNotice('Comentário copiado.');}
  catch{setNotice('Não foi possível copiar automaticamente. Selecione o texto e use Ctrl+C.');}
 };
 return <section aria-label="Comentários do processo para pagamento" className="rounded-lg border border-slate-400/50 p-2 space-y-2">
  <div className="flex flex-wrap items-center gap-2">
   <label htmlFor={'payment-comment-'+task.id} className="text-xs font-semibold">Comentário</label>
   <select id={'payment-comment-'+task.id} className="min-w-0 flex-1 rounded border border-slate-400 p-1.5 text-xs" value={selected?.id||''}
    disabled={!options.length} onChange={event=>{setSelectedId(event.target.value);setNotice('');}}>
    <option value="">{options.length?'Selecionar comentário do processo':'Nenhum comentário registrado'}</option>
    {options.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}
   </select>
   <button type="button" disabled={!selected} onClick={()=>void copy()} className="rounded border border-slate-400 px-2 py-1.5 text-xs font-semibold disabled:opacity-40">Copiar comentário</button>
  </div>
  {selected&&<textarea aria-label="Texto do comentário selecionado" readOnly value={selected.text} rows={5}
    className="block w-full resize-y select-text rounded border border-slate-400 bg-white p-2 text-xs leading-relaxed text-slate-900"
    style={{userSelect:'text',WebkitUserSelect:'text'}}/>}
  {notice&&<p role="status" className="text-xs">{notice}</p>}
 </section>;
}
export function ProcessPaymentEntries({task,actor,onSave}:{task:ProcessTask;actor:string;onSave?:(entries:ProcessPaymentEntry[])=>Promise<boolean>}){
 const records=task.paymentEntries||[];
 const sources=processPaymentSources(task);
 const budget=paymentBudget(sources,records);
 const checkedSave=async(entries:ProcessPaymentEntry[])=>{const issue=paymentDeletionIssue(records,entries)||paymentBudgetIssue(sources,records,entries);if(issue){setError(issue);return false;}const excess=paymentExcessIncrease(sources,records,entries);if(excess.increased){
  const details=excess.sourceExcesses.map(s=>'Parcela '+s.parcel+': excedente de '+money(s.excessCents)).join('\n');
  if(!window.confirm('O lançamento aumenta o excedente financeiro. Excedente total após salvar: '+money(excess.totalExcessCents)+(details?'\n'+details:'')+'\nO valor original do processo não será alterado. Deseja confirmar?')){setNotice('Lançamento não confirmado.');return false;}
 }return onSave?onSave(entries):false;};
 const agreement=task.agreementData;
 const [sourceId,setSourceId]=useState('');
 const [cascadeDates,setCascadeDates]=useState(true);
 const [bulk,setBulk]=useState<{number:string;selected:string[];baseline:string}|null>(null);
 const eligible=selectablePaymentReferenceSources(records,sources);
 const openBulk=()=>{setError('');setNotice('');setBulk({number:'',selected:eligible.filter(x=>!x.current.trim()).map(x=>x.row.id),baseline:JSON.stringify([records,sources])});};
 const allocated=(id:string,except='')=>records.filter(r=>r.id!==except&&r.sourceId===id&&r.status!=='cancelado').reduce((s,r)=>s+r.amountCents,0);
 const [draft,setDraft]=useState<ProcessPaymentEntry|null>(null),[amount,setAmount]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[baseline,setBaseline]=useState('');
 const start=(r?:ProcessPaymentEntry,source?:PaymentSourceRow)=>{setSourceId(source?.id||r?.sourceId||'');setDraft(r?{...r}:{id:crypto.randomUUID(),parcel:source?.parcel||'',purpose:source?.purpose||'IPTU',amountCents:source?Math.max(0,source.amountCents-allocated(source.id)):0,plannedDate:source?.dueDate||'',processNumber:source?.processNumber||'',status:'programado',paidDate:'',proof:'',updatedAt:'',updatedBy:''});setAmount(r?(r.amountCents/100).toFixed(2):source?(Math.max(0,source.amountCents-allocated(source.id))/100).toFixed(2):'');setBaseline(JSON.stringify(records));setError('');setNotice('');};
 const saveInlineNumber=async(source:PaymentSourceRow|undefined,number:string,existing?:ProcessPaymentEntry)=>{
  if(!onSave||busy||draft||bulk)return false;
  const current=existing?records.find(r=>r.id===existing.id):undefined;
  if(existing&&(!current||current.sourceId!==existing.sourceId||(source&&current.sourceId!==source.id)||current.status==='cancelado'||current.processNumber!==existing.processNumber))return false;
  if(!existing&&(!source||allocated(source.id)!==0||source.amountCents<=0))return false;
  if(!current&&!source)return false;
  const entry:ProcessPaymentEntry=current
   ?{...current,processNumber:number,updatedAt:new Date().toISOString(),updatedBy:actor}
   :{id:crypto.randomUUID(),sourceId:source!.id,parcel:source!.parcel,purpose:source!.purpose,amountCents:source!.amountCents,plannedDate:source!.dueDate,processNumber:number,status:'programado',paidDate:'',proof:'',updatedAt:new Date().toISOString(),updatedBy:actor};
  const plan=planPaymentReferenceSave(records,sources,entry,true,()=>crypto.randomUUID());
  if(plan.error){setError(plan.error);return false;}
  setBusy(true);setError('');setNotice('');
  try{const ok=await checkedSave(plan.entries);if(ok)setNotice(plan.replicated?'Número replicado em '+plan.replicated+' parcela(s) adicional(is).':'Número do processo salvo somente nesta parcela.');return ok;}catch{setError('Falha ao salvar.');return false;}finally{setBusy(false);}
 };
 const saveInlineField=async(r:ProcessPaymentEntry,value:string,kind:'date'|'notes')=>{
  if(!onSave||busy||draft||bulk)return false;
  const current=records.find(row=>row.id===r.id);
  if(!current||JSON.stringify(current)!==JSON.stringify(r))return false;
  const at=new Date().toISOString();
  const plan=kind==='date'?planPaymentDateChange(records,sources,r.id,value,cascadeDates,actor,at):planPaymentNoteChange(records,r.id,value,actor,at);
  if(plan.error){setError(plan.error);return false;}
  if(!plan.changed)return true;
  setBusy(true);setError('');setNotice('');
  try{const ok=await checkedSave(plan.entries);if(ok)setNotice(kind==='date'?'Data atualizada em '+plan.changed+' pagamento(s).':'Observação salva.');else setError(old=>old||'Salvamento não confirmado.');return ok;}catch{setError('Falha ao salvar.');return false;}finally{setBusy(false);}
 };
 const save=async()=>{
 if(!draft||!onSave||busy)return;
 if(baseline!==JSON.stringify(records)){setError('Registros alterados em outra sessão. Reabra a edição.');return;}
 const raw=amount.trim().replace(',','.');
 const entry={...draft,sourceId:sourceId||undefined,amountCents:/^\d+(?:\.\d{1,2})?$/.test(raw)?Math.round(Number(raw)*100):NaN,paidDate:draft.status==='pago'?draft.paidDate:'',proof:draft.status==='pago'?draft.proof.trim():'',updatedBy:actor,updatedAt:new Date().toISOString()};
 const source=sources.find(s=>s.id===sourceId);
 if(sourceId&&!source){setError('A parcela de origem não está mais disponível. Confira o vínculo.');return;}
 const plan=planPaymentReferenceSave(records,sources,entry,Boolean(sourceId),()=>crypto.randomUUID());if(plan.error){setError(plan.error);return;}
 const previous=records.find(r=>r.id===entry.id);
 const dateChanged=entry.status==='programado'&&Boolean(entry.plannedDate)&&(previous?previous.plannedDate!==entry.plannedDate:source?.dueDate!==entry.plannedDate);
 const datePlan=dateChanged?planPaymentDateChange(plan.entries,sources,entry.id,entry.plannedDate,cascadeDates,actor,entry.updatedAt):null;
 if(datePlan?.error){setError(datePlan.error);return;}
 setBusy(true);setError('');
 try{if(await checkedSave(datePlan?.entries||plan.entries)){setDraft(null);setNotice(plan.replicated?'Registro salvo e número replicado em '+plan.replicated+' parcela(s) adicional(is).':'Registro salvo.');}else setError(old=>old||'Salvamento não confirmado.');}catch{setError('Falha ao salvar.');}finally{setBusy(false);}
 };
 const applyBulk=async()=>{
  if(!bulk||!onSave||busy||draft)return;
  if(bulk.baseline!==JSON.stringify([records,sources])){setError('Os pagamentos mudaram. Feche e reabra a replicação.');return;}
  const plan=planSelectedPaymentReferences(records,sources,bulk.selected,bulk.number,actor,new Date().toISOString(),()=>crypto.randomUUID());
  if(plan.error){setError(plan.error);return;}
  if(!plan.replicated){setBulk(null);setNotice('Os números selecionados já estão atualizados.');return;}
  setBusy(true);setError('');setNotice('');
  try{if(await checkedSave(plan.entries)){setBulk(null);setNotice('Número replicado em '+plan.replicated+' parcela(s).');}else setError('Salvamento não confirmado.');}catch{setError('Falha ao salvar.');}finally{setBusy(false);}
 };
 const remove=async(r:ProcessPaymentEntry)=>{
  if(!onSave||busy||draft||bulk||r.status==='pago')return;
  if(!window.confirm('Excluir o registro da parcela '+r.parcel+' — '+r.purpose+' ('+money(r.amountCents)+')? O lançamento de origem será preservado. A exclusão ficará registrada na auditoria.'))return;
  setBusy(true);setError('');setNotice('');
  try{if(await checkedSave(records.filter(e=>e.id!==r.id)))setNotice('Registro excluído. Saldo recalculado.');else setError(old=>old||'Exclusão não confirmada. Confira a conexão e os dados do processo.');}catch(e){setError(e instanceof Error?e.message:'Falha ao excluir.');}finally{setBusy(false);}
 };
 const groups=summarizePaymentEntries(records);
 const total=groups.reduce((sum,g)=>sum+g.totalCents,0);
 const operational=paymentDisplayTotals(records,undefined,task.category);
 const sourceIds=new Set(sources.map(s=>s.id));
 const standalone=records.filter(r=>!r.sourceId||!sourceIds.has(r.sourceId));
 const statusLabel=(r:ProcessPaymentEntry)=>operationalPaymentStatus(r,undefined,task.category);
 const clearanceAlerts=records.flatMap(r=>{const days=manualClearanceAlertDays(r,undefined,task.category);return days===undefined?[]:[{r,days}];});
 const recordStatus=(r:ProcessPaymentEntry)=><><span data-provisioned-status={manualProvisionedStatus(r,undefined,task.category)?.tone}>{statusLabel(r)}</span>{r.status==='pago'&&<span className="text-xs"> · Em {day(r.paidDate)}</span>}</>;
 const recordNumber=(r:ProcessPaymentEntry,s?:PaymentSourceRow)=><>
  {r.status!=='cancelado'&&onSave?<InlinePaymentNumber key={r.id} value={r.processNumber} disabled={busy||!!draft||!!bulk} label={'Editar número do processo — parcela '+(s?.parcel||r.parcel)+' — '+r.purpose} onSave={n=>saveInlineNumber(s,n,r)}/>:<span>{r.processNumber||'Não informado'}</span>}
 </>;
 const recordDate=(r:ProcessPaymentEntry,s?:PaymentSourceRow)=><>
  {onSave&&r.status==='programado'?<InlinePaymentField key={r.id+':date'} kind="date" label={'Editar data de pagamento — parcela '+r.parcel} value={r.plannedDate} display={day(r.plannedDate)} disabled={busy||!!draft||!!bulk} onSave={v=>saveInlineField(r,v,'date')}/>:<span>{day(r.plannedDate)}</span>}
  {r.plannedDateManual&&<span className="text-xs text-amber-300"> · Data manual</span>}
  {s&&r.plannedDate!==s.dueDate&&<span className="text-xs"> · Vencimento original: {day(s.dueDate)}</span>}
 </>;
 const recordNotes=(r:ProcessPaymentEntry)=>onSave&&r.status!=='cancelado'?<InlinePaymentField key={r.id+':notes'} kind="notes" label={'Observações do pagamento — parcela '+r.parcel} value={r.notes||''} disabled={busy||!!draft||!!bulk} onSave={v=>saveInlineField(r,v,'notes')}/>:<span className="whitespace-nowrap">{(r.notes||'—').replace(/\s+/g,' ')}</span>;
 const editStatus=(r:ProcessPaymentEntry)=><span className="inline-flex flex-nowrap items-center justify-center gap-2 whitespace-nowrap"><span>{recordStatus(r)}</span>{onSave&&<button type="button" className="text-xs underline" disabled={busy||!!draft||!!bulk} onClick={()=>start(r)}>Editar registro</button>}{onSave&&r.status!=='pago'&&<button type="button" className="text-xs text-rose-400 underline" disabled={busy||!!draft||!!bulk} onClick={()=>void remove(r)}>Excluir parcela</button>}</span>;
 const partialLink=(s:PaymentSourceRow)=>onSave&&allocated(s.id)<s.amountCents?<button type="button" className="ml-2 inline-block text-xs underline" disabled={busy||!!draft||!!bulk} onClick={()=>start(undefined,s)}>Vincular parcial</button>:null;
 const sourceNumber=(s:PaymentSourceRow)=>(onSave?<InlinePaymentNumber key={s.id} value={s.processNumber} disabled={busy||!!draft||!!bulk} label={'Informar número do processo — parcela '+s.parcel} onSave={n=>saveInlineNumber(s,n)}/>:<span>{s.processNumber||'Não informado'}</span>);
 const advancedEditor=draft&&onSave?<tr className="border-t" data-payment-editor="true"><td colSpan={8}><div className="grid sm:grid-cols-2 gap-2 border rounded p-3">
 {([['Parcela','parcel'],['Finalidade','purpose'],['Número do processo de pagamento','processNumber'],['Data prevista','plannedDate']] as const).map(([label,key])=><label key={key}>{label}<input className={field} type={key==='plannedDate'?'date':'text'} value={draft[key]} readOnly={!!sourceId&&key==='parcel'} list={key==='purpose'?'payment-purpose-options':undefined} onChange={e=>setDraft({...draft,[key]:e.target.value})}/></label>)}
 <datalist id="payment-purpose-options">{['Provisionado','Aditivo','Indenização','Honorários','IPTU','Custas','Restituição do requerente'].map(p=><option key={p} value={p}/>)}</datalist>
 <label>Valor (R$)<input className={field} inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)}/></label>
 <label>Situação<select className={field} value={draft.status} onChange={e=>setDraft({...draft,status:e.target.value as ProcessPaymentEntry['status']})}>{['programado','pago','cancelado'].map(s=><option key={s}>{s}</option>)}</select></label>
 {draft.status==='pago'&&<><label>Data efetiva<input className={field} type="date" value={draft.paidDate} onChange={e=>setDraft({...draft,paidDate:e.target.value})}/></label><label>Referência do comprovante<input className={field} value={draft.proof} onChange={e=>setDraft({...draft,proof:e.target.value})}/></label></>}
 <label className="sm:col-span-2">Observações do pagamento<textarea className={field} rows={3} maxLength={4000} value={draft.notes||''} onChange={e=>setDraft({...draft,notes:e.target.value})}/></label>
 <button type="button" disabled={busy} className="rounded bg-sky-700 text-white p-2" onClick={()=>void save()}>{busy?'Salvando…':'Salvar pagamento'}</button><button type="button" disabled={busy} onClick={()=>{setDraft(null);setError('')}}>Cancelar edição</button></div></td></tr>:null;
 return <section className="ft-payment-glass-panel rounded-xl border p-4 space-y-3">
 <div className="flex flex-wrap items-center justify-between gap-2">
  <h3 className="font-bold">Controle de pagamentos</h3>
  {onSave&&<div className="flex flex-wrap gap-2"><button type="button" disabled={busy||!!draft||!!bulk||!eligible.length} className="rounded border border-sky-400 px-3 py-2 font-semibold" onClick={openBulk}>Replicar número</button><button type="button" disabled={busy||!!draft||!!bulk} className="rounded bg-sky-700 text-white px-3 py-2 font-bold" onClick={()=>start()}>+ Adicionar pagamento</button></div>}
 </div>
 {clearanceAlerts.map(({r,days})=><section key={r.id} role="status" className="rounded border border-amber-400 bg-amber-950/70 p-3 text-xs space-y-1"><strong>Conferir baixa ou prorrogar despesa — parcela {r.parcel} · {r.purpose} · {money(r.amountCents)}</strong><p>Data prevista: {day(r.plannedDate)}. {manualClearanceAlertText(days)}</p>{onSave&&<button type="button" disabled={busy||!!draft||!!bulk} onClick={()=>start(r)} className="rounded border border-amber-400 px-2 py-1 font-bold">Editar data / registrar baixa</button>}</section>)}
 <PaymentCommentSelector key={task.id} task={task}/>
 <PaymentAdvancedQueries references={records.filter(r=>r.status!=='cancelado').map(r=>r.processNumber)}/>
 {bulk&&onSave&&<section aria-label="Replicação de número de pagamento" className="rounded-xl border p-3 space-y-2">
  <h4 className="font-bold">Replicar número nas parcelas selecionadas</h4><p className="text-xs">As parcelas com número existente só serão alteradas se você as selecionar explicitamente. Pagamentos parciais, cancelados e pagos ficam fora da seleção.</p>
  <label className="block text-xs font-semibold">Número do processo de pagamento<input className={field} value={bulk.number} maxLength={120} disabled={busy} onChange={e=>setBulk({...bulk,number:e.target.value})}/></label>
  <div className="flex gap-3 text-xs"><button type="button" disabled={busy} className="underline" onClick={()=>setBulk({...bulk,selected:eligible.map(x=>x.row.id)})}>Selecionar todas as disponíveis</button><button type="button" disabled={busy} className="underline" onClick={()=>setBulk({...bulk,selected:[]})}>Limpar seleção</button></div>
  <div className="grid gap-1 sm:grid-cols-2">{eligible.map(({row,current})=><label key={row.id} className="flex items-start gap-2 rounded border p-2 text-xs"><input type="checkbox" disabled={busy} checked={bulk.selected.includes(row.id)} onChange={e=>setBulk({...bulk,selected:e.target.checked?[...bulk.selected,row.id]:bulk.selected.filter(id=>id!==row.id)})}/><span>{row.parcel} · {row.purpose} · {day(row.dueDate)}<br/>Atual: {current||'Sem número'}</span></label>)}</div>
  <div className="flex flex-wrap gap-2"><button type="button" disabled={busy||!bulk.selected.length||!bulk.number.trim()} className="rounded bg-sky-700 text-white px-3 py-2 font-semibold" onClick={()=>void applyBulk()}>Aplicar em {bulk.selected.length} parcela(s)</button><button type="button" disabled={busy} onClick={()=>setBulk(null)}>Cancelar replicação</button></div>
 </section>}
 {onSave&&<label className="flex items-center gap-2 text-xs font-semibold"><input type="checkbox" checked={cascadeDates} onChange={e=>setCascadeDates(e.target.checked)} disabled={busy||!!draft||!!bulk}/> Recalcular datas das parcelas subsequentes mensalmente (desmarque para edição individual)</label>}
 {agreement&&<details className="text-xs"><summary className="cursor-pointer">Composição do acordo</summary><div className="flex flex-wrap gap-4 py-2">{[['Líquido do requerente',agreement.netAmountToReceive],['Aditivo financeiro',agreement.financialAddendumAmount],['Indenização',agreement.compensationAmount]].map(([label,value])=><div key={String(label)}>{label}: <strong>{typeof value==='number'?formatBRL(value):'Não informado'}</strong></div>)}<p className="w-full">Aditivo e indenização compõem o acordo; não são somados novamente ao cronograma.</p></div></details>}
 {!sources.length&&!records.length&&<p className="text-xs">Nenhuma parcela recuperada ou pagamento cadastrado neste painel.</p>}
 {!!(sources.length||records.length||draft)&&<div className="overflow-x-auto"><table className="ft-payment-centered-table w-full text-xs">
 <thead><tr>{['Parcela','Finalidade','Data de pagamento','Valor','Saldo a vincular','Processo de pagamento','Situação','Observações'].map(h=><th key={h} scope="col" className="text-center p-2">{h}</th>)}</tr></thead>
 <tbody>{sources.map(s=>{
  const linked=records.filter(r=>r.sourceId===s.id);
  const active=linked.filter(r=>r.status!=='cancelado');
  const single=linked.length===1&&active.length===1?active[0]:undefined;
  const balance=s.amountCents-allocated(s.id);
  return <React.Fragment key={s.id}>
   <tr data-payment-row-state={paymentSourceRowState(linked,balance,undefined,task.category)} className="border-t align-middle">
    <td className="p-2">{s.parcel}</td><td className="p-2">{s.purpose}{single&&single.purpose!==s.purpose&&<span> · {single.purpose}</span>}</td>
    <td className="p-2">{single?recordDate(single,s):day(s.dueDate)}</td>
    <td className="p-2 font-semibold whitespace-nowrap">{money(s.amountCents)}{single&&single.amountCents!==s.amountCents&&<span className="font-normal"> · Vinculado: {money(single.amountCents)}</span>}</td>
    <td className="p-2 whitespace-nowrap">{balance<0?<span className="text-amber-400 font-semibold">Excedente: {money(-balance)}</span>:money(balance)}{partialLink(s)}</td>
    <td className="p-2 min-w-[150px]">{single?recordNumber(single,s):active.length===0?sourceNumber(s):<span>{active.length} vínculo(s) abaixo</span>}</td>
    <td className="p-2">{single?editStatus(single):active.length===0?'Não vinculado':'Ver vínculos'}</td>
    <td className="p-2 min-w-[160px]">{single?recordNotes(single):active.length===0?'Informe o número para editar':'Ver vínculos'}</td>
   </tr>
   {!single&&linked.map(r=><tr key={r.id} data-payment-row-state={paymentRowState(r,undefined,task.category)} className="border-t border-dashed align-middle">
    <td className="p-2 pl-5">↳ Vínculo</td><td className="p-2">{r.purpose===s.purpose?'—':r.purpose}</td>
    <td className="p-2">{recordDate(r,s)}</td><td className="p-2 whitespace-nowrap">{money(r.amountCents)}</td><td className="p-2">—</td>
    <td className="p-2">{recordNumber(r,s)}</td><td className="p-2">{editStatus(r)}</td><td className="p-2 min-w-[160px]">{recordNotes(r)}</td>
   </tr>)}
  </React.Fragment>;
 })}
 {standalone.map(r=><tr key={r.id} data-payment-row-state={paymentRowState(r,undefined,task.category)} className="border-t align-middle">
  <td className="p-2">{r.parcel}</td><td className="p-2">{r.purpose}{r.sourceId&&<span className="text-amber-400"> · Origem não localizada</span>}</td>
  <td className="p-2">{recordDate(r)}</td><td className="p-2 whitespace-nowrap font-semibold">{money(r.amountCents)}</td><td className="p-2">—</td>
  <td className="p-2">{recordNumber(r)}</td><td className="p-2">{editStatus(r)}</td><td className="p-2 min-w-[160px]">{recordNotes(r)}</td>
 </tr>)}
 {advancedEditor}</tbody></table></div>}
 <section aria-label="Resumo financeiro dos pagamentos" className="rounded-lg border border-slate-500/60 p-2 space-y-2">
  <h4 className="text-xs font-bold">Resumo financeiro</h4>
  <div className="overflow-x-auto"><div className="flex w-max min-w-full flex-nowrap items-center divide-x divide-slate-500/40 text-center text-xs" data-payment-summary="true">
   {[
    ['Valor original',budget.limitCents],['Total cadastrado',total],['Pago (baixas)',operational.paidCents],['Dos quais, por data',operational.confirmedByDateCents],['Aguardando',operational.awaitingCents],['Saldo disponível para vincular',budget.remainingCents],['Excedente',budget.excessCents]
   ].map(([label,value])=><div key={label} className="flex-1 whitespace-nowrap px-3 py-1"><span>{label}</span> <strong className={label==='Excedente'&&budget.excessCents?'text-rose-400':''}>{money(Number(value))}</strong></div>)}
  </div></div>
  {budget.excessCents>0&&<p role="alert" className="text-rose-400 text-xs font-semibold">A soma dos pagamentos excede o valor original do processo. O excedente é permitido mediante confirmação e não modifica o valor original.</p>}
  <p className="text-xs">Pago (baixas) inclui quitações registradas e confirmações automáticas por data, sem dupla contagem. {task.category==='Distrato Unilateral'?'Neste distrato unilateral, valores provisionados exigem confirmação manual com data efetiva e comprovante. As demais finalidades seguem a confirmação automática por data.':'Nesta modalidade, inclusive valores provisionados seguem a confirmação automática por data quando os dados obrigatórios estiverem registrados.'} A confirmação por data é operacional e não substitui comprovante de quitação. Totais dos registros cadastrados não cancelados. As parcelas de origem, manutenção e liquidação legada não são somadas novamente.</p>
 </section>

 {onSave&&!!sources.length&&<p className="text-xs">Ao informar um número em uma parcela integral ainda sem referência, ele preenche as demais parcelas livres. Editar uma referência já cadastrada altera somente aquela parcela. Para aplicar um número a parcelas já vinculadas, use Replicar número e selecione os destinos. As datas programadas e observações são editáveis nas próprias células após vincular a parcela. A cascata preserva datas manuais, valores, pagamentos quitados e o vencimento contratual. Use Vincular parcial na coluna de saldo.</p>}
 {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
 </section>;
}
