import {ImportedCommentAmounts} from './ImportedCommentAmounts';
import {TemporaryCommentShelf,useTemporaryCommentShelf} from './TemporaryCommentShelf';
import React,{useState} from 'react';
import type {ProcessTask} from '../types';
import {useSessionDraftState} from '../hooks/useSessionDraftState';
import {configuredGeneratorTemplate,loadAdvancedSettings} from '../services/advancedSettings';
import {generatorModelDefault} from '../utils/generatorCommentCatalog';
import {buildCompactStructuredComment,structuredCommentGroups,structuredCommentTemplate,structuredCommentFieldLabel,structuredProcessCommentValues,structuredAccountingHistories} from '../utils/structuredFinancialComments';
import {parseBRL} from '../utils/commentInstallments';
import type {StructuredInstallment} from '../utils/structuredFinancialComments';

type Props={
 model:string;
 modelLabel:string;
 userId:string;
 task?:ProcessTask;
 onSaveAllGeneratedComments?:(taskId:string,entries:ReadonlyArray<{model:string;content:string}>)=>boolean;
};
const panel='min-w-0 space-y-2 rounded-lg border border-slate-300 bg-white p-2.5';
const inputClass='mt-0.5 block min-h-8 w-full min-w-0 rounded-md border border-slate-400 bg-white px-2 py-1 text-xs text-slate-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500';
const action='rounded-md border border-slate-400 px-2 py-1.5 text-xs font-semibold disabled:opacity-40';
const money=(n:number)=>n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});

export function StructuredFinancialCommentGenerator({model,modelLabel,userId,task,onSaveAllGeneratedComments}:Props){
 const scope='comment-generator:structured:'+(task?.id||'sem-processo')+':'+model;
 const temporary=useTemporaryCommentShelf(userId,scope);
 const [edits,setEdits]=useSessionDraftState<Record<string,string>>(userId,scope,'fields',{});
 const [installments,setInstallments]=useSessionDraftState<StructuredInstallment[]>(userId,scope,'installments',[]);
 const [manualRows,setManualRows]=useSessionDraftState(userId,scope,'manual-installments',false);
 const [feedback,setFeedback]=useState('');
 const [error,setError]=useState('');
 const [settings]=useState(loadAdvancedSettings);
 const configured=configuredGeneratorTemplate(model,generatorModelDefault(model),settings);
 const template=structuredCommentTemplate(model,configured);
 const groups=structuredCommentGroups(template);
 const allKeys=groups.flatMap(group=>group.keys);
 const automatic:ReturnType<typeof structuredProcessCommentValues>=task?structuredProcessCommentValues(task,model):{fields:{}};
 const processValues=automatic.fields;
 const admLocked=automatic.admZeroRefund===true;
 const admFields=['VALOR TOTAL','VALOR POR EXTENSO','QUANTIDADE','QUANTIDADE POR EXTENSO','DESCRIÇÃO DAS PARCELAS','PARCELAS DESTINADAS AO IPTU/TAXAS','PARCELAS DESTINADAS AO TITULAR'];
 const effectiveEdits=admLocked?Object.fromEntries(Object.entries(edits).filter(([key])=>!admFields.includes(key))):edits;
 const usesInstallments=allKeys.includes('DESCRIÇÃO DAS PARCELAS');
 const rows=usesInstallments?(admLocked?automatic.installments||[]:manualRows||installments.length?installments:automatic.installments||[]).map((row,index)=>({...row,number:row.number??index+1})):[];
 const effectiveAutomatic=!admLocked&&manualRows&&!rows.length?{...processValues,'QUANTIDADE':'','QUANTIDADE POR EXTENSO':'','DESCRIÇÃO DAS PARCELAS':''}:processValues;
 const preview=buildCompactStructuredComment({template,automatic:effectiveAutomatic,edits:effectiveEdits,installments:rows});
 const histories=structuredAccountingHistories(model,preview.fields);
 const allReady=histories.every(h=>h.ready);
 const complete=Boolean((!admLocked||rows.length>0)&&preview.text.trim()&&preview.missing.length===0&&preview.issues.length===0);
 const clearFeedback=()=>{setFeedback('');setError('');};
 const change=(key:string,value:string)=>{setEdits(old=>({...old,[key]:value}));clearFeedback();};
 const updateRows=(next:StructuredInstallment[])=>{setManualRows(true);setInstallments(next);clearFeedback();};
 const addInstallment=()=>{
  const number=Math.max(0,...rows.map((row,index)=>row.number??index+1))+1;
  updateRows([...rows,{id:crypto.randomUUID(),number,dueDate:'',amount:''}]);
 };
 const changeInstallment=(id:string,field:'amount'|'dueDate',value:string)=>updateRows(rows.map(row=>row.id===id?{...row,[field]:value}:row));
 const removeInstallment=(id:string)=>{
  // Preserve actual source numbers; do not silently relabel IPTU as custas.
  setEdits(old=>{const next={...old};delete next['QUANTIDADE'];delete next['QUANTIDADE POR EXTENSO'];delete next['DESCRIÇÃO DAS PARCELAS'];return next;});
  updateRows(rows.filter(row=>row.id!==id));
 };
 const restore=()=>{
  setEdits({});setInstallments([]);setManualRows(false);setFeedback(task?'Dados do processo restaurados.':'Campos limpos.');setError('');
 };
 const copy=async()=>{
  if(!complete)return;
  try{await navigator.clipboard.writeText(preview.text);setFeedback('Comentário copiado.');setError('');}
  catch{setError('Não foi possível copiar automaticamente. Selecione o texto e use Ctrl+C.');}
 };
 const copyText=async(text:string,label:string)=>{
  try{await navigator.clipboard.writeText(text);setFeedback(label+' copiado.');setError('');}
  catch{setError('Não foi possível copiar automaticamente. Selecione o texto e use Ctrl+C.');}
 };
 const save=(includeHistories=false)=>{
  if(!task||!onSaveAllGeneratedComments||!complete||(includeHistories&&!allReady))return;
  try{
   const entries=[{model:modelLabel,content:preview.text},...(includeHistories?histories.map(({model,content})=>({model,content})):[])];
   if(onSaveAllGeneratedComments(task.id,entries)){
    temporary.save(entries,'registro');
    setFeedback((includeHistories?'Comentário e históricos registrados no processo ':'Comentário registrado no processo ')+task.processNumber+'.');setError('');
   }else setError('Não foi possível salvar. Confira as permissões e a sincronização do processo.');
  }catch(e){setError('Falha ao salvar: '+(e instanceof Error?e.message:String(e)));}
 };
 const computed=(key:string)=>
  (admLocked&&admFields.includes(key))||
  (key==='VALOR POR EXTENSO'&&allKeys.includes('VALOR TOTAL'))||
  (key==='QUANTIDADE POR EXTENSO'&&(allKeys.includes('QUANTIDADE')||rows.length>0))||
  (rows.length>0&&['DESCRIÇÃO DAS PARCELAS','QUANTIDADE'].includes(key));
 const fieldValue=(key:string)=>computed(key)?preview.fields[key]||'':Object.hasOwn(effectiveEdits,key)?effectiveEdits[key]:key==='paymentDate'?effectiveAutomatic[key]||'':preview.fields[key]||'';
 const field=(key:string,groupIndex:number,index:number)=>{
  const id='ft-structured-'+groupIndex+'-'+index;
  const label=structuredCommentFieldLabel(key);
  const multiline=/DESCRIÇÃO|PARCELAS DESTINADAS|DADOS BANCÁRIOS|NATUREZA DO ACORDO/.test(key);
  const narrow=/^(QUADRA|LOTE|QUADRA DE DESTINO|LOTE DE DESTINO|QUANTIDADE)$/.test(key);
  const wide=/NOME DO|LOTEAMENTO|CPF DO/.test(key);
  const span=multiline?'sm:col-span-12':narrow?'sm:col-span-3':wide?'sm:col-span-6':'sm:col-span-4';
  if(computed(key)){
   // These are included in the generated comment; never show duplicate editable controls.
   if(['DESCRIÇÃO DAS PARCELAS','QUANTIDADE POR EXTENSO','QUANTIDADE'].includes(key)&&rows.length)return null;
   if(key==='QUANTIDADE POR EXTENSO')return null;
   return <div key={key} className="col-span-12 min-w-0 text-[11px] leading-snug" aria-label={label}>
    <span className="font-semibold text-slate-500">{label}: </span><span className="select-text text-slate-700">{fieldValue(key)||'—'}</span>
   </div>;
  }
  return <label key={key} htmlFor={id} className={'col-span-12 min-w-0 text-[11px] font-semibold text-slate-800 '+span}>
   {label}
   {multiline?<textarea id={id} aria-label={label} rows={2} value={fieldValue(key)} maxLength={3000} onChange={event=>change(key,event.target.value)} className={inputClass+' resize-y'}/>:
    <input id={id} aria-label={label} type={key==='paymentDate'?'date':'text'} inputMode={key==='VALOR TOTAL'?'decimal':'text'} value={fieldValue(key)} maxLength={500} onChange={event=>change(key,event.target.value)} className={inputClass}
     title={key==='VALOR TOTAL'&&task&&['Distrato Unilateral','Distrato Bilateral'].includes(task.category)?'Saldo após retenção, antes de IPTU e custas.':undefined}/>}
   {key==='QUANTIDADE'&&allKeys.includes('QUANTIDADE POR EXTENSO')&&<span className="block text-[10px] font-normal">{preview.fields['QUANTIDADE POR EXTENSO']}</span>}
  </label>;
 };
 const sumCents=rows.reduce((sum,row)=>sum+Math.round((parseBRL(row.amount)??0)*100),0);
 const total=parseBRL(preview.fields['VALOR TOTAL']||'');
 const sumValid=rows.length>0&&rows.every(row=>parseBRL(row.amount)!==null)&&total!==null&&sumCents===Math.round(total*100);
 const renderGroup=(group:typeof groups[number],groupIndex:number)=>{
  const mainKeys=group.keys.filter(key=>key!=='VALOR POR EXTENSO');
  return <div className="grid grid-cols-12 gap-x-2 gap-y-1.5">{mainKeys.map((key,index)=>field(key,groupIndex,index))}
   {group.keys.includes('VALOR POR EXTENSO')&&field('VALOR POR EXTENSO',groupIndex,mainKeys.length)}
  </div>;
 };
 return <div className="ft-simulation-compact-studio min-w-0 space-y-2" aria-label="Formulário estruturado do comentário">
  <header className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-300 bg-white px-2.5 py-2">
   <div className="min-w-0"><h2 className="text-xs font-bold">{modelLabel}</h2>
    <p className="text-[11px] text-slate-600">{task?<>Processo vinculado: <strong>{task.processNumber}</strong> · alterações somente neste comentário</>:'Modo independente: nenhum processo vinculado.'}</p></div>
   <button type="button" onClick={restore} className={action}>{task?'Restaurar dados do processo':'Limpar campos'}</button>
  </header>
  <div className="grid min-w-0 items-start gap-2 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
   <div className="min-w-0 space-y-2">
    {task&&<ImportedCommentAmounts key={task.id} task={task}/>}
    {groups.map((group,groupIndex)=>{
     const secondary=/Pagamento e dados complementares|Outros dados do modelo/.test(group.name);
     return secondary?<details key={group.name} className={panel}>
      <summary className="cursor-pointer text-xs font-bold">{group.name}{group.keys.some(key=>preview.missing.includes(key))?' · conferir campos':''}</summary>
      <div className="mt-2">{renderGroup(group,groupIndex)}</div>
     </details>:<section key={group.name} className={panel}>
      <h3 className="text-xs font-bold">{group.name}</h3>
      {renderGroup(group,groupIndex)}
      {group.name==='Parcelas e destinações'&&usesInstallments&&<section aria-label="Parcelas individuais do comentário" className="min-w-0 space-y-1.5">
       <div className="flex flex-wrap items-center justify-between gap-1">
        <h4 className="text-xs font-bold">Parcelas individuais — valor e vencimento</h4>
        {!admLocked&&<button type="button" onClick={addInstallment} className={action+' bg-indigo-700 text-white'}>+ Adicionar parcela</button>}
       </div>
       {admLocked&&<p className="text-xs font-semibold">Parcelas sincronizadas com o Cancelamento ADM. Restituição ao titular: R$ 0,00. Altere valores e datas na origem.</p>}
       {rows.length>0&&<div className="overflow-x-auto rounded-md border border-slate-300">
        <table className="w-full min-w-[370px] text-left text-xs">
         <thead><tr className="border-b border-slate-300 text-[10px] uppercase"><th scope="col" className="p-1.5">Nº</th><th scope="col" className="p-1.5">Destinação</th><th scope="col" className="p-1.5">Vencimento</th><th scope="col" className="p-1.5 text-right">Valor (R$)</th><th scope="col" className="p-1"><span className="sr-only">Ações</span></th></tr></thead>
         <tbody>{rows.map((row,index)=><tr key={row.id} className="border-b border-slate-200 last:border-0">
          <td className="p-1.5 tabular-nums">{String(row.number??index+1).padStart(2,'0')}</td>
          <td className="p-1.5 text-[11px]">{row.purpose||'—'}</td>
          <td className="min-w-[112px] p-1"><input aria-label={'Vencimento da parcela '+(row.number??index+1)} type="date" readOnly={admLocked} value={row.dueDate} onChange={event=>changeInstallment(row.id,'dueDate',event.target.value)} className={inputClass}/></td>
          <td className="min-w-[90px] p-1"><input aria-label={'Valor da parcela '+(row.number??index+1)} inputMode="decimal" readOnly={admLocked} value={row.amount} onChange={event=>changeInstallment(row.id,'amount',event.target.value)} className={inputClass+' text-right tabular-nums'}/></td>
          <td className="p-1"><button type="button" aria-label={'Remover parcela '+(row.number??index+1)} title="Remover parcela" disabled={admLocked} onClick={()=>removeInstallment(row.id)} className="rounded border border-slate-400 px-2 py-1 text-xs text-rose-600">×</button></td>
         </tr>)}</tbody>
        </table>
       </div>}
       {rows.length>0&&<div className="flex flex-wrap items-center justify-between gap-1 text-[11px]"><span>{rows.length} ({preview.fields['QUANTIDADE POR EXTENSO']||'—'}) · {sumValid?'Soma confere':'Conferir total'}</span><strong className={sumValid?'text-emerald-600':'text-amber-600'}>{money(sumCents/100)}</strong></div>}
      </section>}
     </section>;
    })}
   </div>
   <aside aria-label="Prévia do modelo de comentário" className={panel}>
    <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-xs font-bold">Prévia do comentário</h3><span className="text-[10px] text-slate-500">Automático · texto completo</span></div>
    <pre aria-label="Texto final do comentário" tabIndex={0} style={{userSelect:'text',WebkitUserSelect:'text'}} className="ft-compact-comment-preview min-w-0 max-w-full whitespace-pre-wrap break-words rounded-md border border-slate-500 bg-slate-950 p-2.5 font-mono text-xs leading-5 text-emerald-200 select-text">{preview.text}</pre>
    {histories.length>0&&<section aria-label="Históricos contábeis complementares" className="space-y-2 border-t border-slate-400 pt-2">
     <h3 className="text-xs font-bold">Histórico contábil — UAU</h3>
     {histories.map(history=><div key={history.model} className="min-w-0 space-y-1 rounded-md border border-slate-400 p-2">
      <div className="flex items-center justify-between gap-2"><h4 className="text-xs font-semibold">{history.model}</h4><button type="button" className={action} disabled={!history.ready} onClick={()=>void copyText(history.content,history.model)}>Copiar</button></div>
      <pre tabIndex={0} aria-label={history.model} className="ft-compact-comment-preview min-w-0 max-w-full whitespace-pre-wrap break-words rounded-md bg-slate-950 p-2 font-mono text-xs leading-5 text-emerald-200 select-text" style={{userSelect:'text',WebkitUserSelect:'text'}}>{history.content}</pre>
     </div>)}
     {!allReady&&<p className="text-xs text-amber-600">Preencha quadra, lote e loteamento para copiar os históricos.</p>}
     <button type="button" className={action} disabled={!allReady} onClick={()=>void copyText(histories.map(h=>h.content).join('\n'),'Históricos contábeis')}>Copiar os dois históricos</button>
    </section>}
    {automatic.notice&&<p role="status" className="rounded border border-amber-300 bg-amber-50 p-2 text-[11px] text-amber-950">{automatic.notice}</p>}
    {preview.missing.length>0&&<details className="rounded border border-amber-300 bg-amber-50 p-2 text-[11px] text-amber-950"><summary className="cursor-pointer font-semibold">Campos pendentes ({preview.missing.length})</summary><p className="mt-1">{preview.missing.join('; ')}.</p></details>}
    {preview.issues.length>0&&<div role="alert" className="space-y-1 rounded border border-rose-300 bg-rose-50 p-2 text-[11px] text-rose-950">{preview.issues.map(issue=><p key={issue}>{issue}</p>)}</div>}
   </aside>
  </div>
  <TemporaryCommentShelf shelf={temporary} entries={[{model:modelLabel,content:preview.text},...histories.map(({model,content})=>({model,content}))]}/>
  <footer className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-300 bg-white px-2.5 py-2">
   <div className="min-w-0 text-[11px]">{feedback?<p role="status" className="font-semibold text-emerald-800">{feedback}</p>:error?<p role="alert" className="font-semibold text-rose-800">{error}</p>:<span className="text-slate-600">{complete?'Comentário pronto':'Confira os campos pendentes'}{!task?' · sem vínculo':''}</span>}</div>
   <div className="flex flex-wrap gap-2">
    <button type="button" disabled={!complete} onClick={()=>void copy()} className={action+' bg-indigo-700 text-white'}>Copiar comentário</button>
    {task&&onSaveAllGeneratedComments&&<button type="button" disabled={!complete} onClick={()=>save(false)} className={action+' bg-emerald-700 text-white'}>Salvar comentário no processo</button>}
    {task&&onSaveAllGeneratedComments&&histories.length>0&&<button type="button" disabled={!complete||!allReady} onClick={()=>save(true)} className={action+' bg-emerald-700 text-white'}>Salvar os 3 textos no processo</button>}
   </div>
  </footer>
 </div>;
}
