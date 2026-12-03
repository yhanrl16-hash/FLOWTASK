import {CheckCircle2,AlertCircle,ChevronDown,Settings2} from 'lucide-react';
import {BoletoReceitaTemplateSettings} from './BoletoReceitaTemplateSettings';
import {SearchableSelect} from './SearchableSelect';
import {MoneyHistoryInput} from './MoneyHistoryInput';
import {BOLETO_RECEITA_SETTINGS_EVENT,loadBoletoReceitaSettings} from '../utils/boletoReceitaSettings';
import {boletoYearsFromPeriod,buildPaymentBoletoName,emptyPaymentBoletoFields,paymentBoletoAttempted,type PaymentBoletoFields} from '../utils/paymentBoletoName';
import {CommentSupplierSelect} from './CommentSupplierSelect';
import {CommentSaveNotice,type CommentSaveFeedback} from './CommentSaveNotice';
import {addCommentSupplier,commentSupplierOptions,loadCommentSuppliers,saveCommentSuppliers} from '../utils/commentSuppliers';
import React,{useEffect,useId,useMemo,useState} from 'react';
import {insertSharedPaymentObservation,buildTaxControlRename} from '../utils/paymentModelManualTexts';
import {loadAdvancedSettings} from '../services/advancedSettings';
import { useSessionDraftState } from '../hooks/useSessionDraftState';
import {LoteamentoSelect} from './LoteamentoSelect';
import {useFormCatalog} from './ConfiguredProcessFields';
import {canonicalMunicipalLoteamento,municipalityForSupplier,municipalityLoteamentos,validMunicipalLoteamento} from '../utils/municipalLoteamentos';
import type {ProcessTask} from '../types';
import {titularSemValoresAReceber} from '../utils/iptuNoRefundComment';
import {
 buildMunicipalFeeOutputs, defaultMunicipalFeeValues, MUNICIPAL_FEE_FIELDS, DESCRICAO_INSUMO_OPTIONS,
} from '../utils/municipalTransferFee';
import type {MunicipalFeeField} from '../utils/municipalTransferFee';


/**
 * The municipal transfer-fee model provides four independent outputs with
 * shared, editable variables. Does not persist or execute actual payments.
 */
export function MunicipalTitleFeeGenerator({task,tasks=[],userId,isAdmin=false,onSaveAllGeneratedComments}:{task?:ProcessTask;tasks?:ProcessTask[];userId:string;isAdmin?:boolean;onSaveAllGeneratedComments?:(taskId:string,entries:ReadonlyArray<{model:string;content:string}>)=>boolean}){
 const [values,setValues]=useSessionDraftState(userId,`municipal-fee:${task?.id||'manual'}`,'values',()=>defaultMunicipalFeeValues(task));
 const [boletoFields,setBoletoFields]=useSessionDraftState<PaymentBoletoFields>(userId,`municipal-fee:${task?.id||'manual'}`,'boletoFields',emptyPaymentBoletoFields);
 const [boletoSettings,setBoletoSettings]=useState(loadBoletoReceitaSettings);
 const [extraIptuModel,setExtraIptuModel]=useSessionDraftState(userId,`municipal-fee:${task?.id||'manual'}`,'include-iptu-nonrecoverable',false);
 // Rascunhos anteriores continuam acessíveis ao iniciar a OBS compartilhada.
 const [legacyModelNotes]=useSessionDraftState<Record<string,string>>(userId,`municipal-fee:${task?.id||'manual'}`,'manual-model-notes',{});
 const [sharedObservation,setSharedObservation]=useSessionDraftState(userId,`municipal-fee:${task?.id||'manual'}`,'shared-observation',
  ()=>[...new Set(Object.values(legacyModelNotes).map(text=>text.trim()).filter(Boolean))].join(' | '));
 const [taxControlComplement,setTaxControlComplement]=useSessionDraftState(userId,`municipal-fee:${task?.id||'manual'}`,'tax-control-complement','');
 const [taxControlCustomName,setTaxControlCustomName]=useSessionDraftState(userId,`municipal-fee:${task?.id||'manual'}`,'tax-control-custom-name','');

 const panelId=useId();
 const [parametersOpen,setParametersOpen]=useState(true);
 const [settingsOpen,setSettingsOpen]=useState(false);
 const [expandedResult,setExpandedResult]=useState<string|null>('boleto');
 const toggleResult=(id:string)=>setExpandedResult(current=>current===id?null:id);
 const resultToggle=(id:string,label:string,ready:boolean)=>{
  const expanded=expandedResult===id;
  return <button type="button" aria-label={(expanded?'Recolher ':'Expandir ')+label}
   aria-expanded={expanded} aria-controls={panelId+'-'+id}
   onClick={()=>toggleResult(id)} className="ft-payment-result-toggle flex min-w-0 flex-1 items-center gap-2 text-left text-xs font-bold">
    {ready?<CheckCircle2 aria-hidden="true" size={16} className="shrink-0 text-emerald-300"/>:<AlertCircle aria-hidden="true" size={16} className="shrink-0 text-red-300"/>}
    <span className="min-w-0 flex-1 break-words">{label}</span>
    <span className="sr-only">{ready?'Pronto':'Dados pendentes'}</span>
    <ChevronDown aria-hidden="true" size={15} className={'shrink-0 transition-transform '+(expanded?'rotate-180':'')}/>
   </button>;
 };
 const [feedback,setFeedback]=useState('');
 const [saveFeedback,setSaveFeedback]=useState<CommentSaveFeedback|null>(null);
 const [customSuppliers,setCustomSuppliers]=useState(()=>loadCommentSuppliers(userId));
 // The process holder is a valid temporary supplier for this payment draft.
 // Do not register the client globally or replace manually selected suppliers.
 const titular=task?.clientName?.trim()||'';
 const suppliers=useMemo(()=>{
  const options=commentSupplierOptions(customSuppliers);
  if(titular&&!options.some(item=>item.nome.trim().toLocaleUpperCase('pt-BR')===titular.toLocaleUpperCase('pt-BR'))){
   options.push({nome:titular,uf:'',codigo:''});
  }
  return options;
 },[customSuppliers,titular]);
 const [customTemplates,setCustomTemplates]=useState(()=>loadAdvancedSettings().municipalTemplates||{});
 const catalog=useFormCatalog();
 useEffect(()=>{
  const refresh=()=>setCustomTemplates(loadAdvancedSettings().municipalTemplates||{});
  window.addEventListener('flowtask-comment-templates-updated',refresh);
  const reloadBoleto=()=>setBoletoSettings(loadBoletoReceitaSettings());
  window.addEventListener(BOLETO_RECEITA_SETTINGS_EVENT,reloadBoleto);
  return ()=>{
   window.removeEventListener('flowtask-comment-templates-updated',refresh);
   window.removeEventListener(BOLETO_RECEITA_SETTINGS_EVENT,reloadBoleto);
  };
 },[]);
 // O município decorre da prefeitura selecionada; editar UF não deve liberar obras de outras cidades.
 const municipio=municipalityForSupplier(values.fornecedor,'');
 const allowedLoteamentos=municipio?municipalityLoteamentos(municipio,catalog,tasks):null;
 // Rascunhos antigos/incompatíveis não podem contaminar a saída do município selecionado.
 const nomeCanonico=canonicalMunicipalLoteamento(values.loteamento,task?.enterprise);
 const loteamentoSelecionado=validMunicipalLoteamento(nomeCanonico,municipio,catalog,tasks)?nomeCanonico:'';
 const outputs=useMemo(()=>buildMunicipalFeeOutputs({...values,loteamento:loteamentoSelecionado},suppliers,customTemplates),[values,loteamentoSelecionado,suppliers,customTemplates]);
 const prefeitura=suppliers.find(item=>item.nome===values.fornecedor);
 // Reutilizar os mesmos campos do pagamento, sem duplicar o cadastro.
 const boletoPaymentValues={...values,loteamento:loteamentoSelecionado};
 const boletoAttempted=paymentBoletoAttempted(boletoFields,boletoPaymentValues);
 const needsBoletoPeriod=!boletoYearsFromPeriod(values.ano).start;
 const boletoResult=useMemo(()=>{
  if(!boletoAttempted)return {name:'',error:''};
  try{return {name:buildPaymentBoletoName(boletoPaymentValues,boletoFields,task,boletoSettings.template),error:''};}
  catch(error){return {name:'',error:error instanceof Error?error.message:'Não foi possível gerar o nome do boleto.'};}
 },[values,loteamentoSelecionado,boletoFields,task,boletoSettings.template,boletoAttempted]);
 const nonrecoverableText=extraIptuModel?[
  'TITULAR SEM VALORES A RECEBER',
  '',
  ['PAGAMENTO DE IPTU E LIXO',values.ano.trim(),'NÃO RECUPERÁVEL'].filter(Boolean).join(' '),
  '',
  values.numeroProcessoPagamento.trim()?'PROC. DE PGTO '+values.numeroProcessoPagamento.trim():'',
  values.numeroProcessoPagamento.trim()?'':'',
  values.dataPagamento&&/^\d{4}-\d{2}-\d{2}$/.test(values.dataPagamento)?'DATA DE PAGAMENTO '+values.dataPagamento.split('-').reverse().join('/'):'' ,
  '',
  'PROCESSO ENCAMINHADO PARA ARQUIVO',
 ].filter((line,index,array)=>line!==''||array[index-1]!=='').join('\n').trim():'';
 const modelText=(id:string,base:string)=>id==='arquivo'?base:insertSharedPaymentObservation(base,values.ano,sharedObservation);
 const taxControlGenerated=buildTaxControlRename(loteamentoSelecionado||values.loteamento,values.descricaoTaxa,taxControlComplement);
 const taxControlName=taxControlCustomName.trim()
  ?buildTaxControlRename('',taxControlCustomName):taxControlGenerated;
 const updateSharedObservation=(value:string)=>{
  setSharedObservation(value);
  setFeedback('');setSaveFeedback(null);
 };
 const savedEntries=[
  ...outputs.map(item=>({model:item.label,content:modelText(item.id,item.text)})),
  ...(boletoResult.name?[{model:'Renomeação — boleto de receita',content:boletoResult.name}]:[]),
  ...(taxControlName?[{model:'Renomeação para Controle de Tributos',content:taxControlName}]:[]),
  ...(extraIptuModel&&nonrecoverableText?[{model:'IPTU/LIXO NÃO RECUPERÁVEL',content:modelText('iptu',nonrecoverableText)}]:[]),
 ];
 // Não impedir o salvamento dos quatro textos por dados incompletos do boleto, exceto quando um complemento específico foi fornecido.
 const saveBlocked=outputs.length!==4||outputs.some(item=>!item.text.trim())||(Boolean(boletoFields.complemento?.trim())&&!boletoResult.name);
 const updateBoleto=(key:keyof PaymentBoletoFields,value:string)=>{
  setBoletoFields(prev=>({...prev,[key]:value}));
  setFeedback('');setSaveFeedback(null);
 };
 const change=(key:MunicipalFeeField,value:string)=>{
  if(key==='fornecedor'){
   const uf=suppliers.find(item=>item.nome===value)?.uf||'';
   const city=municipalityForSupplier(value,uf);
   setValues(prev=>({
    ...prev,fornecedor:value,uf,
    loteamento:validMunicipalLoteamento(canonicalMunicipalLoteamento(prev.loteamento,task?.enterprise),city,catalog,tasks)?canonicalMunicipalLoteamento(prev.loteamento,task?.enterprise):'',
   }));
  }else setValues(prev=>({...prev,[key]:value}));
  setFeedback('');
  setSaveFeedback(null);
 };
 const saveAll=()=>{
  setSaveFeedback(null);
  if(!task||!onSaveAllGeneratedComments){
   setSaveFeedback({type:'error',message:'Selecione um processo para salvar todos os textos gerados.'});
   return;
  }
  // Four traditional outputs remain, plus an optional valid boleto name.
  // The batch stays atomic and no real attachment is renamed.
  if(saveBlocked){
   setSaveFeedback({type:'error',message:'Confira os comentários e os dados do boleto. A Data de pagamento é necessária para incluir a renomeação. Nenhum comentário foi alterado.'});
   return;
  }
  const entries=savedEntries;
  try{
   const success=onSaveAllGeneratedComments(task.id,entries);
   setFeedback('');
   setSaveFeedback(success
    ?{type:'success',message:`Todos os ${entries.length} textos foram registrados no processo ${task.processNumber}: comentário público, histórico a pagar, histórico pago, modelo de nome de arquivo e, quando preenchida, renomeação do boleto e controle de tributos quando disponíveis. Os comentários anteriores foram preservados. A sincronização com o Firestore ocorre separadamente.`}
    :{type:'error',message:'Não foi possível salvar todos os textos no processo. Nenhum salvamento parcial foi realizado.'});
  }catch(error){
   setSaveFeedback({type:'error',message:'Erro ao salvar todos os comentários: '+(error instanceof Error?error.message:String(error))});
  }
 };
 const copy=async(label:string,text:string)=>{
  if(!text.trim()){setFeedback('Ainda não há texto para copiar. Preencha as informações que deseja incluir.');return;}
  try{
   await navigator.clipboard.writeText(text);
   setFeedback(`${label} copiado.`);
  }catch{
   setFeedback('Não foi possível copiar automaticamente. Selecione o texto na prévia para copiar.');
  }
 };
 return <div className="space-y-3">
  <header className="flex flex-wrap items-center justify-between gap-2">
   <h2 className="text-base font-bold">Pagamentos — comentário, histórico e arquivo</h2>
   <button type="button" aria-label="Configurações da parametrização" aria-expanded={settingsOpen} aria-controls={panelId+'-settings'} onClick={()=>setSettingsOpen(value=>!value)} className="rounded-lg border p-2 text-xs font-semibold">
    <Settings2 size={16} aria-hidden="true"/>
   </button>
  </header>
  <div id={panelId+'-settings'} hidden={!settingsOpen} className="space-y-2 rounded-lg border p-2 text-xs">
   <p>Preencha os dados uma única vez. Os comentários e nomes de arquivos são gerados automaticamente.</p>
   <p>Modelos de comentários: Configurações → Modelos de comentários. O código do fornecedor aparece somente na identificação, nunca no texto para copiar. Os marcadores contábeis são [PGTO_NOMEFORNECEDOR] e [PGTO_NUMNF].</p>
   {settingsOpen&&isAdmin&&<BoletoReceitaTemplateSettings isAdmin onClose={()=>setSettingsOpen(false)}/>}
   {!isAdmin&&<p>A edição dos modelos administrativos é restrita aos administradores.</p>}
  </div>
  <section aria-label="Processo selecionado" className="rounded-lg border border-slate-200 p-2">
   <p className="text-[10px] font-semibold uppercase tracking-wide">Processo selecionado</p>
   <p className="break-words text-sm font-bold">{titular||'Nenhum processo selecionado'}</p>
   <p className="text-xs">{[task?.processNumber,values.fornecedor,prefeitura?.codigo?'CÓD. '+prefeitura.codigo:''].filter(Boolean).join(' · ')||'Preencha os dados do pagamento.'}</p>
  </section>
  <section className="rounded-xl border border-slate-200 bg-white p-3">
   <button type="button" aria-expanded={parametersOpen} aria-controls={panelId+'-parameters'} onClick={()=>setParametersOpen(value=>!value)} className="flex w-full items-center justify-between gap-2 text-left text-sm font-bold text-slate-800">
    Dados compartilhados para comentários e renomeação de boletos <ChevronDown size={16} aria-hidden="true" className={parametersOpen?'rotate-180':''}/>
   </button>
   <div id={panelId+'-parameters'} hidden={!parametersOpen} className="mt-2 space-y-2">
   <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
    {MUNICIPAL_FEE_FIELDS.map(field=>
      field.key==='fornecedor'
      ? <CommentSupplierSelect key={field.key} value={values.fornecedor} options={suppliers} onChange={value=>change('fornecedor',value)} onAdd={input=>{
          const updated=addCommentSupplier(customSuppliers,input),supplier=updated[updated.length-1];
          saveCommentSuppliers(userId,updated);setCustomSuppliers(updated);
          const city=municipalityForSupplier(supplier.nome,supplier.uf);
          setValues(prev=>({...prev,fornecedor:supplier.nome,uf:supplier.uf,
           loteamento:validMunicipalLoteamento(canonicalMunicipalLoteamento(prev.loteamento,task?.enterprise),city,catalog,tasks)?canonicalMunicipalLoteamento(prev.loteamento,task?.enterprise):'',
          }));
          setFeedback('Fornecedor salvo neste navegador e selecionado.');
        }}/>
      : field.key==='descricaoInsumo'
      ? <label key={field.key} className="min-w-0 text-xs font-semibold text-slate-700">
          {field.label}
          <SearchableSelect aria-label={field.label} required value={values.descricaoInsumo||''} onChange={event=>change('descricaoInsumo',event.target.value)} className="mt-1 block w-full min-w-0 rounded-lg border border-slate-300 bg-white p-2 text-sm font-normal text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500">
            <option value="">Selecione uma categoria</option>
            {DESCRICAO_INSUMO_OPTIONS.map(option=><option key={option} value={option}>{option}</option>)}
          </SearchableSelect>
        </label>
      : field.key==='loteamento'
      ? <div key={field.key} className="min-w-0 text-xs font-semibold text-slate-700">
          <span>{field.label}</span>
          <LoteamentoSelect
            value={loteamentoSelecionado}
            onChange={value=>change('loteamento',value)}
            allowedOptions={allowedLoteamentos||undefined}
            strictOptions={Boolean(municipio)}
            ariaLabel={field.label}
            className="mt-1 block w-full min-w-0 rounded-lg border border-slate-300 bg-white p-2 text-sm font-normal text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
          {municipio&&<p className="mt-1 text-[11px] font-normal text-slate-600">
            Exibindo apenas empreendimentos de {municipio} ({allowedLoteamentos?.length||0} cadastrados).
            {allowedLoteamentos?.length===0?' Nenhum vínculo obra/município foi identificado no catálogo.':''}
          </p>}
        </div>
      : field.key==='valor'
      ? <div key={field.key} className="min-w-0 text-xs font-semibold text-slate-700">
          <span>{field.label}</span>
          <div className="mt-1">
           <MoneyHistoryInput label={field.label} value={values.valor} onChange={value=>change('valor',value)}
            userId={userId} scope={`municipal-fee:${task?.id||'manual'}`} fieldKey="valor" placeholder={field.placeholder}
            className="w-full min-w-0 flex-1 rounded-lg border border-slate-300 bg-white p-2 text-sm font-normal text-slate-900"/>
          </div>
         </div>
      : <label key={field.key} className="min-w-0 text-xs font-semibold text-slate-700">
          {field.label}
          <input
           aria-label={field.label}
           type={field.type||'text'}
           inputMode={undefined}
           value={values[field.key]}
           onChange={event=>change(field.key,event.target.value)}
           placeholder={field.placeholder}
           maxLength={field.key==='numeroDocumento'||field.key==='numeroProcessoPagamento'?80:160}
           className="mt-1 block w-full min-w-0 rounded-lg border border-slate-300 bg-white p-2 text-sm font-normal text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </label>
     )}
   </div>
   <details className="rounded-lg border border-slate-200 p-2">
   <summary className="cursor-pointer text-xs font-semibold">Observação compartilhada {sharedObservation.trim()?'· preenchida':'(opcional)'}</summary>
   <label className="mt-2 block min-w-0 space-y-1 text-xs font-semibold text-slate-800" htmlFor="ft-payment-shared-observation">
    OBS / Informações manuais — única para todos os comentários (opcional)
    <textarea id="ft-payment-shared-observation" aria-label="Observação compartilhada para todos os comentários"
     rows={2} maxLength={2500} value={sharedObservation}
     onChange={event=>updateSharedObservation(event.target.value)}
     placeholder="Ex.: REPACTUAÇÃO DE IPTU — inserida após o período, como 2023 (REPACTUAÇÃO DE IPTU)"
     className="block w-full min-w-0 rounded-lg border border-slate-300 bg-white p-3 text-sm font-normal text-slate-900"/>
    <span className="block text-[11px] font-normal text-slate-600">A mesma OBS aparece entre parênteses imediatamente após o período de referência nos comentários e históricos, inclusive IPTU/LIXO quando selecionado. Não altera nomes de arquivos.</span>
   </label>
   </details>
   <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
    <p className="text-xs text-slate-600">Valor em reais (ex.: 46,10). Data para o arquivo: DD-MM-AAAA. Campos não preenchidos são omitidos do texto final.</p>
    <button type="button" onClick={()=>{setValues(defaultMunicipalFeeValues(task));setBoletoFields(emptyPaymentBoletoFields());setFeedback('Campos restaurados com os dados disponíveis do processo.');}} className="rounded-md border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">Restaurar dados</button>
   </div>
   </div>
  </section>
  <div className="flex flex-wrap items-center justify-between gap-2">
   <h3 className="text-sm font-bold">Resultados gerados</h3>
   <span className="text-xs" aria-live="polite">{outputs.filter(item=>item.text.trim()&&!item.missing.length).length+Number(Boolean(boletoResult.name))+Number(Boolean(taxControlName))} de 6 modelos principais prontos</span>
  </div>
  <div className="space-y-2">
   {outputs.map(item=><section key={item.id} data-preview-kind={item.id}
    aria-label={'Caixa de texto — '+item.label}
    className="ft-payment-comment-card min-w-0 rounded-lg p-2">
     <div className="flex flex-wrap items-center gap-2">
      {resultToggle(item.id,item.label,Boolean(item.text.trim())&&!item.missing.length)}
      <button
       type="button" disabled={!item.text.trim()}
       onClick={()=>void copy(item.label,modelText(item.id,item.text))}
       title={`Copiar ${item.label.toLowerCase()} disponível na prévia`}
       className="ft-payment-comment-copy rounded-lg px-2 py-1.5 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-40">
       {item.id==='arquivo'?'Copiar nome do arquivo':'Copiar texto'}
      </button>

     </div>
     <div id={panelId+'-'+item.id} hidden={expandedResult!==item.id} className="mt-2 space-y-1">
     <pre aria-label={'Prévia do texto — '+item.label} className="ft-payment-comment-preview whitespace-pre-wrap break-words rounded-lg border p-2 font-mono text-xs leading-5">{modelText(item.id,item.text)}</pre>
     
     {item.missing.length>0
      ? <p className="ft-payment-comment-caption text-xs leading-5">Confira os valores informados: {item.missing.map(key=>MUNICIPAL_FEE_FIELDS.find(f=>f.key===key)?.label||key).join(' · ')}.</p>
      : <p className="ft-payment-comment-caption text-xs font-semibold">{item.text.trim()?'Texto pronto para conferência e cópia.':'Preencha os dados que deseja incluir no texto.'}</p>}
     </div>
    </section>)}
  </div>
  <section data-preview-kind="iptu" aria-label="Modelo IPTU/LIXO não recuperável dentro de Pagamentos" className="ft-payment-comment-card space-y-2 rounded-lg border p-2">
   <label className="flex cursor-pointer items-center gap-3 text-sm font-bold text-rose-100">
    <input type="checkbox" checked={extraIptuModel} onChange={event=>setExtraIptuModel(event.target.checked)} className="h-4 w-4 accent-rose-500"/>
    Incluir modelo: IPTU/LIXO NÃO RECUPERÁVEL
   </label>
   {extraIptuModel&&<p className="text-xs text-rose-100/90">A informação de que o titular não possui valores a receber aparece apenas quando a restituição final do processo for zero ou negativa. Sem saldo financeiro verificável, ela será omitida.</p>}
   {extraIptuModel&&<div className="space-y-2">
    <pre aria-label="Prévia do modelo IPTU/LIXO não recuperável" className="ft-payment-comment-preview whitespace-pre-wrap break-words rounded-lg border p-3 font-mono text-xs leading-6">{modelText('iptu',nonrecoverableText)}</pre>
    
    <button type="button" onClick={()=>void copy('IPTU/LIXO não recuperável',modelText('iptu',nonrecoverableText))} className="rounded-lg bg-rose-700 px-3 py-2 text-xs font-bold text-white hover:bg-rose-600">Copiar modelo IPTU/LIXO</button>
   </div>}
  </section>
  <div className="space-y-2" data-payment-renaming-results="true">
  <section data-preview-kind="boleto" aria-label="Renomeação de boletos integrada ao pagamento"
   className="ft-payment-comment-card min-w-0 rounded-lg p-2">
   <div className="flex flex-wrap items-center gap-2">
    {resultToggle('boleto','Renomeação dos boletos — no mesmo pagamento',Boolean(boletoResult.name))}
    <button type="button" disabled={!boletoResult.name}
     onClick={()=>void copy('Nome do boleto',boletoResult.name)}
     title="Copiar nome do boleto disponível na prévia"
     className="ft-payment-comment-copy rounded-lg px-2 py-1.5 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-40">
     Copiar nome do boleto
    </button>
   </div>
   <div id={panelId+'-boleto'} hidden={expandedResult!=='boleto'} className="mt-2 space-y-2">
   <pre aria-label="Nome do boleto no pagamento"
    className="ft-payment-comment-preview whitespace-pre-wrap break-words rounded-lg border p-2 font-mono text-xs leading-5" aria-live="polite">{boletoResult.name||(boletoResult.error?'Nome ainda não disponível.':'Informe a Data de pagamento no formulário acima.')}</pre>
   {boletoResult.error
    ?<p role="alert" className="ft-payment-comment-caption text-xs leading-5">{boletoResult.error}</p>
    :<p className="ft-payment-comment-caption text-xs font-semibold">{boletoResult.name?'Nome pronto para conferência e cópia.':'Preencha os dados necessários para gerar o nome.'}</p>}
   <div className="grid grid-cols-1 gap-2">
    {needsBoletoPeriod&&<label className="ft-payment-comment-heading block text-xs font-semibold">Período específico do boleto (apenas quando a referência não identifica anos)
     <input aria-label="Período específico do boleto" type="text" maxLength={32}
      value={boletoFields.periodoReceita||''} onChange={event=>updateBoleto('periodoReceita',event.target.value)}
      placeholder="2026 ou 2024 A 2026"
      className="mt-1 block w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm font-normal text-slate-900"/>
    </label>}
    <label className="ft-payment-comment-heading block text-xs font-semibold">Complemento (opcional)
     <input aria-label="Complemento do nome do boleto" type="text" maxLength={80}
      value={boletoFields.complemento} onChange={event=>updateBoleto('complemento',event.target.value)}
      placeholder="Ex.: 2ª VIA ou PARCELA 03"
      className="mt-1 block w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm font-normal text-slate-900"/>
    </label>
   </div>
   <details className="rounded-lg border border-white/20 p-2">
    <summary className="ft-payment-comment-heading cursor-pointer text-xs font-bold">Informações adicionais e critérios de renomeação</summary>
    <p className="ft-payment-comment-heading mt-2 text-xs font-semibold">Data utilizada no nome do boleto</p>
    <p className="ft-payment-comment-caption mt-2 text-xs leading-5">O nome utiliza a obra vinculada ao loteamento, a natureza da receita, o período, a quadra e o lote informados acima. A data utilizada é a mesma Data de pagamento, sem duplicar o preenchimento.</p>
    <p className="ft-payment-comment-caption mt-2 text-xs leading-5">Se a referência estiver em texto livre, informe os anos exatos no campo específico do boleto; os demais comentários mantêm a referência original. O nome será incluído no salvamento conjunto quando válido. O anexo não é renomeado automaticamente; preserve sua extensão original (.pdf, por exemplo).</p>
   </details>
   </div>
  </section>
  <section data-preview-kind="tributos" aria-label="Renomeação para Controle de Tributos"
   className="ft-payment-comment-card min-w-0 rounded-lg p-2">
   <div className="flex flex-wrap items-center gap-2">
    {resultToggle('tributos','Renomeação para Controle de Tributos',Boolean(taxControlName))}
    <button type="button" disabled={!taxControlName}
     onClick={()=>void copy('Renomeação para Controle de Tributos',taxControlName)}
     className="ft-payment-comment-copy rounded-lg px-2 py-1.5 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-40">Copiar nome</button>
   </div>
   <div id={panelId+'-tributos'} hidden={expandedResult!=='tributos'} className="mt-2 space-y-2">
   <pre aria-label="Prévia da renomeação para Controle de Tributos"
    className="ft-payment-comment-preview whitespace-pre-wrap break-words rounded-lg border p-2 font-mono text-xs leading-5">{taxControlName||'Preencha o loteamento e a natureza do pagamento ou informe um nome manual.'}</pre>
   <label className="ft-payment-comment-heading block text-xs font-semibold">Complemento opcional do nome de Controle de Tributos
    <input type="text" aria-label="Complemento do nome de Controle de Tributos" maxLength={120} value={taxControlComplement}
     onChange={event=>setTaxControlComplement(event.target.value)}
     placeholder="Acrescente uma informação específica ao nome deste modelo"
     className="mt-1 block w-full min-w-0 rounded-lg border border-slate-300 bg-white p-2 text-sm font-normal text-slate-900"/>
   </label>
   <p className="ft-payment-comment-caption text-xs">Padrão: LOTEAMENTO - NATUREZA DO PAGAMENTO. Ex.: LOTEAMENTO LAGUNA I - HONORARIOS ADVOCATICIOS.</p>
   <label className="ft-payment-comment-heading block text-xs font-semibold">Nome totalmente manual (opcional; substitui o sugerido)
    <input type="text" maxLength={220} value={taxControlCustomName}
     onChange={event=>setTaxControlCustomName(event.target.value)}
     placeholder="Digite um nome personalizado para o Controle de Tributos"
     className="mt-1 block w-full min-w-0 rounded-lg border border-slate-300 bg-white p-2 text-sm font-normal text-slate-900"/>
   </label>
   <p className="ft-payment-comment-caption text-xs">Gera somente o nome para copiar e registrar no processo; não renomeia arquivos automaticamente.</p>
   </div>
  </section>
  </div>
  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-300 bg-indigo-50 p-3">
   <div>
    <p className="text-sm font-extrabold text-indigo-950">Salvar todos os comentários</p>
    <p className="mt-1 text-xs text-indigo-900">Um único salvamento inclui os quatro textos e a mesma observação, inserida após o período de referência entre parênteses nos comentários. IPTU/LIXO não recuperável é opcional. Os nomes de arquivo não são alterados pela OBS.</p>
   </div>
   <button type="button" onClick={saveAll} disabled={!task||!onSaveAllGeneratedComments||saveBlocked} className="rounded-lg border border-emerald-400 bg-emerald-800 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-40">
    Salvar todos os {savedEntries.length} textos no processo
   </button>
  </div>

  <p className="text-xs leading-5 text-slate-500">
   O nome gerado é apenas o texto para renomeação: mantenha a extensão original do arquivo (por exemplo, .pdf).
   Verifique os dados, a conferência financeira e a documentação antes de efetuar pagamentos; gerar um comentário não registra quitação.
  </p>
  {feedback&&<p role="status" className="rounded-lg bg-blue-50 p-3 text-sm text-blue-900">{feedback}</p>}
  <CommentSaveNotice feedback={saveFeedback} onClose={()=>setSaveFeedback(null)}/>
 </div>;
}
