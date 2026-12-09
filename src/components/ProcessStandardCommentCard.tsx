import {officialCommentDestination} from '../utils/judicialReviewChecklist';
import React,{useState} from 'react';
import {Check,Copy,FileCheck2,Coins,Send,ShieldCheck,ArrowUpRight,AlertTriangle} from 'lucide-react';
import type {ProcessTask,User} from '../types';
import {editGeneratedProcessComment,MAX_EDITED_PROCESS_COMMENT_LENGTH} from '../utils/editGeneratedProcessComment';
import {SearchableSelect} from './SearchableSelect';
import {FINANCIAL_COMMENT_TEMPLATES,financialCommentValues,renderProcessFinancialComment} from '../utils/financialCommentTemplates';
import {configuredComment,configuredFinancialTemplate} from '../services/advancedSettings';
import {generatePaymentComment} from '../utils/processCommentGenerator';
import {generateOfficialProcessComment,officialCommentIdentity,officialCommentBody,bilateralTerminationReason} from '../utils/officialProcessComment';
import {finalCommentText} from '../utils/finalCommentText';
import {canonicalCommentRefund,commentFinancialDiscrepancies,deriveProcessCommentSchedule,commentFieldOrigin,type CommentOrigin} from '../utils/commentProcessBindings';
import {ClickableFinancialText} from './ClickableFinancialText';
import {judicialCommentParts,judicialCommentHtml} from '../utils/judicialCommentFormatting';
import type {AmountOrigin} from '../utils/financialAmountNavigation';

type Props={
 task:ProcessTask;
 purpose?:'standard'|'capys';
 currentUser?:User;
 onInsertCommentIntoTask?:(commentText:string)=>void;
 /** Salva personalização explícita preservando os dados financeiros do cadastro. */
 onSaveCustomComment?:(updatedTask:ProcessTask)=>boolean|void;
 onNavigateToSource?:(tab:AmountOrigin)=>void;
};
const originName:Record<CommentOrigin,string>={
 cliente:'Dados do cliente',distrato:'Distrato',acordo:'Acordo jurídico',
 admin:'Cancelamento ADM',pagamento:'Pagamentos'
};
/** Sem fonte paralela de dados: só cadastro, lançamentos e modelo nas Configurações. */
export const ProcessStandardCommentCard:React.FC<Props>=({
 task,purpose='standard',currentUser,onSaveCustomComment,onInsertCommentIntoTask,onNavigateToSource
})=>{
 const commentDestination=officialCommentDestination(task.category);
 const [model,setModel]=useState('process');
 const [copied,setCopied]=useState(false);
 const [copiedIdentity,setCopiedIdentity]=useState<string|null>(null);
 const [identityCopyError,setIdentityCopyError]=useState('');
 const [plainCopy,setPlainCopy]=useState(false);
 const [inserted,setInserted]=useState(false);
 const [error,setError]=useState('');
 const [editingModel,setEditingModel]=useState<string|null>(null);
 const [editingText,setEditingText]=useState('');
 const [editingBase,setEditingBase]=useState('');
 const [editingPrevious,setEditingPrevious]=useState<string|undefined>(undefined);
 const financialId=model.startsWith('financial:')?model.slice('financial:'.length):'';
 const template=FINANCIAL_COMMENT_TEMPLATES.find(item=>item.id===financialId);
 const values=financialCommentValues(task);
 const original=model==='process'
  ?configuredComment(task,'process',generateOfficialProcessComment(task))
  :model==='payment'
   ?configuredComment(task,'payment',generatePaymentComment(task))
   :configuredFinancialTemplate(financialId,template?.template||'');
 const schedule=deriveProcessCommentSchedule(task);
 const rendered=renderProcessFinancialComment(original,values,{hasDueDates:schedule.hasDueDates});
 const calculatedRefund=canonicalCommentRefund(task);
 const financialWarnings=commentFinancialDiscrepancies(task);
 const missing=rendered.missing;
 const bodyOnly=(value:string)=>model==='process'?officialCommentBody(task,value):value;
 const automaticText=bodyOnly(finalCommentText(rendered.text,true));
 const customized=task.editedProcessComments?.[model];
 const output=bodyOnly(customized?.content??automaticText);
 const reasonMissing=model==='process'&&task.category==='Distrato Bilateral'&&!bilateralTerminationReason(task);
 const complete=Boolean(output.trim())&&missing.length===0&&!reasonMissing;
 const formatJudicial=task.category==='Acordo Jurídico'&&model==='process';
 const editedFromOutdatedSource=Boolean(customized&&bodyOnly(customized.baseText)!==automaticText);
 const hasLegacyText=Boolean(task.generatedProcessComment!==undefined||
  task.generatedPaymentComment!==undefined||Object.keys(task.generatedFinancialComments||{}).length);
 const select=(next:string)=>{setModel(next);setEditingModel(null);setError('');setCopied(false);setInserted(false);};
 const beginEdit=()=>{
  setEditingModel(model);setEditingText(output);
  setEditingBase(automaticText);setEditingPrevious(customized?.content);
  setCopied(false);setInserted(false);setError('');
 };
 const cancelEdit=()=>{setEditingModel(null);setEditingText('');setError('');};
 const persistEdit=(restore=false)=>{
  if(!onSaveCustomComment||!currentUser)return;
  if(automaticText!==editingBase&&!restore){
   setError('Os dados que geraram este comentário mudaram. Cancele e confira a prévia atual antes de salvar.');
   return;
  }
  try{
   const expected=restore?customized?.content:editingPrevious;
   const updated=editGeneratedProcessComment(task,model,currentUser,expected,restore?undefined:bodyOnly(editingText),automaticText);
   if(onSaveCustomComment(updated)===false){setError('Não foi possível salvar. Confira permissões e sincronização.');return;}
   cancelEdit();setCopied(false);setInserted(false);
  }catch(cause){setError(cause instanceof Error?cause.message:'Não foi possível editar o comentário.');}
 };
 const identity=officialCommentIdentity(task);
 const copyIdentity=async()=>{
  setCopiedIdentity(null);setIdentityCopyError('');
  try{await navigator.clipboard.writeText(identity);setCopiedIdentity(identity);}
  catch{setIdentityCopyError('Não foi possível copiar automaticamente. Selecione a identificação e use Ctrl+C.');}
 };
 const copy=async()=>{
  if(!complete)return;
  try{
   setPlainCopy(false);
   if(formatJudicial&&typeof ClipboardItem!=='undefined'&&navigator.clipboard.write){
    try{await navigator.clipboard.write([new ClipboardItem({'text/plain':new Blob([output],{type:'text/plain'}),'text/html':new Blob([judicialCommentHtml(output)],{type:'text/html'})})]);}
    catch{await navigator.clipboard.writeText(output);setPlainCopy(true);}
   }else{await navigator.clipboard.writeText(output);setPlainCopy(formatJudicial);}
   setCopied(true);setError('');
  }catch{setError('Não foi possível copiar. Verifique as permissões da área de transferência.');}
 };
 const insert=()=>{
  if(!complete||!onInsertCommentIntoTask)return;
  try{onInsertCommentIntoTask(output);setInserted(true);setError('');}
  catch{setError('Não foi possível registrar o comentário no histórico.');}
 };
 return <section aria-label="Comentários gerados dos dados do processo" className="overflow-hidden rounded-xl border border-slate-300 bg-white shadow-sm">
  <div className="flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-slate-950 to-indigo-950 px-4 py-4 text-white">
   <div><h3 className="flex items-center gap-2 text-sm font-bold"><FileCheck2 className="h-4 w-4 text-emerald-300"/> {purpose==='capys'?`Comentário oficial do processo — sugestão para ${commentDestination}`:'Gerador de Comentários — distratos e históricos contábeis'}</h3>
    <p className="mt-1 text-xs text-indigo-100">{purpose==='capys'?`Revise, edite e salve o comentário oficial no FLOWTASK antes de copiar. A mesma versão será usada ${task.category==='Acordo Jurídico'?'na venda, na categoria Cancelamento':'no CAPYS'}.`:'Modelos genéricos de restituição, IPTU, amortização, sentença e histórico contábil. Os textos são preenchidos com os dados do processo; nenhum valor é digitado novamente aqui.'}</p>
   </div>
   <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/40 bg-emerald-500/20 px-2.5 py-1.5 text-xs font-bold text-emerald-100"><ShieldCheck className="h-4 w-4"/> Fonte única: processo</span>
  </div>
  <div className="space-y-3 border-b border-slate-200 p-4">
   {purpose==='capys'?<p className="rounded-lg border border-cyan-200 bg-cyan-50 px-3 py-2 text-xs font-semibold text-cyan-950">Origem única: Comentário Oficial do Processo. Faça alterações neste painel, salve e copie o texto revisado {task.category==='Acordo Jurídico'?'para a venda, na categoria Cancelamento':'para o CAPYS'}.</p>:<label className="block text-xs font-bold text-slate-800">Modelo de comentário
    <SearchableSelect id="comment-model-select" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
      value={model} onChange={event=>select(event.target.value)}>
     <option value="process">Comentário oficial do processo</option>
     <option value="payment">Pagamento / tesouraria</option>
     {FINANCIAL_COMMENT_TEMPLATES.map(item=><option key={item.id} value={'financial:'+item.id}>{item.title}</option>)}
    </SearchableSelect>
   </label>}
   {purpose!=='capys'&&<p className="text-xs text-slate-600">
     {model==='process'
      ?`Padrão oficial: identificação do cliente, situação do contrato, vistoria, benfeitorias, inadimplência, custas, IPTU e valor provisionado. É o mesmo comentário utilizado ${task.category==='Acordo Jurídico'?'na venda, na categoria Cancelamento':'no CAPYS'}.`
      :model==='payment'
       ?'Pagamento / tesouraria: utilize apenas os lançamentos e o cronograma confirmados no processo.'
       :'Modelo contábil genérico: mantém o texto padrão do distrato e substitui os campos variáveis por dados confirmados do processo. A ausência de dados obrigatórios é sinalizada abaixo.'}
    </p>}
   <div className="flex flex-wrap items-center gap-2 text-xs text-slate-700">
    <Coins className="h-4 w-4 text-indigo-700"/>
    <span>Processo <strong>{task.processNumber}</strong> · {task.category} · Titular {task.clientName||'não informado'}</span>
   </div>
   {hasLegacyText&&<p className="text-xs text-slate-600">Textos personalizados antigos permanecem armazenados para histórico, mas não substituem os dados atuais. Comentários já publicados continuam no Histórico.</p>}
  </div>
  {calculatedRefund!==undefined&&<p className="border-b border-indigo-200 bg-indigo-50 px-4 py-2 text-xs font-bold text-indigo-950">Referência do demonstrativo financeiro: <ClickableFinancialText text={'R$ '+calculatedRefund.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})} task={task} onNavigate={onNavigateToSource}/></p>}
  {financialWarnings.length>0&&<div role="status" className="space-y-1 border-b border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-950">{financialWarnings.map(item=><p key={item}>{item}</p>)}</div>}
  {rendered.omitted.length>0&&<p role="status" className="border-b border-sky-200 bg-sky-50 px-4 py-2 text-xs text-sky-950">Dados opcionais não informados: {rendered.omitted.join('; ')}. O texto não inventa informações.</p>}
  {reasonMissing&&<div role="alert" className="border-b border-amber-300 bg-amber-50 px-4 py-3 text-xs font-bold text-amber-950">Informe e salve o motivo do cancelamento em Cancelamento ADM antes de copiar ou publicar o comentário oficial.{onNavigateToSource&&<button type="button" className="ml-2 underline" onClick={()=>onNavigateToSource('admin')}>Abrir Cancelamento ADM</button>}</div>}
  {missing.length>0&&<div role="alert" className="space-y-2 border-b border-amber-300 bg-amber-50 p-4">
   <h4 className="flex items-center gap-2 text-xs font-bold text-amber-950"><AlertTriangle className="h-4 w-4"/> {missing.length} informação(ões) ausente(s) no processo</h4>
   <p className="text-xs text-amber-900">Preencha na aba de origem. Não é possível completar valores separadamente no comentário.</p>
   <div className="grid gap-2 sm:grid-cols-2">
    {missing.map(key=>{
     const origin=commentFieldOrigin(key);
     return <div key={key} className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-amber-300 bg-white px-3 py-2">
      <span className="min-w-0 break-words text-xs font-semibold text-slate-800">{key}</span>
      {onNavigateToSource?<button type="button" onClick={()=>onNavigateToSource(origin)}
       className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded px-1 text-xs font-bold text-indigo-800 no-underline hover:bg-indigo-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500"
       aria-label={'Abrir '+originName[origin]+' para informar '+key}>
       {originName[origin]}<ArrowUpRight className="h-3 w-3"/>
      </button>:<span className="text-xs text-slate-600">{originName[origin]}</span>}
     </div>;
    })}
   </div>
  </div>}
  <div className="space-y-3 p-4">
   <div className="flex flex-wrap items-center justify-between gap-2">
    <h4 className="text-xs font-bold text-slate-800">{customized?'Comentário personalizado salvo':'Prévia automática'}</h4>
    <div className="flex flex-wrap gap-2">
     {onSaveCustomComment&&currentUser&&<button type="button" onClick={beginEdit}
       className="rounded-lg border border-indigo-300 px-3 py-2 text-xs font-bold text-indigo-800 hover:bg-indigo-50">
       Editar comentário
     </button>}
     {onSaveCustomComment&&currentUser&&customized&&<button type="button" onClick={()=>persistEdit(true)}
       className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50">
       Restaurar versão automática
     </button>}
     <button type="button" onClick={()=>void copy()} disabled={!complete}
      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-800 disabled:cursor-not-allowed disabled:opacity-40">
      {copied?<Check className="h-4 w-4"/>:<Copy className="h-4 w-4"/>}{copied?'Copiado':'Copiar'}
     </button>
     {onInsertCommentIntoTask&&<button type="button" onClick={insert} disabled={!complete}
      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 px-3 py-2 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-40">
      {inserted?<Check className="h-4 w-4"/>:<Send className="h-4 w-4"/>}{inserted?'Publicado no processo':'Inserir no histórico'}
     </button>}
    </div>
   </div>
   {error&&<p role="alert" className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-900">{error}</p>}
   {customized&&<p className="text-xs text-indigo-800">Editado por {customized.updatedByName} em {new Date(customized.updatedAt).toLocaleString('pt-BR')}. O texto personalizado não modifica os valores cadastrados.</p>}
   {editedFromOutdatedSource&&<p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">Os dados de origem mudaram após a edição manual. Confira os valores antes de copiar ou inserir o comentário.</p>}
   {model==='process'&&<div data-official-comment-identity="true" className="rounded-lg border border-slate-400 bg-slate-800 px-3 py-3 text-slate-100">
    <div className="flex flex-wrap items-center justify-between gap-2">
     <p className="text-[10px] font-semibold uppercase tracking-wide">Identificação da tarefa · somente leitura</p>
     <button type="button" onClick={()=>void copyIdentity()} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-400 px-3 py-1.5 text-xs font-bold" aria-label="Copiar identificação da tarefa">
      {copiedIdentity===identity?<Check className="h-4 w-4"/>:<Copy className="h-4 w-4"/>}{copiedIdentity===identity?'Identificação copiada':'Copiar identificação'}
     </button>
    </div>
    <p className="select-text mt-1 break-words text-sm font-bold" style={{userSelect:'text'}}>{identity}</p>
    <p className="mt-1 text-[11px]">{task.category==='Acordo Jurídico'?'Identificação incluída também ao final do comentário oficial.':'Cabeçalho informativo — copiável separadamente.'}</p>
    {identityCopyError&&<p role="alert" className="mt-1 text-xs font-semibold text-rose-300">{identityCopyError}</p>}
   </div>}
   {editingModel===model&&<div className="space-y-2 rounded-lg border border-indigo-300 bg-indigo-50 p-3">
     <label htmlFor="ft-comment-override-editor" className="block text-xs font-bold text-indigo-950">Editar texto deste comentário</label>
     <textarea id="ft-comment-override-editor" value={editingText} onChange={event=>setEditingText(event.target.value)}
       maxLength={MAX_EDITED_PROCESS_COMMENT_LENGTH} rows={10}
       className={`w-full rounded-lg border border-indigo-300 bg-white p-3 font-mono text-xs leading-relaxed text-slate-900 ${model==='process'?'ft-official-comment-spacing':''}`}/>
     <p className="text-xs text-amber-900">A edição altera apenas o texto do comentário. Não modifica IPTU, custas, valor provisionado ou outros lançamentos; confira os valores antes de usar.</p>
     <div className="flex flex-wrap gap-2">
       <button type="button" disabled={!editingText.trim()||editingText===output} onClick={()=>persistEdit()}
         className="rounded-md bg-indigo-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-40">Salvar edição</button>
       <button type="button" onClick={cancelEdit} className="rounded-md border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700">Cancelar</button>
     </div>
   </div>}
   {formatJudicial&&<p className="text-xs text-slate-600">Vermelho e negrito: informações decisivas. Negrito: informações complementares relevantes. A cópia mantém a formatação quando o destino aceita texto rico.</p>}
   {formatJudicial&&copied&&plainCopy&&<p role="status" className="text-xs font-semibold text-amber-600">Copiado como texto simples. O navegador não disponibilizou a formatação rica.</p>}
   {formatJudicial&&output?<div className="ft-judicial-comment-preview min-h-28 whitespace-pre-wrap break-words rounded-xl border p-4 text-sm leading-relaxed" aria-label="Prévia formatada do comentário jurídico">{judicialCommentParts(output).map((part,index,all)=>{const child=<ClickableFinancialText text={part.text} task={task} onNavigate={onNavigateToSource} precedingText={all.slice(0,index).map(p=>p.text).join('').slice(-100)}/>;return part.level==='normal'?<React.Fragment key={index}>{child}</React.Fragment>:<strong key={index} className={part.level==='critical'?'ft-judicial-critical':'ft-judicial-important'}>{child}</strong>;})}</div>:<pre className={`min-h-28 whitespace-pre-wrap break-words rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-emerald-200 ${model==='process'?'ft-official-comment-spacing':''}`}><ClickableFinancialText text={output||'Nenhum comentário disponível para este processo.'} task={task} onNavigate={onNavigateToSource}/></pre>}
   {!complete&&<p className="text-xs font-semibold text-amber-900">Copiar e registrar ficam bloqueados até que os dados necessários estejam cadastrados no processo.</p>}
  </div>
 </section>;
};
