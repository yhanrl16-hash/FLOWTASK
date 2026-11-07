import {AdvancedFilterGenerator} from './AdvancedFilterGenerator';
import {SearchableSelect} from './SearchableSelect';
import {MoneyHistoryInput} from './MoneyHistoryInput';
import React,{useEffect,useMemo,useState} from 'react';
import {MunicipalTitleFeeGenerator} from './MunicipalTitleFeeGenerator';
import {BoletoReceitaRenamer} from './BoletoReceitaRenamer';
import {CommentSaveNotice,commentSaveFeedback,type CommentSaveFeedback} from './CommentSaveNotice';
import {CommentManualFields} from './CommentManualFields';
import type {ProcessTask,InstallmentMaintenanceData} from '../types';
import {integerExtenso,moneyExtenso,parseBRL,describeInstallments} from '../utils/commentInstallments';
import {simulateInstallmentMaintenance} from '../utils/installmentMaintenance';
import {loadInstallmentMaintenance} from '../utils/loadInstallmentMaintenance';
import {finalCommentText} from '../utils/finalCommentText';
import {buildDistratoAccountingHistories} from '../utils/distratoAccountingHistories';
import {buildUnilateralIptuComment,formatCommentBRL,reconcileCommentAmount} from '../utils/financialCommentPreview';
import {VARIABLES,loadAdvancedSettings,renderConfiguredTemplate,configuredGeneratorTemplate} from '../services/advancedSettings';
import {GENERATOR_COMMENT_MODELS,generatorModelDefault} from '../utils/generatorCommentCatalog';
import {financialCommentValues} from '../utils/financialCommentTemplates';
import { useSessionDraftState,readSessionDraft,writeSessionDraft } from '../hooks/useSessionDraftState';
import {defaultMunicipalFeeValues} from '../utils/municipalTransferFee';

export const CommentGeneratorView:React.FC<{tasks:ProcessTask[];userId:string;isAdmin?:boolean;onSaveGeneratedComment?:(taskId:string,model:string,content:string)=>boolean;onSaveAllGeneratedComments?:(taskId:string,entries:ReadonlyArray<{model:string;content:string}>)=>boolean;onSaveInstallments?:(id:string,data:InstallmentMaintenanceData)=>void}>=({tasks,userId,isAdmin=false,onSaveGeneratedComment,onSaveAllGeneratedComments,onSaveInstallments})=>{
 const draftScope='comment-generator';
 const [taskId,setTaskId]=useSessionDraftState(userId,draftScope,'taskId','');
 const [model,setModel]=useSessionDraftState(userId,draftScope,'model','official');
 const models=[['advanced_filter','PARÂMETROS — CONSULTA DE FILTRO AVANÇADO'],['boleto_receita','RENOMEAÇÃO — BOLETO QD / LT / OBRA / RECEITA / VENC'],['official','Comentário oficial do processo'],['payment','Comentário de pagamento / tesouraria'],...GENERATOR_COMMENT_MODELS,['municipal_title_fee','PAGAMENTOS — COMENTÁRIO, HISTÓRICO E ARQUIVO']] as const;
 const kind=model==='payment'?'payment':'process';
 const [custom,setCustom]=useSessionDraftState(userId,draftScope,'custom','');
 const [message,setMessage]=useState('');
 const [saveFeedback,setSaveFeedback]=useState<CommentSaveFeedback|null>(null);
 const saveComment=()=>{
  setSaveFeedback(null);
  if(monetaryMismatch){
   setSaveFeedback({type:'error',message:'Corrija a diferença entre o valor total e a soma das parcelas antes de salvar.'});
   return;
  }
  if(!selected||!onSaveAllGeneratedComments||!output.trim()||accountingHistoryOutputs.some(item=>!item.text.trim())){
   setSaveFeedback({type:'error',message:'Selecione um processo com quadra, lote ou loteamento e confirme os três textos antes de salvar.'});
   return;
  }
  const name=models.find(([id])=>id===model)?.[1]||model;
  const entries=[
   {model:name,content:output},
   ...accountingHistoryOutputs.map(item=>({model:item.label,content:item.text}))
  ];
  try{
   // Todos os comentários são gravados juntos; nunca salvar parte do lote.
   const saved=onSaveAllGeneratedComments(selected.id,entries);
   setMessage('');
   setSaveFeedback(commentSaveFeedback(saved,selected.processNumber));
  }catch(error){
   setSaveFeedback({type:'error',message:'Falha ao registrar o comentário: '+(error instanceof Error?error.message:String(error))});
  }
 };
 const [templateMode,setTemplateMode]=useSessionDraftState(userId,draftScope,'templateMode',false);
 const [manual,setManual]=useSessionDraftState<Record<string,string>>(userId,draftScope,'manual',{});
 const [manualMode,setManualMode]=useSessionDraftState(userId,draftScope,'manualMode',false);
 const [drafts,setDrafts]=useSessionDraftState<Record<string,string>>(userId,draftScope,'drafts',{});
 const [confirmed,setConfirmed]=useSessionDraftState<Record<string,string>>(userId,draftScope,'confirmed',{});
 const [installmentCount,setInstallmentCount]=useSessionDraftState(userId,draftScope,'installmentCount',0);
 const [installments,setInstallments]=useSessionDraftState<{amount:string;due:string}[]>(userId,draftScope,'installments',[]);
 const [distributionTotal,setDistributionTotal]=useSessionDraftState(userId,draftScope,'distributionTotal','');
 const [calculationMode,setCalculationMode]=useSessionDraftState<'total'|'installment'>(userId,draftScope,'calculationMode','total');
 const [individualAmount,setIndividualAmount]=useSessionDraftState(userId,draftScope,'individualAmount','');
 const [maintenanceSaved,setMaintenanceSaved]=useState(false);
 const [dueDatesByTask,setDueDatesByTask]=useSessionDraftState<Record<string,string[]>>(userId,draftScope,'dueDatesByTask',{});
 const [fixedInstallments,setFixedInstallments]=useSessionDraftState<Record<number,number>>(userId,draftScope,'fixedInstallments',{});
 const [distributionMessage,setDistributionMessage]=useState('');
 const updateInstallment=(index:number,key:'amount'|'due',value:string)=>{
  setInstallments(prev=>prev.map((row,i)=>i===index?{...row,[key]:value}:row));
  if(key==='due'&&taskId)setDueDatesByTask(prev=>{
   const next=[...(prev[taskId]||[])];next[index]=value;return {...prev,[taskId]:next};
  });
 };
 const setCount=(value:number)=>{const count=Math.min(1000,Math.max(0,value));setInstallmentCount(count);setInstallments(prev=>Array.from({length:count},(_,i)=>prev[i]||{amount:'',due:''}));setFixedInstallments({});setDistributionMessage('');};
 const simulationTotal=calculationMode==='total'?distributionTotal:(()=>{
  const unit=parseBRL(individualAmount);
  return unit!==null&&installmentCount>0?String(Math.round(unit*100)*installmentCount/100):'';
 })();
 const distribution=useMemo(()=>{
  if(!simulationTotal.trim())return {result:null,error:''};
  const total=parseBRL(simulationTotal);
  if(total===null)return {result:null,error:'Informe um montante válido em reais.'};
  if(installmentCount<1)return {result:null,error:'Informe a quantidade de parcelas para distribuir o montante.'};
  try{return {result:simulateInstallmentMaintenance(total,installmentCount,fixedInstallments),error:''};}
  catch(error){return {result:null,error:error instanceof Error?error.message:'Não foi possível distribuir as parcelas.'};}
 },[simulationTotal,installmentCount,fixedInstallments]);
 const distributedRows=distribution.result?.rows||[];
 const effectiveInstallments=installments.map((row,index)=>distribution.result?.rows[index]
  ?{...row,amount:(distribution.result.rows[index].amountCents/100).toFixed(2).replace('.',',')}
  :row);
 const commitDistributedAmount=(index:number,value:string)=>{
  const amount=parseBRL(value);
  if(amount===null||!Number.isSafeInteger(Math.round(amount*100))){setDistributionMessage('Informe um valor monetário válido.');return false;}
  const next={...fixedInstallments,[index+1]:Math.round(amount*100)};
  try{simulateInstallmentMaintenance(parseBRL(simulationTotal)!,installmentCount,next);setFixedInstallments(next);setDistributionMessage('');return true;}
  catch(error){setDistributionMessage(error instanceof Error?error.message:'A soma das parcelas ultrapassa o montante.');return false;}
 };
 const updateManual=(key:string,value:string)=>setManual(prev=>({...prev,[key]:value}));
 const selected=tasks.find(t=>t.id===taskId);
 const maintenanceSignature=JSON.stringify(selected?.installmentMaintenance??null);
 useEffect(()=>{
  const saved=selected?.installmentMaintenance;
  try{
   const loaded=loadInstallmentMaintenance(saved);
   setDistributionTotal(loaded.amount);
   setInstallmentCount(Number(loaded.count)||0);
   setFixedInstallments(loaded.fixed);
   setCalculationMode('total');
   setIndividualAmount('');
   setInstallments(saved?simulateInstallmentMaintenance(saved.totalAmount,saved.count,loaded.fixed).rows.map(row=>({
    amount:(row.amountCents/100).toFixed(2).replace('.',','),due:dueDatesByTask[taskId]?.[row.number-1]||''
   })):[]);
   setDistributionMessage('');
  }catch{
   setDistributionTotal('');setInstallmentCount(0);setFixedInstallments({});setInstallments([]);
   setDistributionMessage('A manutenção salva está inválida. Confira os dados na aba Manutenção de Parcelas.');
  }
  setMaintenanceSaved(false);
 },[taskId,maintenanceSignature]);
 const [settings,setSettings]=useState(loadAdvancedSettings);
 useEffect(()=>{
  const reload=()=>setSettings(loadAdvancedSettings());
  window.addEventListener('flowtask-comment-templates-updated',reload);
  return ()=>window.removeEventListener('flowtask-comment-templates-updated',reload);
 },[]);
 const template=selected?settings.templates[selected.category]?.[kind]||'':'';
 const baseTemplate=model==='official'||model==='payment'?template:configuredGeneratorTemplate(model,generatorModelDefault(model),settings);

 const activeTemplate=custom.trim()||baseTemplate||'PROCESSO: [processNumber]\\nCLIENTE: [clientName]\\nTIPO: [category]\\nQUADRA: [quadra] LOTE: [lote]\\nLOTEAMENTO: [loteamento]';
 const fallback=selected?`PROCESSO: ${selected.processNumber}\\nCLIENTE: ${selected.clientName}\\nTIPO: ${selected.category}\\nQUADRA: ${selected.quadra||'-'} LOTE: ${selected.lote||'-'}\\nLOTEAMENTO: ${selected.loteamento||'-'}`:'';
 // Apply manually confirmed values BEFORE process interpolation so they can override stored data.
 const overrides:Record<string,string>={...(manualMode?manual:{}),...confirmed};
 const protectedKeys=new Map<string,string>();
 const withOverrides=activeTemplate.replace(/\[([^\]\r\n]+)\]/g,(token,key:string)=>{
  const name=key.trim();
  // Campos derivados nunca devem reutilizar um valor por extenso desatualizado.
  if(['VALOR TOTAL','VALOR POR EXTENSO','QUANTIDADE','QUANTIDADE POR EXTENSO','DESCRIÇÃO DAS PARCELAS'].includes(name))return token;
  const override=overrides[name]?.trim();
  if(!override)return token;
  const marker=`__FLOWTASK_MANUAL_${protectedKeys.size}__`;
  protectedKeys.set(marker,override);
  return marker;
 });
 const populated=selected?renderConfiguredTemplate(withOverrides,selected,settings):withOverrides;
 const rawOutput=(populated||fallback).replace(/\\\\n/g,'\\n');
 const missingKeys=Array.from(new Set([...rawOutput.matchAll(/\[([^\]\r\n]+)\]/g)].map(match=>match[1]).filter(key=>key!=='preencher'&&key!=='não informado')));
 const pendingFields=model==='unilateral_with'?['QUANTIDADE','QUANTIDADE POR EXTENSO','DESCRIÇÃO DAS PARCELAS','ANO/PERÍODO','PARCELAS DESTINADAS AO IPTU/TAXAS','PARCELAS DESTINADAS AO TITULAR']:[];

 const totalAmount=effectiveInstallments.length>0&&effectiveInstallments.every(r=>parseBRL(r.amount)!==null)
  ?Math.round(effectiveInstallments.reduce((sum,r)=>sum+Math.round((parseBRL(r.amount)||0)*100),0))/100:null;
 const financialValues=selected?financialCommentValues(selected):{};
 // O valor exibido e o extenso devem vir da mesma fonte, nunca de um rascunho antigo.
 const manuallyEnteredTotal=(manualMode?manual['VALOR TOTAL']?.trim():'')||confirmed['VALOR TOTAL']?.trim()||'';
 // O valor informado no processo substitui rascunhos de simulação anteriores.
 const currentProcessTotal=selected?financialValues['VALOR TOTAL']||'':'';
 const amountToDisplay=manuallyEnteredTotal||currentProcessTotal||(
  distribution.result?formatCommentBRL(distribution.result.totalCents/100)
  :totalAmount!==null?formatCommentBRL(totalAmount):'');
 const amountPair=reconcileCommentAmount(amountToDisplay,effectiveInstallments.map(row=>row.amount));
 const invalidDisplayedAmount=Boolean(manuallyEnteredTotal&&amountPair.amountCents===null);
 const monetaryMismatch=amountPair.mismatch||invalidDisplayedAmount;
 const numberValue=installmentCount>0?String(installmentCount):confirmed['QUANTIDADE']||manual['QUANTIDADE']||financialValues['QUANTIDADE']||'';
 const autoFields:Record<string,string>={};
 if(numberValue&&/^\d+$/.test(numberValue))autoFields['QUANTIDADE POR EXTENSO']=integerExtenso(Number(numberValue)).toUpperCase();
 if(installmentCount>0){autoFields['QUANTIDADE']=String(installmentCount);autoFields['DESCRIÇÃO DAS PARCELAS']=describeInstallments(effectiveInstallments);}
 effectiveInstallments.forEach((row,index)=>{
  const value=parseBRL(row.amount);
  if(value!==null){
   autoFields[`VALOR DA PARCELA ${index+1} POR EXTENSO`]=moneyExtenso(value).toUpperCase();
   autoFields[`VALOR DA PARCELA ${index+1}`]=formatCommentBRL(value);
  }
 });
 if(amountPair.amountCents!==null){
  autoFields['VALOR TOTAL']=formatCommentBRL(amountPair.amountCents/100);
  autoFields['VALOR POR EXTENSO']=amountPair.amountWords;
 }
 const filledOutput=Array.from(protectedKeys.entries()).reduce(
  (text,[marker,value])=>text.replaceAll(marker,value),
  rawOutput.replace(/\[([^\]\r\n]+)\]/g,(whole,key:string)=>
   autoFields[key]||confirmed[key]||(manualMode?manual[key]?.trim():'')||financialValues[key]||whole)
 );
 const plainText=filledOutput.replace(/\\n/g,'\n').replace(/\r\n/g,'\n');
 const isDefaultUnilateral=model==='unilateral_with'&&!custom.trim()&&baseTemplate===generatorModelDefault(model);
 const readValue=(key:string,alias?:string)=>
  autoFields[key]||confirmed[key]?.trim()||(manualMode?manual[key]?.trim():'')||
  (manualMode&&alias?manual[alias]?.trim():'')||financialValues[key]||'';
 const output=isDefaultUnilateral?buildUnilateralIptuComment({
  titular:readValue('NOME DO TITULAR','clientName'),
  quadra:readValue('QUADRA','quadra'),lote:readValue('LOTE','lote'),
  loteamento:readValue('LOTEAMENTO','loteamento'),
  valor:amountPair.amountCents===null?'':formatCommentBRL(amountPair.amountCents/100),
  valorExtenso:amountPair.amountWords,
  quantidade:readValue('QUANTIDADE'),quantidadeExtenso:readValue('QUANTIDADE POR EXTENSO'),
  parcelas:readValue('DESCRIÇÃO DAS PARCELAS'),anoPeriodo:readValue('ANO/PERÍODO'),
  parcelasIptu:readValue('PARCELAS DESTINADAS AO IPTU/TAXAS'),
  parcelasTitular:readValue('PARCELAS DESTINADAS AO TITULAR')
 }):finalCommentText(plainText,/\[(?:PGTO_NUMNF|PGTO_NOMEFORNECEDOR)\]/.test(plainText));
 const accountingHistoryOutputs=buildDistratoAccountingHistories({
  quadra:readValue('QUADRA','quadra')||selected?.quadra,
  lote:readValue('LOTE','lote')||selected?.lote,
  loteamento:readValue('LOTEAMENTO','loteamento')||selected?.loteamento,
 });
 const unresolvedFields=Array.from(new Set([...rawOutput.matchAll(/\[([^\]\r\n]+)\]/g)].map(match=>match[1])));
 const requiredFields=Array.from(new Set([...pendingFields,...missingKeys,...unresolvedFields])).filter(key=>
  !['QUANTIDADE','QUANTIDADE POR EXTENSO','DESCRIÇÃO DAS PARCELAS','VALOR POR EXTENSO'].includes(key)&&
  !autoFields[key]&&!financialValues[key]);
 const installmentMissing=Boolean(distribution.error)||effectiveInstallments.some(row=>Boolean(row.amount.trim())&&parseBRL(row.amount)===null);
 const pendingCount=requiredFields.filter(key=>unresolvedFields.includes(key)&&!confirmed[key]&&!manual[key]?.trim()).length+(installmentMissing?1:0);
 const confirmField=(key:string)=>{if(drafts[key]?.trim())setConfirmed(prev=>({...prev,[key]:drafts[key].trim()}));};
 const editableFields=model==='unilateral_with'
  ?VARIABLES.filter(field=>['clientName','quadra','lote','loteamento'].includes(field.key))
  :VARIABLES.filter(field=>activeTemplate.includes('['+field.key+']'));
 const insert=(key:string)=>setCustom(old=>old+`[${key}]`);
 return <div className="max-w-5xl space-y-5 pb-12">
  <header><h1 className="text-2xl font-bold text-slate-900">Gerador de Comentários</h1><p className="mt-1 text-sm text-slate-600">Crie comentários para processos e pagamentos usando os dados cadastrados. Nenhum comentário é gravado automaticamente no processo.</p></header>
  <section className="rounded-xl border bg-white p-5 space-y-4">
   <div className="grid gap-3 md:grid-cols-2">
    <label className="text-sm font-semibold">Processo<SearchableSelect className="mt-1 block w-full rounded-lg border p-2" value={taskId} onChange={e=>{
      const nextId=e.target.value;
      const chosen=tasks.find(task=>task.id===nextId);
      if(chosen){
       const scope='municipal-fee:'+chosen.id;
       const existing=readSessionDraft(userId,scope,'values',defaultMunicipalFeeValues(chosen));
       writeSessionDraft(userId,scope,'values',{...existing,fornecedor:chosen.clientName?.trim()||'',uf:''});
      }
      setTaskId(nextId);setCustom('');setTemplateMode(false);setDrafts({});setConfirmed({});setManual({});setSaveFeedback(null);
     }}><option value="">Selecione um processo</option>{tasks.map(t=><option key={t.id} value={t.id}>{t.processNumber} — {t.clientName}</option>)}</SearchableSelect></label>
    <label className="text-sm font-semibold">Modelo de comentário<SearchableSelect className="mt-1 block w-full rounded-lg border p-2" value={model} onChange={e=>{setModel(e.target.value);setCustom('');setTemplateMode(false);setDrafts({});setConfirmed({});setManual({});setSaveFeedback(null);}}>{models.map(([id,label])=><option key={id} value={id}>{label}</option>)}</SearchableSelect></label>
   </div>
   {model==='advanced_filter'?<AdvancedFilterGenerator userId={userId}/>:model==='boleto_receita'?<BoletoReceitaRenamer key={taskId||'sem-processo'} task={selected} tasks={tasks} userId={userId} isAdmin={isAdmin}/>:model==='municipal_title_fee'?<MunicipalTitleFeeGenerator key={taskId} task={selected} tasks={tasks} userId={userId} onSaveAllGeneratedComments={onSaveAllGeneratedComments}/>:<>
   <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={manualMode} onChange={e=>setManualMode(e.target.checked)}/>Digitar dados manualmente (inclusive sem selecionar processo)</label>
   {manualMode&&<div className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-4 space-y-3"><h3 className="font-semibold text-sm">Preenchimento manual</h3><p className="text-xs text-slate-600">Preencha somente os campos necessários ao modelo escolhido. Os valores digitados substituem os dados automáticos na prévia.</p><CommentManualFields fields={editableFields} values={manual} selectedLoteamento={selected?.loteamento} onChange={updateManual}/>
<button type="button" className="rounded border px-3 py-2 text-xs" onClick={()=>setManual({})}>Limpar dados digitados</button></div>}
   {selected&&<div className="rounded-lg bg-indigo-50 p-3 text-sm"><strong>{selected.category}</strong><p>{selected.clientName} · {selected.enterprise||selected.loteamento||'Empreendimento não informado'}</p></div>}
   <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={templateMode} onChange={e=>{setTemplateMode(e.target.checked);if(e.target.checked&&!custom)setCustom(baseTemplate);}}/>Personalizar texto e inserir variáveis</label>
   {templateMode&&<div className="space-y-3">
    <textarea className="min-h-36 w-full rounded-lg border p-3 font-mono text-sm" value={custom} onChange={e=>setCustom(e.target.value)} placeholder="Ex.: Processo [processNumber] referente ao cliente [clientName]"/>
    <div className="flex flex-wrap gap-2">{VARIABLES.map(v=><button key={v.key} type="button" onClick={()=>insert(v.key)} className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-1 text-xs text-indigo-700">+ {v.label}</button>)}</div>
   </div>}
   <section className="rounded-xl border border-indigo-200 bg-indigo-50 p-4 space-y-3">
    <h2 className="font-bold text-indigo-900">Parcelas e vencimentos</h2>
    <p className="text-xs text-slate-600">A mesma regra da Manutenção de Parcelas: informar valor total ou valor individual, fixar com Enter, redistribuir o restante e fechar exatamente em centavos. Vencimentos só aparecem no comentário quando informados.</p>
    <div className="flex flex-wrap gap-2" role="group" aria-label="Forma de cálculo das parcelas do comentário">
     <button type="button" aria-pressed={calculationMode==='installment'} onClick={()=>{setCalculationMode('installment');setFixedInstallments({});setDistributionMessage('');}} className={calculationMode==='installment'?'ft-navigation-tab rounded bg-indigo-700 px-3 py-2 text-xs text-white':'ft-navigation-tab rounded border border-slate-300 px-3 py-2 text-xs'}>Informar valor da parcela</button>
     <button type="button" aria-pressed={calculationMode==='total'} onClick={()=>{setCalculationMode('total');setFixedInstallments({});setDistributionMessage('');}} className={calculationMode==='total'?'ft-navigation-tab rounded bg-indigo-700 px-3 py-2 text-xs text-white':'ft-navigation-tab rounded border border-slate-300 px-3 py-2 text-xs'}>Informar valor total</button>
    </div>
    <div className="grid gap-3 sm:grid-cols-[180px_1fr_auto] sm:items-end">
     <label className="block text-sm font-semibold">Quantidade de parcelas
      <input type="number" min={0} max={1000} aria-label="Quantidade de parcelas do comentário" className="mt-1 block w-full rounded border border-slate-300 bg-white p-2 text-slate-900" value={installmentCount||''} onChange={e=>setCount(Number(e.target.value)||0)} placeholder="Ex.: 4"/>
     </label>
     {calculationMode==='total'?<label className="block text-sm font-semibold">Montante a distribuir (R$)
      <MoneyHistoryInput label="Montante para distribuir entre parcelas do comentário" userId={userId} scope={draftScope} fieldKey={taskId+':'+model+':montante'}
        placeholder="Ex.: 1.613,63" value={distributionTotal} onChange={value=>{setDistributionTotal(value);setFixedInstallments({});setDistributionMessage('');}}
        className="mt-1 w-full min-w-0 flex-1 rounded border border-slate-300 bg-white p-2 text-sm text-slate-900"/>
     </label>:<label className="block text-sm font-semibold">Valor individual da parcela (R$)
      <MoneyHistoryInput label="Valor individual para manutenção no comentário" userId={userId} scope={draftScope} fieldKey={taskId+':'+model+':unitario'}
        placeholder="Ex.: 769,91" value={individualAmount} onChange={value=>{setIndividualAmount(value);setFixedInstallments({});setDistributionMessage('');}}
        className="mt-1 w-full min-w-0 flex-1 rounded border border-slate-300 bg-white p-2 text-sm text-slate-900"/>
     </label>}
     <button type="button" disabled={!simulationTotal.trim()} onClick={()=>{setFixedInstallments({});setDistributionMessage('');}} className="rounded-lg border border-blue-400 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-900 disabled:opacity-40">Recalcular todas</button>
    </div>
    {distribution.error&&<p role="alert" className="rounded border border-red-300 bg-red-50 p-2 text-xs font-semibold text-red-800">{distribution.error}</p>}
    {distributionMessage&&<p role="alert" className="rounded border border-amber-300 bg-amber-50 p-2 text-xs font-semibold text-amber-900">{distributionMessage}</p>}
    <div className="grid gap-2">{effectiveInstallments.map((row,i)=><div key={i} className="grid grid-cols-1 gap-2 rounded border border-slate-400 bg-white p-3 sm:grid-cols-[90px_1fr_1fr] sm:items-end">
     <strong className="text-sm">PARC. {i+1}</strong>
     <label className="text-xs font-semibold">Valor (R$)
      {distribution.result
       ? <CommentDistributedInstallment key={i} number={i+1} amountCents={distributedRows[i].amountCents}
           userId={userId} scope={draftScope} fieldKey={taskId+':'+model+':parcela:'+(i+1)}
           onCommit={value=>commitDistributedAmount(i,value)}/>
       : <MoneyHistoryInput label={`Valor da parcela ${i+1} do comentário`} userId={userId} scope={draftScope}
           fieldKey={taskId+':'+model+':parcela:'+(i+1)} value={row.amount}
           onChange={value=>updateInstallment(i,'amount',value)} placeholder="769,91"
           className="mt-1 w-full min-w-0 flex-1 rounded border border-slate-300 bg-white p-2 text-sm text-slate-900"/>}
      {distributedRows[i]?.isFixed&&<button type="button" aria-label={`Liberar parcela ${i+1} do comentário`} className="mt-1 block text-xs font-semibold text-blue-700 underline" onClick={()=>{setFixedInstallments(prev=>{const next={...prev};delete next[i+1];return next;});setDistributionMessage('');}}>Liberar valor fixado</button>}
     </label>
     <label className="text-xs font-semibold">Vencimento
      <input className="mt-1 block w-full rounded border border-slate-300 bg-white p-2 text-sm text-slate-900" type="date" value={row.due} onChange={e=>updateInstallment(i,'due',e.target.value)}/>
     </label>
    </div>)}</div>
    {selected?.installmentMaintenance&&<p className="text-xs text-blue-900">Manutenção anteriormente salva neste processo carregada para edição.</p>}
    {selected&&onSaveInstallments&&<button type="button" disabled={!distribution.result||monetaryMismatch} onClick={()=>{
     if(!distribution.result)return;
     onSaveInstallments(selected.id,{totalAmount:distribution.result.totalCents/100,count:distribution.result.rows.length,fixedCents:{...fixedInstallments},rows:distribution.result.rows,updatedAt:new Date().toISOString()});
     setMaintenanceSaved(true);
    }} className="rounded bg-blue-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-40">Salvar manutenção no processo</button>}
    {maintenanceSaved&&<p role="status" className="text-xs text-emerald-800">Manutenção salva. A aba Manutenção de Parcelas utilizará os mesmos valores.</p>}
    {installmentCount>0&&<p className="text-xs text-indigo-900">{installmentCount} ({integerExtenso(installmentCount).toUpperCase()}) parcela(s). {totalAmount!==null?'Total: '+totalAmount.toLocaleString('pt-BR',{style:'currency',currency:'BRL'})+' ('+moneyExtenso(totalAmount).toUpperCase()+')':'Informe os valores para calcular o total por extenso.'}</p>}
    {distribution.result&&<p role="status" className="rounded-lg border border-emerald-400 bg-emerald-50 p-3 text-sm font-bold text-emerald-900">Total distribuído: {(distribution.result.sumCents/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})} · Diferença: {((distribution.result.totalCents-distribution.result.sumCents)/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})}</p>}
   </section>
   {invalidDisplayedAmount&&<p role="alert" className="rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm font-semibold text-rose-800">Valor total inválido. Informe um valor monetário válido.</p>}
   {selected&&currentProcessTotal&&<p className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs text-blue-900">Valor financeiro atual do processo: R$ {currentProcessTotal}. Se as parcelas estiverem diferentes, ajuste a manutenção antes de copiar ou salvar.</p>}
   {monetaryMismatch&&!invalidDisplayedAmount&&<p role="alert" className="rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm font-semibold text-rose-800">O valor exibido no comentário ({amountToDisplay}) não confere com a soma das parcelas ({amountPair.sumCents!==null?formatCommentBRL(amountPair.sumCents/100):'incompleta'}). Corrija antes de copiar ou salvar.</p>}
   {installmentMissing&&<p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">Preencha a quantidade, o valor e o vencimento de cada parcela para concluir o comentário.</p>}
   <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-3"><h3 className="font-semibold text-sm text-amber-900">Informações opcionais para complementar</h3><p className="text-xs text-slate-700">Preencha e confirme somente as informações que deseja incluir. Campos vazios são omitidos do comentário final.</p><div className="grid gap-3 md:grid-cols-2">{requiredFields.map(key=><label key={key} className="text-xs font-semibold text-slate-800">{VARIABLES.find(v=>v.key===key)?.label||key}<span className="mt-1 flex gap-1"><input className="min-w-0 flex-1 rounded border border-slate-300 bg-white p-2 text-sm" value={drafts[key]||''} onChange={e=>setDrafts(prev=>({...prev,[key]:e.target.value}))} placeholder={confirmed[key]||'Preencher'}/><button type="button" disabled={!drafts[key]?.trim()} onClick={()=>confirmField(key)} className="rounded bg-indigo-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-40">{confirmed[key]?'Atualizar':'Confirmar'}</button></span></label>)}</div></div>
   <div><h2 className="mb-2 font-semibold">Prévia do comentário</h2><pre className="min-h-32 whitespace-pre-wrap break-words rounded-xl bg-slate-900 p-5 font-mono text-xs leading-6 text-emerald-300">{output||'Selecione um processo ou digite os dados manualmente.'}</pre></div>
   <section aria-label="Históricos contábeis do distrato" className="space-y-3">
    <h3 className="text-sm font-bold">Históricos contábeis — A pagar (36) e Pago (24)</h3>
    <p className="text-xs text-slate-500">Ambos preservam [pgto_NumNF] e [pgto_NomeFornecedor] para o sistema contábil e são salvos com o comentário principal.</p>
    <div className="grid gap-3 lg:grid-cols-2">
     {accountingHistoryOutputs.map(item=><section key={item.id} data-preview-kind={item.id}
      aria-label={'Caixa de texto — '+item.label}
      className="ft-payment-comment-card min-w-0 space-y-2 rounded-xl p-4">
      <h4 className="ft-payment-comment-heading text-sm font-bold">{item.label}</h4>
      <pre aria-label={'Prévia do '+item.label} className="ft-payment-comment-preview min-h-24 whitespace-pre-wrap break-words rounded-lg border p-3 font-mono text-xs leading-6">{item.text||'Informe quadra, lote ou loteamento para gerar o histórico contábil.'}</pre>
      <button type="button" disabled={monetaryMismatch||!item.text.trim()}
       onClick={async()=>{
        if(monetaryMismatch){setMessage('Corrija a diferença de valores antes de copiar os históricos.');return;}
        try{await navigator.clipboard.writeText(item.text);setMessage(item.label+' copiado.');}
        catch{setMessage('Não foi possível copiar automaticamente. Selecione o texto da prévia.');}
       }}
       className="ft-payment-comment-copy rounded-lg px-3 py-2 text-xs font-bold disabled:opacity-40">Copiar histórico {item.id==='aPagar'?'A pagar':'Pago'}</button>
     </section>)}
    </div>
   </section>
   <div className="flex flex-wrap gap-2"><button type="button" onClick={async()=>{if(monetaryMismatch){setMessage('Corrija a diferença entre o valor e as parcelas antes de copiar.');return;}if(!output.trim()){setMessage('Ainda não há texto para copiar.');return;}try{await navigator.clipboard.writeText(output);setMessage('Comentário copiado.');}catch{setMessage('Não foi possível copiar automaticamente. Selecione o texto da prévia.');}}} className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Copiar comentário</button>{selected&&<button type="button" disabled={!output.trim()||!onSaveAllGeneratedComments||accountingHistoryOutputs.some(item=>!item.text.trim())||monetaryMismatch} onClick={saveComment} className="rounded-lg border border-emerald-400 bg-emerald-800 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">Salvar comentário e 2 históricos no processo</button>}<button type="button" onClick={()=>{setCustom('');setTemplateMode(false);setMessage('');}} className="rounded-lg border px-4 py-2 text-sm">Restaurar modelo</button></div>
   {message&&<p role="status" className="text-sm text-slate-600">{message}</p>}
   <CommentSaveNotice feedback={saveFeedback} onClose={()=>setSaveFeedback(null)}/>
   <p className="text-xs text-slate-500">Todos os padrões podem ser editados em Configurações → Modelos de comentários. Textos personalizados já salvos no processo não são sobrescritos. Esta ferramenta respeita os dados existentes e não altera cálculos, permissões ou registros.</p>
   </>}
  </section>
 </div>;
};

/** Draft updates while typing; only a valid committed amount fixes an installment. */
function CommentDistributedInstallment({number,amountCents,userId,scope,fieldKey,onCommit}:{number:number;amountCents:number;userId:string;scope:string;fieldKey:string;onCommit:(value:string)=>boolean}){
 const [draft,setDraft]=useState((amountCents/100).toFixed(2).replace('.',','));
 const [error,setError]=useState('');
 useEffect(()=>{setDraft((amountCents/100).toFixed(2).replace('.',','));setError('');},[amountCents]);
 const commit=()=>{
  if(onCommit(draft)){setError('');return;}
  setError('Valor não confirmado. Verifique o montante e as parcelas fixadas.');
  setDraft((amountCents/100).toFixed(2).replace('.',','));
 };
 return <span className="block">
  <MoneyHistoryInput label={`Valor da parcela ${number} do comentário`} userId={userId} scope={scope} fieldKey={fieldKey}
    value={draft} onChange={setDraft} onBlur={commit}
    className="mt-1 w-full min-w-0 flex-1 rounded border border-slate-300 bg-white p-2 text-sm text-slate-900"/>
  {error&&<span role="alert" className="block text-xs text-red-700">{error}</span>}
 </span>;
}
