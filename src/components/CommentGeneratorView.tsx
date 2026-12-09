import {ImportedCommentAmounts} from './ImportedCommentAmounts';
import {TemporaryCommentShelf,useTemporaryCommentShelf} from './TemporaryCommentShelf';
import {auditCommentText} from '../utils/commentDuplicateAudit';
import type {MunicipalPaymentDraft} from '../utils/municipalPaymentSave';
import React,{useEffect,useState} from 'react';
import {ChevronDown,Search,Star} from 'lucide-react';
import type {ProcessTask,InstallmentMaintenanceData} from '../types';
import {SearchableSelect} from './SearchableSelect';
import {AdvancedFilterGenerator} from './AdvancedFilterGenerator';
import {BoletoReceitaRenamer} from './BoletoReceitaRenamer';
import {MunicipalTitleFeeGenerator} from './MunicipalTitleFeeGenerator';
import {CommentSaveNotice,commentSaveFeedback,type CommentSaveFeedback} from './CommentSaveNotice';
import {useSessionDraftState} from '../hooks/useSessionDraftState';
import {loadAdvancedSettings,renderConfiguredTemplate,configuredGeneratorTemplate,configuredComment} from '../services/advancedSettings';
import {GENERATOR_COMMENT_MODELS,generatorModelDefault} from '../utils/generatorCommentCatalog';
import {isStructuredCommentModel} from '../utils/structuredFinancialComments';
import {StructuredFinancialCommentGenerator} from './StructuredFinancialCommentGenerator';
import {financialCommentValues,renderProcessFinancialComment} from '../utils/financialCommentTemplates';
import {generateOfficialProcessComment,officialCommentBody,bilateralTerminationReason} from '../utils/officialProcessComment';
import {generatePaymentComment} from '../utils/processCommentGenerator';
import {finalCommentText} from '../utils/finalCommentText';
import {buildDistratoAccountingHistories} from '../utils/distratoAccountingHistories';
import {canonicalCommentRefund,commentFinancialDiscrepancies,deriveProcessCommentSchedule,commentFieldOrigin,type CommentOrigin} from '../utils/commentProcessBindings';
import {ClickableFinancialText} from './ClickableFinancialText';
import {ProcessSimulationFinancialEditor} from './ProcessSimulationFinancialEditor';
import type {SimulationNewItem} from '../utils/simulationValueSources';

type Props={
 baseReady?:boolean;
 onSaveMunicipalPaymentTexts?:(taskId:string,entries:ReadonlyArray<{model:string;content:string}>,draft:MunicipalPaymentDraft)=>Promise<boolean>;
 tasks:ProcessTask[];
 userId:string;
 isAdmin?:boolean;
 onSaveGeneratedComment?:(taskId:string,model:string,content:string)=>boolean;
 onSaveAllGeneratedComments?:(taskId:string,entries:ReadonlyArray<{model:string;content:string}>)=>boolean;
 onSaveInstallments?:(id:string,data:InstallmentMaintenanceData)=>void;
 onSaveFinancialSourceValue?:(id:string,sourceId:string,amount:number,expectedAmount:number)=>boolean;
 onAddFinancialSourceItem?:(id:string,item:SimulationNewItem)=>boolean;
 onNavigateToProcess?:(task:ProcessTask,tab:CommentOrigin|'maintenance')=>void;
};
const origin:Record<CommentOrigin,string>={cliente:'Dados do cliente',distrato:'Distrato',acordo:'Acordo jurídico',admin:'Cancelamento ADM',pagamento:'Pagamentos'};
export const CommentGeneratorView:React.FC<Props>=({tasks,userId,isAdmin=false,baseReady,onSaveAllGeneratedComments,onSaveMunicipalPaymentTexts,onNavigateToProcess,onSaveFinancialSourceValue,onAddFinancialSourceItem})=>{
 const [taskId,setTaskId]=useSessionDraftState(userId,'comment-generator','taskId','');
 const [model,setModel]=useSessionDraftState(userId,'comment-generator','model','unilateral_with');
 const [manualModes,setManualModes]=useSessionDraftState<Record<string,boolean>>(userId,'comment-generator','manualModes',{});
 const [manualTexts,setManualTexts]=useSessionDraftState<Record<string,string>>(userId,'comment-generator','manualTexts',{});
 const [message,setMessage]=useState('');
 const [modelSearch,setModelSearch]=useState('');
 const [libraryOpen,setLibraryOpen]=useState(true);
 const [modelCategory,setModelCategory]=useState('');
 const [favorites,setFavorites]=useSessionDraftState<string[]>(userId,'comment-generator','favorites',[]);
 const [sourceWidth,setSourceWidth]=useSessionDraftState<number>(userId,'comment-generator','sourceWidth',35);
 const [compare,setCompare]=useState(false);
 const [multi,setMulti]=useState(false);
 const [showHistory,setShowHistory]=useState(true);
 const [saveFeedback,setSaveFeedback]=useState<CommentSaveFeedback|null>(null);
 const [settings,setSettings]=useState(loadAdvancedSettings);
 useEffect(()=>{
  const reload=()=>setSettings(loadAdvancedSettings());
  window.addEventListener('flowtask-comment-templates-updated',reload);
  return ()=>window.removeEventListener('flowtask-comment-templates-updated',reload);
 },[]);
 const selected=tasks.find(task=>task.id===taskId);
 const models=[
  ['advanced_filter','PARÂMETROS — CONSULTA DE FILTRO AVANÇADO'],
  ['boleto_receita','RENOMEAÇÃO — BOLETO QD / LT / OBRA / RECEITA / VENC'],
  ['official','Comentário oficial do processo'],
  ['payment','Comentário de pagamento / tesouraria'],
  ...GENERATOR_COMMENT_MODELS,
  ['municipal_title_fee','PAGAMENTOS — COMENTÁRIO, HISTÓRICO E ARQUIVO']
 ] as const;
 const groups=[
  {title:'Favoritos',ids:favorites},
  {title:'Comentários oficiais',ids:['official']},
  {title:'Históricos contábeis',ids:['taxes_history','all_history','sentence_history']},
  {title:'Financeiro',ids:['payment','taxes','unilateral_with','unilateral_without','refund_without','refund_with','amort_without','amort_with','sentence_payment','iptu_lixo_nao_recuperavel','municipal_title_fee']},
  {title:'Renomeação',ids:['boleto_receita']},
  {title:'Ferramentas administrativas',ids:['advanced_filter']}
 ];
 const activeCategory=modelCategory||groups.find(group=>group.title!=='Favoritos'&&group.ids.includes(model))?.title||'Financeiro';
 const normalizedSearch=modelSearch.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').trim();
 const visibleModels=models.filter(([id,label])=>normalizedSearch?label.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').includes(normalizedSearch):groups.find(group=>group.title===activeCategory)?.ids.includes(id));
 const chooseModel=(id:string)=>{setModel(id);setMessage('');setSaveFeedback(null);setCompare(false);setLibraryOpen(false);setModelSearch('');setModelCategory(groups.find(group=>group.title!=='Favoritos'&&group.ids.includes(id))?.title||'Financeiro');};
 const special=model==='advanced_filter'||model==='boleto_receita'||model==='municipal_title_fee'||isStructuredCommentModel(model);
 const currentModel=models.find(([id])=>id===model)?.[1]||model;
 const temporary=useTemporaryCommentShelf(userId,'individual:'+JSON.stringify([selected?.id||'sem-processo',model]));
 const values=selected?financialCommentValues(selected):{};
 const base=selected?(model==='official'
   ?configuredComment(selected,'process',generateOfficialProcessComment(selected))
   :model==='payment'
    ?configuredComment(selected,'payment',generatePaymentComment(selected))
    :configuredGeneratorTemplate(model,generatorModelDefault(model),settings))
  :'';
 const interpolation=selected?renderConfiguredTemplate(base,selected,settings):'';
 const schedule=selected?deriveProcessCommentSchedule(selected):null;
 const rendered=renderProcessFinancialComment(interpolation,values,{hasDueDates:schedule?.hasDueDates});
 const calculatedRefund=selected?canonicalCommentRefund(selected):undefined;
 const financialWarnings=selected?commentFinancialDiscrepancies(selected):[];
 const bilateralOfficial=Boolean(selected&&model==='official'&&selected.category==='Distrato Bilateral');
 const reasonMissing=Boolean(bilateralOfficial&&selected&&!bilateralTerminationReason(selected));
 const normalizeOfficial=(text:string)=>bilateralOfficial&&selected?officialCommentBody(selected,text):text;
 const output=normalizeOfficial(finalCommentText(rendered.text,true));
 const missing=[...new Set([...rendered.missing,...[...output.matchAll(/\[([^\]\r\n]+)\]/g)].map(match=>match[1])])]
  .filter(key=>key!=='preencher'&&key!=='não informado');
 const missingUnique=[...new Set(missing)];
 const histories=buildDistratoAccountingHistories({
  quadra:selected?.quadra,lote:selected?.lote,loteamento:selected?.loteamento||selected?.enterprise
 });
 // O usuário pode trabalhar com uma cópia local de cada texto, sem alterar
 // a fonte financeira do processo. Cada modelo/etapa tem seu próprio rascunho.
 const currentKey=(id:string)=>[selected?.id||'no-process',model,id].join(':');
 const manualMode=(id:string)=>Boolean(manualModes[currentKey(id)]);
 const effectiveText=(id:string,automatic:string)=>manualMode(id)?manualTexts[currentKey(id)]??'':automatic;
 const enableManual=(id:string,automatic:string)=>{
  const key=currentKey(id);
  setManualTexts(prev=>Object.hasOwn(prev,key)?prev:{...prev,[key]:automatic});
  setManualModes(prev=>({...prev,[key]:true}));
  setMessage('Modo manual ativado. Os dados do processo não serão alterados.');
  setSaveFeedback(null);
 };
 const disableManual=(id:string)=>{
  setManualModes(prev=>({...prev,[currentKey(id)]:false}));
  setMessage('Prévia automática restaurada. O rascunho manual permanece disponível nesta sessão.');
  setSaveFeedback(null);
 };
 const updateManual=(id:string,text:string)=>{
  setManualTexts(prev=>({...prev,[currentKey(id)]:text}));
  setSaveFeedback(null);
 };
 const outputAudit=auditCommentText(normalizeOfficial(effectiveText('comment',output)));
 const effectiveOutput=outputAudit.text;
 const effectiveHistories=histories.map(item=>{const audit=auditCommentText(effectiveText(item.id,item.text));return {...item,text:audit.text,audit};});
 const manualOutputValid=manualMode('comment');
 const unresolvedManualTokens=[...effectiveOutput.matchAll(/\[([^\]\r\n]+)\]/g)]
  .map(match=>match[1]).filter(key=>!/^(?:preencher|não informado)$/i.test(key));
 const complete=Boolean(selected&&!reasonMissing&&effectiveOutput.trim()&&
  (manualOutputValid?unresolvedManualTokens.length===0:missingUnique.length===0));
 const temporaryEntries=[{model:currentModel,content:effectiveOutput},...effectiveHistories.filter(item=>item.text.trim()).map(item=>({model:item.label,content:item.text}))];
 const saveComment=()=>{
  setSaveFeedback(null);
  if(!complete){
   setSaveFeedback({type:'error',message:manualMode('comment')?'Confira o texto manual e substitua os campos entre colchetes antes de registrar.':'Complete os dados no processo ou ative a edição manual do comentário.'});
   return;
  }
  if(!selected||!onSaveAllGeneratedComments){
   setSaveFeedback({type:'error',message:'Selecione um processo para registrar o comentário. Os históricos são opcionais.'});
   return;
  }
  const entries=[{model:currentModel,content:effectiveOutput},...effectiveHistories.filter(item=>item.text.trim()).map(item=>({model:item.label,content:item.text}))];
  try{
   const saved=onSaveAllGeneratedComments(selected.id,entries);
   if(saved)temporary.save(entries,'registro');
   setMessage('');
   setSaveFeedback(commentSaveFeedback(saved,selected.processNumber));
  }catch(error){
   setSaveFeedback({type:'error',message:'Falha ao registrar o comentário: '+(error instanceof Error?error.message:String(error))});
  }
 };
 const copy=async(text:string,label:string)=>{
  if(!selected||!text.trim()||(text===effectiveOutput&&!complete))return;
  try{await navigator.clipboard.writeText(text);setMessage(label+' copiado.');}
  catch{setMessage('Não foi possível copiar automaticamente.');}
 };
 const copyAll=async()=>{
  if(!complete)return;
  const text=[effectiveOutput,...effectiveHistories.map(item=>item.text).filter(Boolean)].join('\n\n');
  try{await navigator.clipboard.writeText(text);setMessage('Comentário e históricos copiados.');}
  catch{setMessage('Não foi possível copiar automaticamente.');}
 };
 return <div className="ft-comment-center space-y-2 pb-8">
  <header className="ft-comment-header rounded-lg border p-2 flex items-center justify-between gap-2"><div><h1 className="text-base font-extrabold">Central de Comentários</h1><p className="text-xs">Geração, conferência e edição dos modelos do FLOWTASK</p></div><label className="flex items-center gap-2 text-xs">Largura dos dados de origem (modelos individuais)<input type="range" min="22" max="38" value={Math.min(38,Math.max(22,sourceWidth))} onChange={e=>setSourceWidth(Number(e.target.value))}/></label></header>
  <section className="ft-comment-processbar rounded-lg border p-2 flex items-center gap-2">
    <label className="flex items-center gap-2 min-w-0 flex-1 text-xs font-bold">Processo (opcional)
      <SearchableSelect className="block w-full rounded border p-2 text-xs" value={taskId}
        onChange={event=>{setTaskId(event.target.value);setSaveFeedback(null);setMessage('');setCompare(false);}}>
        <option value="">Sem processo — preenchimento independente</option>
        {tasks.map(task=><option key={task.id} value={task.id}>{task.processNumber} — {task.clientName} — {task.quadra}/{task.lote} — {task.loteamento}</option>)}
      </SearchableSelect>
    </label>
    {selected&&onNavigateToProcess&&<button type="button" className="rounded border px-3 py-2 text-xs font-bold" onClick={()=>onNavigateToProcess(selected,'cliente')}>Abrir processo</button>}
  </section>
  <section className="ft-comment-library ft-comment-horizontal-library rounded-lg border p-2" aria-label="Biblioteca de modelos">
   <div className="flex flex-wrap items-center gap-2">
    <button type="button" aria-expanded={libraryOpen} aria-controls="ft-comment-model-picker" onClick={()=>setLibraryOpen(v=>!v)} className="flex flex-1 items-center gap-2 text-left min-w-0">
     <span className="text-xs font-extrabold">MODELO SELECIONADO</span>
     <span className="min-w-0 flex-1 break-words text-sm font-bold">{currentModel}</span>
     <ChevronDown size={16} aria-hidden="true" className={libraryOpen?'rotate-180':''}/>
    </button>
    <button type="button" aria-label={(favorites.includes(model)?'Remover favorito: ':'Favoritar: ')+currentModel} aria-pressed={favorites.includes(model)} onClick={()=>setFavorites(old=>old.includes(model)?old.filter(x=>x!==model):[...old,model])} className="rounded border px-2 py-1 text-amber-400"><Star size={15} fill={favorites.includes(model)?'currentColor':'none'}/></button>
   </div>
   <div id="ft-comment-model-picker" hidden={!libraryOpen} className="space-y-2">
    <div className="ft-comment-selector-top">
     <div className="ft-comment-categories" aria-label="Categorias de modelos">{groups.map(group=><button key={group.title} type="button" aria-pressed={activeCategory===group.title&&!normalizedSearch} onClick={()=>{setModelCategory(group.title);setModelSearch('');}} className="rounded-md border px-2 py-1.5 text-xs font-semibold">{group.title==='Favoritos'?'★ ':''}{group.title}</button>)}</div>
     <label className="flex min-w-0 items-center gap-1"><Search size={15} aria-hidden="true"/><input className="w-full min-w-0 rounded border p-2 text-xs" aria-label="Pesquisar modelos" placeholder="Pesquisar qualquer modelo..." value={modelSearch} onChange={e=>setModelSearch(e.target.value)}/></label>
    </div>
    <div className="ft-comment-model-grid">
     {visibleModels.map(([id,label])=><div className="ft-comment-model-row rounded border p-1" key={id}><button type="button" aria-pressed={model===id} onClick={()=>chooseModel(id)}>{label}</button><button type="button" aria-label={(favorites.includes(id)?'Remover favorito: ':'Favoritar: ')+label} aria-pressed={favorites.includes(id)} onClick={()=>setFavorites(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id])}>{favorites.includes(id)?'★':'☆'}</button></div>)}
    </div>
    {!visibleModels.length&&<p className="text-xs">Nenhum modelo encontrado.</p>}
   </div>
  </section>
  <div className="ft-comment-workspace" data-special={special} style={{'--ft-comment-source-width':Math.min(38,Math.max(22,sourceWidth))+'%'} as React.CSSProperties}>
   {special?<section className="ft-comment-special rounded-lg border p-2">{model==='advanced_filter'?<AdvancedFilterGenerator userId={userId}/>:
    model==='boleto_receita'?<BoletoReceitaRenamer task={selected} tasks={tasks} userId={userId} isAdmin={isAdmin}/>:
    model==='municipal_title_fee'?<MunicipalTitleFeeGenerator key={taskId||'sem-processo'} task={selected} tasks={tasks} userId={userId} isAdmin={isAdmin} baseReady={baseReady} onOpenTask={onNavigateToProcess?task=>onNavigateToProcess(task,'cliente'):undefined}
      onSaveAllGeneratedComments={onSaveAllGeneratedComments} onSaveMunicipalPaymentTexts={onSaveMunicipalPaymentTexts}/>:
    isStructuredCommentModel(model)?<StructuredFinancialCommentGenerator
      key={(selected?.id||'sem-processo')+':'+model}
      model={model} modelLabel={currentModel} userId={userId} task={selected}
      onSaveAllGeneratedComments={onSaveAllGeneratedComments}/>:null}</section>:
    <>
     <section className="ft-comment-source rounded-lg border p-2 space-y-2" aria-label="Dados de origem">
      <h2 className="text-xs font-extrabold">DADOS DE ORIGEM</h2>
     {selected?<div className="rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-sm text-indigo-950">
      <strong>{selected.category}</strong> · {selected.clientName} · {selected.enterprise||selected.loteamento||'Empreendimento não informado'}
      {calculatedRefund!==undefined&&<p className="mt-1 text-xs font-bold">Valor a restituir do Resumo financeiro: {onNavigateToProcess?<button type="button" onClick={()=>onNavigateToProcess(selected,'admin')} title="Abrir cálculo do provisionado" className="cursor-pointer rounded px-1 text-inherit no-underline hover:bg-indigo-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500">R$ {calculatedRefund.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})}</button>:<span>R$ {calculatedRefund.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})}</span>}</p>}
      <p className="mt-1 text-xs">No modo automático, parcelas e datas vêm do processo. No modo manual, você pode substituí-las somente no texto do comentário, sem alterar os cálculos ou registros do processo.</p>
      {onNavigateToProcess&&<button type="button" onClick={()=>onNavigateToProcess(selected,'maintenance')}
       className="mt-2 cursor-pointer rounded px-1 text-xs font-bold no-underline hover:bg-indigo-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500">Abrir manutenção de parcelas</button>}
     </div>:<p role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-900">Selecione um processo para vincular os comentários ao histórico. Depois, escolha edição automática ou manual.</p>}
     {selected&&!manualMode('comment')&&<ProcessSimulationFinancialEditor key={selected.id} task={selected} commentModel={model}
       canEdit={Boolean(onSaveFinancialSourceValue)}
       onSaveSourceValue={onSaveFinancialSourceValue}
       onAddSourceItem={onAddFinancialSourceItem}
       onNavigateToSource={onNavigateToProcess
         ?(task,tab)=>onNavigateToProcess(task,tab):undefined}
      />}
     {selected&&!manualMode('comment')&&financialWarnings.length>0&&<div role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-950">
      <strong>Conferência com o Resumo:</strong>{financialWarnings.map(item=><p key={item} className="mt-1">{item}</p>)}
     </div>}
     {selected&&!manualMode('comment')&&rendered.omitted.length>0&&<p role="status" className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs text-blue-950">
      Informações opcionais não cadastradas não impedem a geração: {rendered.omitted.join('; ')}. Não foram inventados vencimentos ou valores.
     </p>}
     {selected&&!manualMode('comment')&&missingUnique.length>0&&<section role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-3">
      <h2 className="text-sm font-bold text-amber-950">Dados pendentes no processo ({missingUnique.length})</h2>
      <div className="mt-2 grid gap-2 md:grid-cols-2">{missingUnique.map(key=>{
       const target=commentFieldOrigin(key);
       return <div key={key} className="flex items-center justify-between gap-2 rounded-lg border border-amber-200 bg-white p-2 text-xs">
        <strong className="min-w-0 break-words text-slate-900">{key}</strong>
        {onNavigateToProcess?<button type="button" onClick={()=>onNavigateToProcess(selected,target)}
          className="shrink-0 cursor-pointer rounded px-1 font-bold text-indigo-800 no-underline hover:bg-indigo-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500">{origin[target]}</button>:
          <span className="shrink-0 text-indigo-800">{origin[target]}</span>}
       </div>;
      })}</div>
     </section>}
     {reasonMissing&&selected&&<div role="alert" className="rounded border border-amber-400 p-2 text-xs font-bold">Motivo do cancelamento obrigatório. {onNavigateToProcess&&<button type="button" className="underline" onClick={()=>onNavigateToProcess(selected,'admin')}>Abrir Cancelamento ADM</button>}</div>}
     {selected&&<ImportedCommentAmounts key={selected.id} task={selected}/>}
     </section>
     <section className="ft-comment-editor rounded-lg border p-2 space-y-2" aria-label="Editor de comentários">
      <div className="ft-comment-toolbar"><strong className="text-xs">{currentModel}</strong><button type="button" aria-pressed={compare} onClick={()=>setCompare(v=>!v)}>Comparar versões</button><button type="button" aria-pressed={multi} onClick={()=>{setMulti(v=>!v);setShowHistory(true);}}>Visualização múltipla</button><button type="button" aria-pressed={showHistory} onClick={()=>setShowHistory(v=>!v)}>Históricos</button></div>
      <div className={multi&&showHistory?'ft-comment-multi':'ft-comment-single'}>
     <section aria-label="Edição manual do comentário" className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
       <h2 className="text-sm font-bold">{manualMode('comment')?'Comentário — edição manual':'Prévia automática do comentário'}</h2>
       {selected&&(manualMode('comment')
        ?<button type="button" onClick={()=>disableManual('comment')} className="rounded-lg border border-indigo-500 px-3 py-2 text-xs font-bold text-indigo-700">Usar dados do processo</button>
        :<button type="button" onClick={()=>enableManual('comment',output)} className="rounded-lg border border-indigo-500 px-3 py-2 text-xs font-bold text-indigo-700">Editar informações manualmente</button>)}
      </div>
      {manualMode('comment')&&selected?
       <textarea data-auto-comment-height="true" aria-label="Texto manual do comentário selecionado"
        value={effectiveText('comment',output)} onChange={event=>updateManual('comment',event.target.value)}
        rows={12} maxLength={30000} placeholder="Digite o comentário com valores, datas, parcelas e observações próprias, sem modificar o processo."
        className={`block min-h-40 w-full rounded-xl border border-indigo-300 bg-white p-4 font-mono text-sm leading-6 text-slate-950 ${model==='official'?'ft-official-comment-spacing':''}`}/>:
       <pre className={`min-h-32 whitespace-pre-wrap break-words rounded-xl bg-slate-900 p-5 font-mono text-xs leading-6 text-emerald-300 ${model==='official'?'ft-official-comment-spacing':''}`}>{selected?<ClickableFinancialText text={output} task={selected} onNavigate={onNavigateToProcess?tab=>onNavigateToProcess(selected,tab):undefined}/>: 'Selecione um processo para gerar o texto.'}</pre>}
      {manualMode('comment')&&selected&&<p className="text-xs font-semibold text-amber-800">Modo manual: o texto digitado prevalece na cópia e no salvamento. Não modifica valores, parcelas nem dados no processo. Confira as informações antes de utilizar.</p>}
     </section>
     {compare&&selected&&<div className="ft-comment-compare"><div><h3 className="text-xs font-bold">Versão automática</h3><pre className={model==='official'?'ft-official-comment-spacing':undefined}>{output}</pre></div><div><h3 className="text-xs font-bold">Versão atual</h3><pre className={model==='official'?'ft-official-comment-spacing':undefined}>{effectiveOutput}</pre></div></div>}
     {showHistory&&<section aria-label="Históricos contábeis do distrato" className="space-y-2">
      <h3 className="text-sm font-bold">Históricos contábeis — A pagar (36) e Pago (24)</h3>
      <p className="text-xs text-slate-500">Tokens [pgto_NumNF] e [pgto_NomeFornecedor] são referências do sistema contábil, não campos adicionais de cadastro neste gerador.</p>
      <div className="grid gap-3 lg:grid-cols-2">{effectiveHistories.map(item=><section key={item.id} data-preview-kind={item.id}
        className="ft-payment-comment-card min-w-0 space-y-2 rounded-xl p-4">
       <h4 className="ft-payment-comment-heading text-sm font-bold">{item.label}</h4>
       {manualMode(item.id)?
        <textarea data-auto-comment-height="true" aria-label={`Texto manual — ${item.label}`} value={item.text}
         onChange={event=>updateManual(item.id,event.target.value)}
         rows={6} maxLength={16000}
         className="block w-full rounded-lg border border-indigo-300 bg-white p-3 font-mono text-xs leading-6 text-slate-950"/>:
        <pre className="ft-payment-comment-preview min-h-24 whitespace-pre-wrap break-words rounded-lg border p-3 font-mono text-xs leading-6">{selected?item.text:''}</pre>}
       <div className="flex flex-wrap gap-2">
        <button type="button" disabled={!selected||!item.text.trim()} onClick={()=>void copy(item.text,item.label)}
         className="ft-payment-comment-copy rounded-lg px-3 py-2 text-xs font-bold disabled:opacity-40">Copiar histórico {item.id==='aPagar'?'A pagar':'Pago'}</button>
        {selected&&(manualMode(item.id)
         ?<button type="button" onClick={()=>disableManual(item.id)} className="rounded-lg border px-3 py-2 text-xs font-semibold">Usar histórico automático</button>
         :<button type="button" onClick={()=>enableManual(item.id,item.text)} className="rounded-lg border px-3 py-2 text-xs font-semibold">Editar histórico manualmente</button>)}
       </div>
      </section>)}</div>
     </section>}
     </div>
     <details className="rounded border p-2 text-xs"><summary className="cursor-pointer font-bold">Auditoria do comentário e históricos</summary><p>Repetições textuais consecutivas sem números são removidas da prévia, cópia e salvamento. Trechos semelhantes ou financeiros ficam preservados.</p><p>Comentário: {outputAudit.removed.length} repetição(ões) removida(s) · {outputAudit.similar.length} semelhança(s) para revisão.</p>{effectiveHistories.map(item=><p key={item.id}>{item.label}: {item.audit.removed.length} repetição(ões) removida(s) · {item.audit.similar.length} semelhança(s).</p>)}</details>
     <div className="ft-comment-actions flex flex-wrap gap-2">
      <button type="button" disabled={!complete} onClick={()=>void copyAll()} className="rounded border px-3 py-2 text-xs font-bold disabled:opacity-40">Copiar todos</button>
      <button type="button" disabled={!complete} onClick={()=>void copy(effectiveOutput,'Comentário')}
       className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-40">Copiar comentário</button>
      {selected&&<button type="button" disabled={!complete||!onSaveAllGeneratedComments}
       onClick={saveComment} className="rounded-lg border border-emerald-400 bg-emerald-800 px-4 py-2 text-sm font-bold text-white disabled:opacity-40">Salvar comentário e históricos preenchidos no processo</button>}
     </div>
     {message&&<p role="status" className="text-sm text-slate-600">{message}</p>}
     {selected&&<TemporaryCommentShelf key={selected.id+':'+model} shelf={temporary} entries={temporaryEntries}/>}
     <CommentSaveNotice feedback={saveFeedback} onClose={()=>setSaveFeedback(null)}/>
     <p className="text-xs text-slate-500">Os modelos oficiais continuam configuráveis em Configurações → Modelos de comentários. Edições feitas aqui são rascunhos locais do texto, separados por processo e modelo; valores financeiros do processo não são alterados. Textos já publicados permanecem no histórico.</p>
     </section></>}
  </div>
 </div>;
};
