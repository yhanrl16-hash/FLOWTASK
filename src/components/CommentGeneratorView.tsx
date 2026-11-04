import {AdvancedFilterGenerator} from './AdvancedFilterGenerator';
import {SearchableSelect} from './SearchableSelect';
import React,{useEffect,useMemo,useState} from 'react';
import {MunicipalTitleFeeGenerator} from './MunicipalTitleFeeGenerator';
import {CommentManualFields} from './CommentManualFields';
import type {ProcessTask} from '../types';
import {integerExtenso,moneyExtenso,parseBRL,describeInstallments} from '../utils/commentInstallments';
import {simulateInstallmentMaintenance} from '../utils/installmentMaintenance';
import {VARIABLES,loadAdvancedSettings,renderConfiguredTemplate} from '../services/advancedSettings';
import { useSessionDraftState,readSessionDraft,writeSessionDraft } from '../hooks/useSessionDraftState';
import {defaultMunicipalFeeValues} from '../utils/municipalTransferFee';

export const CommentGeneratorView:React.FC<{tasks:ProcessTask[];userId:string;onSaveGeneratedComment?:(taskId:string,model:string,content:string)=>boolean}>=({tasks,userId,onSaveGeneratedComment})=>{
 const draftScope='comment-generator';
 const [taskId,setTaskId]=useSessionDraftState(userId,draftScope,'taskId','');
 const [model,setModel]=useSessionDraftState(userId,draftScope,'model','official');
 const models=[['advanced_filter','PARÂMETROS — CONSULTA DE FILTRO AVANÇADO'],['official','Comentário oficial do processo'],['payment','Comentário de pagamento / tesouraria'],['taxes','IPTU/TAXAS – EMPRESA'],['taxes_history','HISTÓRICO CONTÁBIL – IPTU/TAXAS – EMPRESA'],['all_history','HISTÓRICO CONTÁBIL – TODOS OS DISTRATOS'],['unilateral_with','RESTITUIÇÃO UNILATERAL COM IPTU/TAXAS'],['unilateral_without','RESTITUIÇÃO UNILATERAL SEM IPTU/TAXAS'],['refund_without','RESTITUIÇÃO SEM IPTU'],['refund_with','RESTITUIÇÃO COM IPTU'],['amort_without','AMORTIZAÇÃO SEM IPTU'],['amort_with','AMORTIZAÇÃO COM IPTU'],['sentence_payment','SENTENÇA – PAGAMENTO JUDICIAL'],['sentence_history','SENTENÇA – HISTÓRICO CONTÁBIL'],['municipal_title_fee','PAGAMENTOS — COMENTÁRIO, HISTÓRICO E ARQUIVO']] as const;
 const kind=model==='payment'?'payment':'process';
 const [custom,setCustom]=useSessionDraftState(userId,draftScope,'custom','');
 const [message,setMessage]=useState('');
 const saveComment=()=>{
  if(!selected||!onSaveGeneratedComment||!output.trim()){setMessage('Selecione um processo e preencha o texto para salvar.');return;}
  const name=models.find(([id])=>id===model)?.[1]||model;
  const saved=onSaveGeneratedComment(selected.id,name,output);
  setMessage(saved?`Comentário salvo no histórico do processo ${selected.processNumber}.`:'Não foi possível salvar o comentário. Confira suas permissões.');
 };
 const [templateMode,setTemplateMode]=useSessionDraftState(userId,draftScope,'templateMode',false);
 const [manual,setManual]=useSessionDraftState<Record<string,string>>(userId,draftScope,'manual',{});
 const [manualMode,setManualMode]=useSessionDraftState(userId,draftScope,'manualMode',false);
 const [drafts,setDrafts]=useSessionDraftState<Record<string,string>>(userId,draftScope,'drafts',{});
 const [confirmed,setConfirmed]=useSessionDraftState<Record<string,string>>(userId,draftScope,'confirmed',{});
 const [installmentCount,setInstallmentCount]=useSessionDraftState(userId,draftScope,'installmentCount',0);
 const [installments,setInstallments]=useSessionDraftState<{amount:string;due:string}[]>(userId,draftScope,'installments',[]);
 const [distributionTotal,setDistributionTotal]=useSessionDraftState(userId,draftScope,'distributionTotal','');
 const [fixedInstallments,setFixedInstallments]=useSessionDraftState<Record<number,number>>(userId,draftScope,'fixedInstallments',{});
 const [distributionMessage,setDistributionMessage]=useState('');
 const updateInstallment=(index:number,key:'amount'|'due',value:string)=>setInstallments(prev=>prev.map((row,i)=>i===index?{...row,[key]:value}:row));
 const setCount=(value:number)=>{const count=Math.min(120,Math.max(0,value));setInstallmentCount(count);setInstallments(prev=>Array.from({length:count},(_,i)=>prev[i]||{amount:'',due:''}));setFixedInstallments({});setDistributionMessage('');};
 const distribution=useMemo(()=>{
  if(!distributionTotal.trim())return {result:null,error:''};
  const total=parseBRL(distributionTotal);
  if(total===null)return {result:null,error:'Informe um montante válido em reais.'};
  if(installmentCount<1)return {result:null,error:'Informe a quantidade de parcelas para distribuir o montante.'};
  try{return {result:simulateInstallmentMaintenance(total,installmentCount,fixedInstallments),error:''};}
  catch(error){return {result:null,error:error instanceof Error?error.message:'Não foi possível distribuir as parcelas.'};}
 },[distributionTotal,installmentCount,fixedInstallments]);
 const distributedRows=distribution.result?.rows||[];
 const effectiveInstallments=installments.map((row,index)=>distribution.result?.rows[index]
  ?{...row,amount:(distribution.result.rows[index].amountCents/100).toFixed(2).replace('.',',')}
  :row);
 const commitDistributedAmount=(index:number,value:string)=>{
  const amount=parseBRL(value);
  if(amount===null||!Number.isSafeInteger(Math.round(amount*100))){setDistributionMessage('Informe um valor monetário válido.');return false;}
  const next={...fixedInstallments,[index+1]:Math.round(amount*100)};
  try{simulateInstallmentMaintenance(parseBRL(distributionTotal)!,installmentCount,next);setFixedInstallments(next);setDistributionMessage('');return true;}
  catch(error){setDistributionMessage(error instanceof Error?error.message:'A soma das parcelas ultrapassa o montante.');return false;}
 };
 const updateManual=(key:string,value:string)=>setManual(prev=>({...prev,[key]:value}));
 const selected=tasks.find(t=>t.id===taskId);
 const settings=useMemo(()=>loadAdvancedSettings(),[taskId,kind]);
 const template=selected?settings.templates[selected.category]?.[kind]||'':'';
 const modelDrafts:Record<string,string>={taxes:'IPTU/TAXAS – EMPRESA\\nPROCESSO: [processNumber]\\nCLIENTE: [clientName]\\nLOTEAMENTO: [loteamento]\\nQUADRA: [quadra] LOTE: [lote]\\nIPTU ANUAL: [adminCancellationData.iptuBaseValue]\\nIPTU PROPORCIONAL: [adminCancellationData.iptuPendingAmount]',taxes_history:'HISTÓRICO CONTÁBIL – IPTU/TAXAS – EMPRESA\\nPROCESSO: [processNumber]\\nCLIENTE: [clientName]\\nIPTU PROPORCIONAL: [adminCancellationData.iptuPendingAmount]',all_history:'HISTÓRICO CONTÁBIL – TODOS OS DISTRATOS\\nPROCESSO: [processNumber]\\nCLIENTE: [clientName]\\nTIPO: [category]',unilateral_with:'RESTITUIÇÃO UNILATERAL COM IPTU/TAXAS\\nPROCESSO: [processNumber]\\nCLIENTE: [clientName]\\nPRINCIPAL PAGO: [distratoData.paidPrincipalAmount]\\nIPTU: [adminCancellationData.iptuPendingAmount]',unilateral_without:'RESTITUIÇÃO UNILATERAL SEM IPTU/TAXAS\\nPROCESSO: [processNumber]\\nCLIENTE: [clientName]\\nPRINCIPAL PAGO: [distratoData.paidPrincipalAmount]',refund_without:'RESTITUIÇÃO SEM IPTU\\nPROCESSO: [processNumber]\\nCLIENTE: [clientName]\\nPRINCIPAL PAGO: [distratoData.paidPrincipalAmount]',refund_with:'RESTITUIÇÃO COM IPTU\\nPROCESSO: [processNumber]\\nCLIENTE: [clientName]\\nIPTU: [adminCancellationData.iptuPendingAmount]',amort_without:'AMORTIZAÇÃO SEM IPTU\\nPROCESSO: [processNumber]\\nCLIENTE: [clientName]',amort_with:'AMORTIZAÇÃO COM IPTU\\nPROCESSO: [processNumber]\\nCLIENTE: [clientName]\\nIPTU: [adminCancellationData.iptuPendingAmount]',sentence_payment:'SENTENÇA – PAGAMENTO JUDICIAL\\nPROCESSO: [processNumber]\\nCLIENTE: [clientName]\\nVALOR DO ACORDO: [agreementData.agreementAmount]',sentence_history:'SENTENÇA – HISTÓRICO CONTÁBIL\\nPROCESSO: [processNumber]\\nCLIENTE: [clientName]'};
 const baseTemplate=model==='official'||model==='payment'?template:modelDrafts[model]||'';
 const specialTemplate=model==='unilateral_with'?`PGTO DE [clientName], REF. DISTRATO DE VENDA CANCELADA, QUADRA [quadra], LOTE [lote], LOTEAMENTO [loteamento], NO VALOR DE R$ [distratoData.paidPrincipalAmount] ([VALOR POR EXTENSO]), EM [QUANTIDADE] ([QUANTIDADE POR EXTENSO]) PARCELA(S), COM OS SEGUINTES VENCIMENTOS: [DESCRIÇÃO DAS PARCELAS]. REF. IPTU/TAXAS DO(S) ANO(S) [ANO/PERÍODO], CORRESPONDENTE(S) À(S) PARCELA(S) [PARCELAS DESTINADAS AO IPTU/TAXAS]. A RESTITUIÇÃO DAS DEMAIS PARCELAS, [PARCELAS DESTINADAS AO TITULAR], SERÁ EFETUADA APÓS SOLICITAÇÃO DO CLIENTE.`:'';
 const activeTemplate=custom.trim()||specialTemplate||baseTemplate||'PROCESSO: [processNumber]\\nCLIENTE: [clientName]\\nTIPO: [category]\\nQUADRA: [quadra] LOTE: [lote]\\nLOTEAMENTO: [loteamento]';
 const fallback=selected?`PROCESSO: ${selected.processNumber}\\nCLIENTE: ${selected.clientName}\\nTIPO: ${selected.category}\\nQUADRA: ${selected.quadra||'-'} LOTE: ${selected.lote||'-'}\\nLOTEAMENTO: ${selected.loteamento||'-'}`:'';
 // Apply manually confirmed values BEFORE process interpolation so they can override stored data.
 const overrides:Record<string,string>={...manual,...confirmed};
 const protectedKeys=new Map<string,string>();
 const withOverrides=activeTemplate.replace(/\[([^\]\r\n]+)\]/g,(token,key:string)=>{
  const override=overrides[key.trim()]?.trim();
  if(!override)return token;
  const marker=`__FLOWTASK_MANUAL_${protectedKeys.size}__`;
  protectedKeys.set(marker,override);
  return marker;
 });
 const populated=selected?renderConfiguredTemplate(withOverrides,selected,settings):withOverrides;
 const rawOutput=(populated||fallback).replace(/\\\\n/g,'\\n');
 const missingKeys=Array.from(new Set([...rawOutput.matchAll(/\[([^\]\r\n]+)\]/g)].map(match=>match[1]).filter(key=>key!=='preencher'&&key!=='não informado')));
 const pendingFields=model==='unilateral_with'?['QUANTIDADE','QUANTIDADE POR EXTENSO','DESCRIÇÃO DAS PARCELAS','ANO/PERÍODO','PARCELAS DESTINADAS AO IPTU/TAXAS','PARCELAS DESTINADAS AO TITULAR']:[];

 const totalAmount=effectiveInstallments.length>0&&effectiveInstallments.every(r=>parseBRL(r.amount)!==null)?Math.round(effectiveInstallments.reduce((sum,r)=>sum+Math.round((parseBRL(r.amount)||0)*100),0))/100:null;
 const numberValue=installmentCount>0?String(installmentCount):confirmed['QUANTIDADE']||manual['QUANTIDADE']||'';
 const autoFields:Record<string,string>={};
 if(numberValue&&/^\d+$/.test(numberValue))autoFields['QUANTIDADE POR EXTENSO']=integerExtenso(Number(numberValue)).toUpperCase();
 if(installmentCount>0){autoFields['QUANTIDADE']=String(installmentCount);autoFields['DESCRIÇÃO DAS PARCELAS']=describeInstallments(effectiveInstallments);}
 effectiveInstallments.forEach((row,index)=>{const value=parseBRL(row.amount);if(value!==null){autoFields[`VALOR DA PARCELA ${index+1} POR EXTENSO`]=moneyExtenso(value).toUpperCase();autoFields[`VALOR DA PARCELA ${index+1}`]=value.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});}});
 const amountSource=manual['distratoData.paidPrincipalAmount']||confirmed['distratoData.paidPrincipalAmount']||String(selected?.distratoData?.paidPrincipalAmount||'');
 const amount=(distribution.result ? distribution.result.totalCents/100 : totalAmount)??parseBRL(amountSource);
 if(amount!==null){autoFields['VALOR POR EXTENSO']=moneyExtenso(amount).toUpperCase();if(totalAmount!==null)autoFields['distratoData.paidPrincipalAmount']=totalAmount.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});}
 const filledOutput=Array.from(protectedKeys.entries()).reduce((text,[marker,value])=>text.replaceAll(marker,value),rawOutput.replace(/\[([^\]\r\n]+)\]/g,(whole,key:string)=>autoFields[key]||confirmed[key]||manual[key]?.trim()||whole));
 // Preserve o modelo integral, inclusive os marcadores sem dados, para preenchimento posterior.
 const output=filledOutput.replace(/\\\\n/g,'\n').replace(/\\r\\n/g,'\n');
 const unresolvedFields=Array.from(new Set([...output.matchAll(/\[([^\]\r\n]+)\]/g)].map(match=>match[1])));
 const requiredFields=Array.from(new Set([...pendingFields,...missingKeys,...unresolvedFields])).filter(key=>!['QUANTIDADE','QUANTIDADE POR EXTENSO','DESCRIÇÃO DAS PARCELAS','VALOR POR EXTENSO'].includes(key));
 const installmentMissing=model==='unilateral_with'&&(Boolean(distribution.error)||effectiveInstallments.some(row=>Boolean(row.amount.trim())&&parseBRL(row.amount)===null));
 const pendingCount=requiredFields.filter(key=>unresolvedFields.includes(key)&&!confirmed[key]&&!manual[key]?.trim()).length+(installmentMissing?1:0);
 const confirmField=(key:string)=>{if(drafts[key]?.trim())setConfirmed(prev=>({...prev,[key]:drafts[key].trim()}));};
 const editableFields=[...VARIABLES,{key:'notes',label:'Observações adicionais'}];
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
      setTaskId(nextId);setCustom('');setTemplateMode(false);setDrafts({});setConfirmed({});
     }}><option value="">Selecione um processo</option>{tasks.map(t=><option key={t.id} value={t.id}>{t.processNumber} — {t.clientName}</option>)}</SearchableSelect></label>
    <label className="text-sm font-semibold">Modelo de comentário<SearchableSelect className="mt-1 block w-full rounded-lg border p-2" value={model} onChange={e=>{setModel(e.target.value);setCustom('');setTemplateMode(false);setDrafts({});setConfirmed({});}}>{models.map(([id,label])=><option key={id} value={id}>{label}</option>)}</SearchableSelect></label>
   </div>
   {model==='advanced_filter'?<AdvancedFilterGenerator userId={userId}/>:model==='municipal_title_fee'?<MunicipalTitleFeeGenerator key={taskId} task={selected} userId={userId} onSaveGeneratedComment={onSaveGeneratedComment}/>:<>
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
    <p className="text-xs text-slate-600">Informe o montante para distribuir igualmente entre as parcelas. Ao editar um valor, confirme com Enter ou ao sair do campo: essa parcela fica fixada e o saldo é redistribuído automaticamente entre as demais, até fechar exatamente o total.</p>
    <div className="grid gap-3 sm:grid-cols-[180px_1fr_auto] sm:items-end">
     <label className="block text-sm font-semibold">Quantidade de parcelas
      <input type="number" min={0} max={120} aria-label="Quantidade de parcelas do comentário" className="mt-1 block w-full rounded border border-slate-300 bg-white p-2 text-slate-900" value={installmentCount||''} onChange={e=>setCount(Number(e.target.value)||0)} placeholder="Ex.: 4"/>
     </label>
     <label className="block text-sm font-semibold">Montante a distribuir (R$)
      <input aria-label="Montante para distribuir entre parcelas do comentário" inputMode="decimal" placeholder="Ex.: 1.613,63" value={distributionTotal} onChange={e=>{setDistributionTotal(e.target.value);setFixedInstallments({});setDistributionMessage('');}} className="mt-1 block w-full rounded border border-slate-300 bg-white p-2 text-slate-900"/>
     </label>
     <button type="button" disabled={!distributionTotal.trim()} onClick={()=>{setFixedInstallments({});setDistributionMessage('');}} className="rounded-lg border border-blue-400 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-900 disabled:opacity-40">Recalcular todas</button>
    </div>
    {distribution.error&&<p role="alert" className="rounded border border-red-300 bg-red-50 p-2 text-xs font-semibold text-red-800">{distribution.error}</p>}
    {distributionMessage&&<p role="alert" className="rounded border border-amber-300 bg-amber-50 p-2 text-xs font-semibold text-amber-900">{distributionMessage}</p>}
    <div className="grid gap-2">{effectiveInstallments.map((row,i)=><div key={i} className="grid grid-cols-1 gap-2 rounded border border-slate-400 bg-white p-3 sm:grid-cols-[90px_1fr_1fr] sm:items-end">
     <strong className="text-sm">PARC. {i+1}</strong>
     <label className="text-xs font-semibold">Valor (R$)
      {distribution.result
       ? <CommentDistributedInstallment key={i} number={i+1} amountCents={distributedRows[i].amountCents} onCommit={value=>commitDistributedAmount(i,value)}/>
       : <input aria-label={`Valor da parcela ${i+1} do comentário`} className="mt-1 block w-full rounded border border-slate-300 bg-white p-2 text-sm text-slate-900" inputMode="decimal" value={row.amount} onChange={e=>updateInstallment(i,'amount',e.target.value)} placeholder="769,91"/>}
      {distributedRows[i]?.isFixed&&<button type="button" aria-label={`Liberar parcela ${i+1} do comentário`} className="mt-1 block text-xs font-semibold text-blue-700 underline" onClick={()=>{setFixedInstallments(prev=>{const next={...prev};delete next[i+1];return next;});setDistributionMessage('');}}>Liberar valor fixado</button>}
     </label>
     <label className="text-xs font-semibold">Vencimento
      <input className="mt-1 block w-full rounded border border-slate-300 bg-white p-2 text-sm text-slate-900" type="date" value={row.due} onChange={e=>updateInstallment(i,'due',e.target.value)}/>
     </label>
    </div>)}</div>
    {installmentCount>0&&<p className="text-xs text-indigo-900">{installmentCount} ({integerExtenso(installmentCount).toUpperCase()}) parcela(s). {totalAmount!==null?'Total: '+totalAmount.toLocaleString('pt-BR',{style:'currency',currency:'BRL'})+' ('+moneyExtenso(totalAmount).toUpperCase()+')':'Informe os valores para calcular o total por extenso.'}</p>}
    {distribution.result&&<p role="status" className="rounded-lg border border-emerald-400 bg-emerald-50 p-3 text-sm font-bold text-emerald-900">Total distribuído: {(distribution.result.sumCents/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})} · Diferença: {((distribution.result.totalCents-distribution.result.sumCents)/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})}</p>}
   </section>
   {installmentMissing&&<p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">Preencha a quantidade, o valor e o vencimento de cada parcela para concluir o comentário.</p>}
   <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-3"><h3 className="font-semibold text-sm text-amber-900">Informações opcionais para complementar</h3><p className="text-xs text-slate-700">Preencha e confirme somente as informações que deseja incluir. Campos vazios são omitidos do comentário final.</p><div className="grid gap-3 md:grid-cols-2">{requiredFields.map(key=><label key={key} className="text-xs font-semibold text-slate-800">{VARIABLES.find(v=>v.key===key)?.label||key}<span className="mt-1 flex gap-1"><input className="min-w-0 flex-1 rounded border border-slate-300 bg-white p-2 text-sm" value={drafts[key]||''} onChange={e=>setDrafts(prev=>({...prev,[key]:e.target.value}))} placeholder={confirmed[key]||'Preencher'}/><button type="button" disabled={!drafts[key]?.trim()} onClick={()=>confirmField(key)} className="rounded bg-indigo-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-40">{confirmed[key]?'Atualizar':'Confirmar'}</button></span></label>)}</div></div>
   <div><h2 className="mb-2 font-semibold">Prévia do comentário</h2><pre className="min-h-32 whitespace-pre-wrap break-words rounded-xl bg-slate-900 p-5 font-mono text-xs leading-6 text-emerald-300">{output||'Selecione um processo ou digite os dados manualmente.'}</pre></div>
   <div className="flex flex-wrap gap-2"><button type="button" onClick={async()=>{if(!output.trim()){setMessage('Ainda não há texto para copiar.');return;}try{await navigator.clipboard.writeText(output);setMessage('Comentário copiado.');}catch{setMessage('Não foi possível copiar automaticamente. Selecione o texto da prévia.');}}} className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Copiar comentário</button>{selected&&<button type="button" disabled={!output.trim()||!onSaveGeneratedComment} onClick={saveComment} className="rounded-lg border border-emerald-400 bg-emerald-800 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">Salvar comentário no processo</button>}<button type="button" onClick={()=>{setCustom('');setTemplateMode(false);setMessage('');}} className="rounded-lg border px-4 py-2 text-sm">Restaurar modelo</button></div>
   {message&&<p role="status" className="text-sm text-slate-600">{message}</p>}
   <p className="text-xs text-slate-500">Os modelos de processo e pagamento são configurados em Configurações gerais. Os demais são rascunhos editáveis e devem ser conferidos antes de uso. Esta ferramenta respeita os dados existentes e não altera cálculos, permissões ou registros.</p>
   </>}
  </section>
 </div>;
};

/** Draft updates while typing; only a valid committed amount fixes an installment. */
function CommentDistributedInstallment({number,amountCents,onCommit}:{number:number;amountCents:number;onCommit:(value:string)=>boolean}){
 const [draft,setDraft]=useState((amountCents/100).toFixed(2).replace('.',','));
 const [error,setError]=useState('');
 useEffect(()=>{setDraft((amountCents/100).toFixed(2).replace('.',','));setError('');},[amountCents]);
 const commit=()=>{
  if(onCommit(draft)){setError('');return;}
  setError('Valor não confirmado. Verifique o montante e as parcelas fixadas.');
  setDraft((amountCents/100).toFixed(2).replace('.',','));
 };
 return <span className="block">
  <input aria-label={`Valor da parcela ${number} do comentário`} inputMode="decimal" value={draft} onChange={event=>setDraft(event.target.value)} onBlur={commit} onKeyDown={event=>{if(event.key==='Enter'){event.preventDefault();event.currentTarget.blur();}}} className="mt-1 block w-full rounded border border-slate-300 bg-white p-2 text-sm text-slate-900"/>
  {error&&<span role="alert" className="block text-xs text-red-700">{error}</span>}
 </span>;
}
