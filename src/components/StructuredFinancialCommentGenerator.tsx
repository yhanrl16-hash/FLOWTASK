import React,{useState} from 'react';
import type {ProcessTask} from '../types';
import {useSessionDraftState} from '../hooks/useSessionDraftState';
import {configuredGeneratorTemplate,loadAdvancedSettings} from '../services/advancedSettings';
import {generatorModelDefault} from '../utils/generatorCommentCatalog';
import {buildStructuredComment,structuredCommentGroups,structuredCommentTemplate,structuredCommentFieldLabel,structuredProcessCommentValues} from '../utils/structuredFinancialComments';
import type {StructuredInstallment} from '../utils/structuredFinancialComments';

type Props={
 model:string;
 modelLabel:string;
 userId:string;
 task?:ProcessTask;
 onSaveAllGeneratedComments?:(taskId:string,entries:ReadonlyArray<{model:string;content:string}>)=>boolean;
};

/** Editor por campos conforme os modelos de comentários do RTF.
 * Não cria um processo fictício, não recalcula uma fonte financeira e não
 * reescreve o texto canônico do modelo nem comentários históricos. */
export function StructuredFinancialCommentGenerator({model,modelLabel,userId,task,onSaveAllGeneratedComments}:Props){
 const scope='comment-generator:structured:'+(task?.id||'sem-processo')+':'+model;
 const [edits,setEdits]=useSessionDraftState<Record<string,string>>(userId,scope,'fields',{});
 const [installments,setInstallments]=useSessionDraftState<StructuredInstallment[]>(userId,scope,'installments',[]);
 const [feedback,setFeedback]=useState('');
 const [error,setError]=useState('');
 const [settings]=useState(loadAdvancedSettings);
 const configured=configuredGeneratorTemplate(model,generatorModelDefault(model),settings);
 const template=structuredCommentTemplate(model,configured);
 const groups=structuredCommentGroups(template);
 const automatic:ReturnType<typeof structuredProcessCommentValues>=task?structuredProcessCommentValues(task,model):{fields:{}};
 const processValues=automatic.fields;
 const preview=buildStructuredComment({template,automatic:processValues,edits,installments});
 const complete=Boolean(preview.text.trim()&&preview.missing.length===0&&preview.issues.length===0);
 const change=(key:string,value:string)=>{
  setEdits(old=>({...old,[key]:value}));setFeedback('');setError('');
 };
 const copy=async()=>{
  if(!complete)return;
  try{
   await navigator.clipboard.writeText(preview.text);
   setFeedback('Comentário copiado com os dados preenchidos.');setError('');
  }catch{setError('Não foi possível copiar automaticamente. Verifique a permissão da área de transferência.');}
 };
 const save=()=>{
  if(!task||!onSaveAllGeneratedComments||!complete)return;
  try{
   if(onSaveAllGeneratedComments(task.id,[{model:modelLabel,content:preview.text}])){
    setFeedback('Comentário registrado no processo '+task.processNumber+'.');
    setError('');
   }else setError('Não foi possível salvar. Confira as permissões e a sincronização do processo.');
  }catch(e){setError('Falha ao salvar: '+(e instanceof Error?e.message:String(e)));}
 };
 const addInstallment=()=>{
  setInstallments(rows=>[...rows,{id:crypto.randomUUID(),dueDate:'',amount:''}]);
  setFeedback('');setError('');
 };
 const changeInstallment=(id:string,field:'amount'|'dueDate',value:string)=>{
  setInstallments(rows=>rows.map(row=>row.id===id?{...row,[field]:value}:row));
  setFeedback('');setError('');
 };
 const removeInstallment=(id:string)=>{
  setInstallments(rows=>rows.filter(row=>row.id!==id));setFeedback('');setError('');
 };
 const usesInstallments=groups.some(group=>group.keys.includes('DESCRIÇÃO DAS PARCELAS'));
 const inputClass='mt-1 block min-h-10 w-full min-w-0 rounded-lg border border-slate-400 bg-white px-3 py-2 text-sm text-slate-950 focus-visible:border-indigo-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500';
 const isMultiline=(key:string)=>/DESCRIÇÃO|PARCELAS DESTINADAS|DADOS BANCÁRIOS|NATUREZA DO ACORDO/.test(key);
 const isMoney=(key:string)=>key==='VALOR TOTAL';
 return <div className="space-y-4" aria-label="Formulário estruturado do comentário">
  <div className="rounded-xl border border-indigo-300 bg-indigo-50 p-4 text-sm text-indigo-950">
   <h2 className="font-bold">Modelo: {modelLabel}</h2>
   <p className="mt-1 text-xs">A redação e a ordem do modelo são preservadas. Preencha os campos separadamente; a prévia é gerada automaticamente, sem precisar editar o texto inteiro.</p>
   {task
    ?<p className="mt-2 text-xs">Processo vinculado (opcional): <strong>{task.processNumber}</strong>. Dados já cadastrados servem como sugestão; os campos alterados aqui prevalecem somente neste comentário.</p>
    :<p className="mt-2 text-xs font-semibold">Modo independente: nenhum processo vinculado. Preencha os dados abaixo e copie o comentário final. Nenhum registro será criado no Firestore.</p>}
  </div>
  {automatic.notice&&<p role="status" className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">{automatic.notice}</p>}
  {groups.map((group,groupIndex)=><section key={group.name} className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
   <h3 className="text-sm font-bold text-slate-900">{group.name}</h3>
   <div className="grid gap-3 sm:grid-cols-2">
    {group.keys.map((key,index)=>{
     const controlled=(installments.length>0&&['DESCRIÇÃO DAS PARCELAS','QUANTIDADE'].includes(key));
     const value=controlled?preview.fields[key]||'':
      Object.hasOwn(edits,key)?edits[key]:preview.fields[key]||'';
     const id='ft-structured-'+groupIndex+'-'+index;
     const fieldLabel=structuredCommentFieldLabel(key);
     return <label key={key} htmlFor={id} className={'min-w-0 text-xs font-semibold text-slate-800 '+(isMultiline(key)?'sm:col-span-2':'')}>
      {structuredCommentFieldLabel(key)}
      {isMultiline(key)?<textarea id={id} aria-label={fieldLabel} rows={key==='DESCRIÇÃO DAS PARCELAS'?3:2}
        value={value} readOnly={controlled} maxLength={3000}
        onChange={event=>change(key,event.target.value)}
        placeholder={controlled?'Gerado a partir das parcelas abaixo':'Preencha esta informação do modelo'}
        className={inputClass+' resize-y'}/>:
       <input id={id} aria-label={fieldLabel} type={key==='paymentDate'?'date':'text'} inputMode={isMoney(key)?'decimal':'text'}
        value={value} readOnly={controlled} maxLength={500}
        onChange={event=>change(key,event.target.value)}
        placeholder={isMoney(key)?'Ex.: 1.913,81':key==='ANO/PERÍODO'?'Ex.: 2025 A 2026':'Preencha esta informação'}
        className={inputClass}/>}
      {controlled&&<span className="mt-1 block text-[11px] font-normal text-slate-500">Gerado automaticamente a partir das parcelas; remova as parcelas para voltar à digitação livre.</span>}
      {key==='VALOR TOTAL'&&task&&['Distrato Unilateral','Distrato Bilateral'].includes(task.category)&&<span className="mt-1 block text-[11px] font-normal text-slate-500">Saldo após a retenção, antes de IPTU e custas.</span>}
      {['VALOR POR EXTENSO','QUANTIDADE POR EXTENSO'].includes(key)&&<span className="mt-1 block text-[11px] font-normal text-slate-500">Calculado automaticamente quando possível; pode ser corrigido neste campo.</span>}
     </label>;
    })}
   </div>
  </section>)}
  {usesInstallments&&<section aria-label="Parcelas individuais do comentário" className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
   <div className="flex flex-wrap items-center justify-between gap-2">
    <h3 className="text-sm font-bold text-slate-900">Parcelas individuais — valor e vencimento</h3>
    <button type="button" onClick={addInstallment} className="rounded-lg bg-indigo-700 px-3 py-2 text-xs font-bold text-white">+ Adicionar parcela</button>
   </div>
   <p className="text-xs text-slate-600">Cada parcela informada compõe automaticamente a quantidade, a descrição e os vencimentos do comentário, como no modelo de referência. Nenhum vencimento ou valor é presumido.</p>
   {installments.map((row,index)=><div key={row.id} className="grid items-end gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-[80px_1fr_1fr_auto]">
    <strong className="pb-2 text-xs text-slate-800">{index+1}ª parcela</strong>
    <label className="text-xs font-semibold text-slate-800">Vencimento
     <input aria-label={'Vencimento da parcela '+(index+1)} type="date" value={row.dueDate}
      onChange={event=>changeInstallment(row.id,'dueDate',event.target.value)}
      className={inputClass}/>
    </label>
    <label className="text-xs font-semibold text-slate-800">Valor (R$)
     <input aria-label={'Valor da parcela '+(index+1)} type="text" inputMode="decimal"
      value={row.amount} onChange={event=>changeInstallment(row.id,'amount',event.target.value)}
      placeholder="Ex.: 535,24" className={inputClass}/>
    </label>
    <button type="button" aria-label={'Remover parcela '+(index+1)}
      onClick={()=>removeInstallment(row.id)}
      className="rounded-lg border border-rose-400 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-900">Remover</button>
   </div>)}
  </section>}
  <section aria-label="Prévia do modelo de comentário" className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
   <div className="flex flex-wrap items-center justify-between gap-2">
    <h3 className="text-sm font-bold text-slate-900">Prévia gerada automaticamente</h3>
    <button type="button" onClick={()=>{setEdits({});setInstallments([]);setFeedback('Campos manuais limpos para este modelo.');setError('');}}
     className="rounded-lg border border-slate-400 px-3 py-2 text-xs font-bold text-slate-800">
     {task?'Restaurar dados do processo':'Limpar campos'}
    </button>
   </div>
   <pre className="min-h-28 whitespace-pre-wrap break-words rounded-lg bg-slate-950 p-4 font-mono text-xs leading-6 text-emerald-200">{preview.text}</pre>
   {preview.missing.length>0&&<p role="status" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
    <strong>Campos ainda não preenchidos ({preview.missing.length}):</strong> {preview.missing.join('; ')}.
   </p>}
   {preview.issues.length>0&&<div role="alert" className="space-y-1 rounded-lg border border-rose-300 bg-rose-50 p-3 text-xs text-rose-950">
    {preview.issues.map(issue=><p key={issue}>{issue}</p>)}
   </div>}
   <div className="flex flex-wrap gap-2">
    <button type="button" disabled={!complete} onClick={()=>void copy()}
     className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-40">Copiar comentário</button>
    {task&&onSaveAllGeneratedComments&&<button type="button" disabled={!complete} onClick={save}
     className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-40">Salvar comentário no processo</button>}
   </div>
   {!task&&<p className="text-xs text-slate-600">Sem vínculo: o comentário pode ser copiado, mas o botão de salvar no processo não é exibido.</p>}
   <p className="text-xs text-slate-500">Os campos ainda não preenchidos permanecem identificados na prévia. Copiar e salvar são liberados quando o texto está completo e os valores das parcelas conferem; modelos e dados financeiros de origem não são alterados.</p>
   {feedback&&<p role="status" className="text-xs font-semibold text-emerald-800">{feedback}</p>}
   {error&&<p role="alert" className="text-xs font-semibold text-rose-800">{error}</p>}
  </section>
 </div>;
}
