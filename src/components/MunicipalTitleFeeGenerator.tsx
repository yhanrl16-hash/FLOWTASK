import type {ImportedCommentAmount} from '../utils/importedCommentAmounts';
import {ImportedCommentAmounts} from './ImportedCommentAmounts';
import {TemporaryCommentShelf,useTemporaryCommentShelf} from './TemporaryCommentShelf';
import type {MunicipalPaymentDraft} from '../utils/municipalPaymentSave';
import {CheckCircle2,AlertCircle,Maximize2,Settings2,Wallet,MapPin,FileText,SlidersHorizontal,X} from 'lucide-react';
import {PaymentReferenceFilter} from './PaymentReferenceFilter';
import {BoletoReceitaTemplateSettings} from './BoletoReceitaTemplateSettings';
import {SearchableSelect} from './SearchableSelect';
import {MoneyHistoryInput} from './MoneyHistoryInput';
import {BOLETO_RECEITA_SETTINGS_EVENT,loadBoletoReceitaSettings} from '../utils/boletoReceitaSettings';
import {boletoYearsFromPeriod,buildPaymentBoletoName,emptyPaymentBoletoFields,paymentBoletoAttempted,type PaymentBoletoFields} from '../utils/paymentBoletoName';
import {CommentSupplierSelect} from './CommentSupplierSelect';
import {CommentSaveNotice,type CommentSaveFeedback} from './CommentSaveNotice';
import {addCommentSupplier,commentSupplierOptions,loadCommentSuppliers,saveCommentSuppliers} from '../utils/commentSuppliers';
import React,{useEffect,useId,useMemo,useRef,useState} from 'react';
import {insertSharedPaymentObservation,buildTaxControlRename} from '../utils/paymentModelManualTexts';
import {loadAdvancedSettings} from '../services/advancedSettings';
import { useSessionDraftState } from '../hooks/useSessionDraftState';
import {LoteamentoSelect} from './LoteamentoSelect';
import {useFormCatalog} from './ConfiguredProcessFields';
import {canonicalMunicipalLoteamento,municipalityForSupplier,municipalityLoteamentos,validMunicipalLoteamento} from '../utils/municipalLoteamentos';
import type {ProcessTask} from '../types';
import {
 buildMunicipalFeeOutputs, defaultMunicipalFeeValues, MUNICIPAL_FEE_FIELDS, DESCRICAO_INSUMO_OPTIONS,
} from '../utils/municipalTransferFee';
import type {MunicipalFeeField} from '../utils/municipalTransferFee';


/**
 * The municipal transfer-fee model provides four independent outputs with
 * shared, editable variables. Does not persist or execute actual payments.
 */
export function MunicipalTitleFeeGenerator({task,tasks=[],userId,isAdmin=false,onSaveAllGeneratedComments,onSaveMunicipalPaymentTexts,baseReady,onOpenTask}:{baseReady?:boolean;onOpenTask?:(task:ProcessTask)=>void;onSaveMunicipalPaymentTexts?:(taskId:string,entries:ReadonlyArray<{model:string;content:string}>,draft:MunicipalPaymentDraft)=>Promise<boolean>;task?:ProcessTask;tasks?:ProcessTask[];userId:string;isAdmin?:boolean;onSaveAllGeneratedComments?:(taskId:string,entries:ReadonlyArray<{model:string;content:string}>)=>boolean}){
 const temporary=useTemporaryCommentShelf(userId,'municipal:'+JSON.stringify(task?.id||'manual'));
 const [importedSelection,setImportedSelection]=useSessionDraftState<ImportedCommentAmount[]>(userId,`municipal-fee:${task?.id||'manual'}`,'imported-selection',[]);
 const grouped=importedSelection.length>1||importedSelection.some(row=>row.origin==='lancamento');
 const [values,setValues]=useSessionDraftState(userId,`municipal-fee:${task?.id||'manual'}`,'values',()=>defaultMunicipalFeeValues(task));
 const [boletoFields,setBoletoFields]=useSessionDraftState<PaymentBoletoFields>(userId,`municipal-fee:${task?.id||'manual'}`,'boletoFields',emptyPaymentBoletoFields);
 const [boletoSettings,setBoletoSettings]=useState(loadBoletoReceitaSettings);
 // Rascunhos anteriores continuam acessíveis ao iniciar a OBS compartilhada.
 const [legacyModelNotes]=useSessionDraftState<Record<string,string>>(userId,`municipal-fee:${task?.id||'manual'}`,'manual-model-notes',{});
 const [sharedObservation,setSharedObservation]=useSessionDraftState(userId,`municipal-fee:${task?.id||'manual'}`,'shared-observation',
  ()=>[...new Set(Object.values(legacyModelNotes).map(text=>text.trim()).filter(Boolean))].join(' | '));
 const [taxControlComplement,setTaxControlComplement]=useSessionDraftState(userId,`municipal-fee:${task?.id||'manual'}`,'tax-control-complement','');
 const [taxControlCustomName,setTaxControlCustomName]=useSessionDraftState(userId,`municipal-fee:${task?.id||'manual'}`,'tax-control-custom-name','');

 const panelId=useId();
 const [settingsOpen,setSettingsOpen]=useState(false);
 const [expandedResult,setExpandedResult]=useState<string|null>(null);
 const dialogRef=useRef<HTMLDialogElement>(null);
 useEffect(()=>{
  const dialog=dialogRef.current;
  if(expandedResult&&dialog&&!dialog.open)dialog.showModal();
  if(!expandedResult&&dialog?.open)dialog.close();
 },[expandedResult]);
 const [feedback,setFeedback]=useState('');
 const [savingPayment,setSavingPayment]=useState(false);
 const savingPaymentRef=useRef(false);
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
 const saveAll=async()=>{
  if(savingPaymentRef.current)return;
  setSaveFeedback(null);
  if(!task||!onSaveMunicipalPaymentTexts){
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
  savingPaymentRef.current=true;setSavingPayment(true);
  try{
   const success=await onSaveMunicipalPaymentTexts(task.id,entries,grouped?{...values,importedSelection}:values);
   if(success)temporary.save(entries,'registro');
   setFeedback('');
   setSaveFeedback(success
    ?{type:'success',message:grouped?`Todos os ${entries.length} textos com o subtotal selecionado foram salvos no processo ${task.processNumber}, com confirmação do Firestore. Os lançamentos e parcelas originais permanecem intactos.`:`Todos os ${entries.length} textos foram registrados no processo ${task.processNumber}: comentário público, histórico a pagar, histórico pago, modelo de nome de arquivo e, quando preenchida, renomeação do boleto e controle de tributos quando disponíveis. Dados de pagamento registrados ou conferidos no Controle de Pagamentos. Salvamento confirmado no Firestore; comentários anteriores preservados.`}
    :{type:'error',message:'O salvamento dos textos e do pagamento não foi confirmado. Confira o processo antes de tentar novamente.'});
  }catch(error){
   setSaveFeedback({type:'error',message:'Erro ao salvar textos e pagamento: '+(error instanceof Error?error.message:String(error))});
  }finally{savingPaymentRef.current=false;setSavingPayment(false);}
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
 const renderField=(field:typeof MUNICIPAL_FEE_FIELDS[number])=>(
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
 );
 const parameterGroups=[
  {id:'payment',title:'Dados do pagamento',icon:Wallet,keys:['fornecedor','uf','descricaoTaxa','ano','valor','descricaoInsumo']},
  {id:'property',title:'Dados do imóvel',icon:MapPin,keys:['loteamento','quadra','lote','venda']},
  {id:'document',title:'Documentação e pagamento',icon:FileText,keys:['dataPagamento','numeroProcessoPagamento','numeroDocumento']},
 ];
 const renderParameterGroup=(group:typeof parameterGroups[number])=><section key={group.id} className="ft-payment-parameter-module rounded-lg border p-2" data-parameter-group={group.id}>
      <h4 className="mb-2 flex items-center gap-2 text-xs font-bold"><group.icon size={15}/>{group.title}</h4>
      <div className="ft-payment-field-grid">{group.keys.map(key=>{
       const field=MUNICIPAL_FEE_FIELDS.find(item=>item.key===key);
       return field?<div key={key} data-payment-field={key}>{renderField(field)}</div>:null;
      })}</div>
      {group.id==='document'&&<PaymentReferenceFilter value={values.numeroProcessoPagamento} tasks={tasks} baseReady={baseReady} onChange={value=>change('numeroProcessoPagamento',value)} onOpenTask={onOpenTask}/>}
     </section>;
 const resultItems=[
  ...outputs.map(item=>({id:item.id,label:item.label,text:modelText(item.id,item.text),ready:Boolean(item.text.trim())&&!item.missing.length,detail:item.missing.length?'Confira: '+item.missing.map(key=>MUNICIPAL_FEE_FIELDS.find(f=>f.key===key)?.label||key).join(' · '):item.text.trim()?'Texto pronto para conferência e cópia.':'Preencha os dados necessários.',copyLabel:item.id==='arquivo'?'Copiar nome do arquivo':'Copiar texto'})),
  {id:'boleto',label:'Renomeação dos boletos — no mesmo pagamento',text:boletoResult.name,ready:Boolean(boletoResult.name),detail:boletoResult.error||(!boletoResult.name?'Informe a Data de pagamento e os dados da receita.':'Nome pronto para conferência e cópia.'),copyLabel:'Copiar nome do boleto'},
  {id:'tributos',label:'Renomeação para Controle de Tributos',text:taxControlName,ready:Boolean(taxControlName),detail:taxControlName?'Nome pronto para conferência e cópia.':'Informe o loteamento e a natureza do pagamento ou um nome manual.',copyLabel:'Copiar nome'},
 ];
 const selectedResult=resultItems.find(item=>item.id===expandedResult);
 const readyCount=resultItems.filter(item=>item.ready).length;
 const restore=()=>{setImportedSelection([]);setValues(defaultMunicipalFeeValues(task));setBoletoFields(emptyPaymentBoletoFields());setFeedback('Campos restaurados com os dados disponíveis do processo.');setSaveFeedback(null);};
 const copyAll=()=>void copy('Textos gerados',savedEntries.filter(e=>e.content.trim()).map(e=>e.model+'\\n'+e.content).join('\\n\\n'));
 return <div className="ft-payment-workbench space-y-2">
  <header className="flex flex-wrap items-center justify-between gap-2">
   <div className="min-w-0"><h2 className="text-base font-bold">Pagamentos — comentário, histórico e arquivo</h2><p className="text-xs">Mesa de geração · Atualização em tempo real</p></div>
   <button type="button" aria-label="Configurações da parametrização" aria-expanded={settingsOpen} aria-controls={panelId+'-settings'} onClick={()=>setSettingsOpen(value=>!value)} className="rounded-lg border p-2"><Settings2 size={16} aria-hidden="true"/></button>
  </header>
  <div id={panelId+'-settings'} hidden={!settingsOpen} className="space-y-2 rounded-lg border p-2 text-xs">
   <p>Os comentários e nomes de arquivos são gerados automaticamente. Modelos de comentários: Configurações → Modelos de comentários. Os marcadores contábeis são [PGTO_NOMEFORNECEDOR] e [PGTO_NUMNF].</p>
   {settingsOpen&&isAdmin&&<BoletoReceitaTemplateSettings isAdmin onClose={()=>setSettingsOpen(false)}/>}
   {!isAdmin&&<p>A edição dos modelos administrativos é restrita aos administradores.</p>}
  </div>
  <section aria-label="Processo selecionado" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-2">
   <div className="min-w-0"><p className="text-[10px] font-semibold uppercase tracking-wide">Processo selecionado</p><p className="break-words text-sm font-bold">{titular||'Nenhum processo selecionado'}</p>
   <p className="text-xs">{[task?.processNumber,values.fornecedor,prefeitura?.codigo?'CÓD. '+prefeitura.codigo:''].filter(Boolean).join(' · ')||'Preencha os dados do pagamento.'}</p></div>
   <div className="text-right"><span className="text-xl font-bold tabular-nums text-emerald-400">{readyCount}/6</span><p className="text-[10px]">Modelos principais prontos</p></div>
  </section>
  <div className="ft-payment-desk">
   <section className="ft-payment-parameters" aria-label="Parametrização">
    <h3 className="ft-payment-desk-heading"><SlidersHorizontal size={15}/> Dados compartilhados para comentários e renomeação de boletos</h3>
    <div className="ft-payment-pane-content space-y-2">
     <div className="ft-payment-parameter-groups">
     <div className="ft-payment-parameter-column" data-parameter-column="payment">
      {parameterGroups.filter(group=>group.id==='payment').map(renderParameterGroup)}
     </div>
     <div className="ft-payment-parameter-column" data-parameter-column="property-document">
      {['property','document'].map(id=>parameterGroups.find(group=>group.id===id)!).map(renderParameterGroup)}
     </div>
     <div className="ft-payment-parameter-column" data-parameter-column="complements">
     <section aria-label="Informações complementares" className="ft-payment-parameter-module rounded-lg border p-2">
      <h4 className="flex items-center gap-2 text-xs font-bold"><SlidersHorizontal size={15}/> Informações complementares {sharedObservation.trim()?'· OBS preenchida':''}</h4>
      <div className="ft-payment-complement-fields mt-2">
       <label className="block text-xs font-semibold" htmlFor="ft-payment-shared-observation">OBS / Informações manuais — única para todos os comentários (opcional)
        <textarea id="ft-payment-shared-observation" aria-label="Observação compartilhada para todos os comentários" rows={2} maxLength={2500} value={sharedObservation} onChange={event=>updateSharedObservation(event.target.value)} className="mt-1 block w-full rounded border p-2 text-xs"/>
       </label>
       <p className="text-[11px]">A OBS aparece após o período, entre parênteses. Não altera nomes de arquivos.</p>
       <label className="block text-xs font-semibold">Complemento opcional do nome do boleto<input aria-label="Complemento do nome do boleto" value={boletoFields.complemento} maxLength={80} onChange={event=>updateBoleto('complemento',event.target.value)} placeholder="2ª VIA ou PARCELA 03" className="mt-1 block w-full rounded border p-2 text-xs"/></label>
       <label className="block text-xs font-semibold">Complemento opcional do nome de Controle de Tributos<input aria-label="Complemento do nome de Controle de Tributos" maxLength={120} value={taxControlComplement} onChange={event=>{setTaxControlComplement(event.target.value);setSaveFeedback(null);}} className="mt-1 block w-full rounded border p-2 text-xs"/></label>
       <label className="block text-xs font-semibold">Nome manual de Controle de Tributos (opcional)<input aria-label="Nome manual de Controle de Tributos" maxLength={220} value={taxControlCustomName} onChange={event=>{setTaxControlCustomName(event.target.value);setSaveFeedback(null);}} className="mt-1 block w-full rounded border p-2 text-xs"/></label>
       <p className="text-[11px]">Data utilizada no nome do boleto: a mesma Data de pagamento. Preserve a extensão original do arquivo.</p>
      </div>
     </section>

     {needsBoletoPeriod&&<section className="ft-payment-parameter-module rounded-lg border p-2"><label className="block text-xs font-semibold">Período específico do boleto<input aria-label="Período específico do boleto" value={boletoFields.periodoReceita||''} maxLength={32} onChange={event=>updateBoleto('periodoReceita',event.target.value)} placeholder="2026 ou 2024 A 2026" className="mt-1 block w-full rounded border p-2 text-xs"/></label><p className="mt-1 text-[11px]">A referência compartilhada não identifica um intervalo de anos válido.</p></section>}
     </div>
     </div>
     {task&&<div className="ft-payment-wide-amounts min-w-0 space-y-1">
      {task&&<ImportedCommentAmounts key={task.id} task={task} selectedIds={importedSelection.map(row=>row.id)} onUse={selection=>{
           setImportedSelection(selection.rows);
           setValues(prev=>({...prev,valor:selection.rows.length?(selection.amountCents/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}):'',descricaoTaxa:selection.purpose,numeroProcessoPagamento:selection.reference,dataPagamento:selection.date}));
           setFeedback(selection.rows.length?'Subtotal dos valores selecionados atualizado. Confira natureza, referência e data.':'Seleção limpa.');setSaveFeedback(null);
          }}/>}
          {grouped&&<p className="text-xs">O subtotal é usado nos textos. Salvar registra somente os textos, sem criar pagamento ou alterar os lançamentos selecionados.</p>}
     </div>}
    </div>
   </section>
   <section className="ft-payment-results" aria-label="Resultados gerados">
    <h3 className="ft-payment-desk-heading">Resultados gerados <span className="ml-auto text-xs font-normal" aria-live="polite">{readyCount} de 6 modelos principais prontos</span></h3>
    <div className="ft-payment-pane-content ft-payment-results-grid" data-payment-renaming-results="true">
     {resultItems.map(item=><section key={item.id} data-preview-kind={item.id} aria-label={outputs.some(o=>o.id===item.id)?'Caixa de texto — '+item.label:item.label} className="ft-payment-comment-card ft-payment-result-card min-w-0 rounded-lg p-2">
      <div className="flex items-start gap-2"><h4 className="ft-payment-comment-heading min-w-0 flex-1 text-xs font-bold">{item.label}</h4>{item.ready?<CheckCircle2 size={16} className="shrink-0 text-emerald-300" aria-hidden="true"/>:<AlertCircle size={16} className="shrink-0 text-amber-300" aria-hidden="true"/>}</div>
      <p className={'text-[11px] font-semibold '+(item.ready?'text-emerald-300':'text-amber-300')}>{item.ready?'Pronto':'Conferir informações'}</p>
      <pre aria-label={item.id==='boleto'?'Nome do boleto no pagamento':'Prévia do texto — '+item.label} title="Texto completo; use Expandir para leitura em janela dedicada" className="ft-payment-comment-preview ft-payment-result-preview whitespace-pre-wrap break-words rounded-md border p-2 text-xs">{item.text||item.detail}</pre>
      {!item.ready&&item.text&&<p className="ft-payment-comment-caption text-[11px] line-clamp-2" title={item.detail}>{item.detail}</p>}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-1">
       <button type="button" aria-label={'Expandir '+item.label} onClick={()=>setExpandedResult(item.id)} className="ft-payment-result-toggle rounded border p-1.5"><Maximize2 size={14} aria-hidden="true"/></button>
       <button type="button" disabled={!item.text.trim()} onClick={()=>void copy(item.label,item.text)} className="ft-payment-comment-copy rounded-md px-2 py-1.5 text-xs font-bold disabled:opacity-40">{item.copyLabel}</button>
      </div>
     </section>)}
    </div>
   </section>
  </div>
  <div className="ft-payment-workbench-actions flex flex-wrap items-center justify-between gap-2 rounded-lg border p-2">
   <button type="button" onClick={restore} className="rounded border px-3 py-2 text-xs font-semibold">Restaurar dados</button>
   <div className="flex flex-wrap items-center gap-2">
    <span className="sr-only">Salvar todos os comentários. Um único salvamento inclui os quatro textos e a mesma observação.</span>
    <button type="button" onClick={copyAll} disabled={!savedEntries.some(e=>e.content.trim())} className="rounded border px-3 py-2 text-xs font-semibold">Copiar tudo</button>
    <button type="button" onClick={saveAll} disabled={!task||!onSaveMunicipalPaymentTexts||saveBlocked||savingPayment} className="rounded-lg border border-emerald-400 bg-emerald-800 px-4 py-2 text-xs font-bold text-white disabled:opacity-40">{savingPayment?(grouped?'Salvando textos…':'Salvando textos e pagamento…'):<>Salvar todos os {savedEntries.length} textos no processo</>}</button>
   </div>
  </div>
  <dialog ref={dialogRef} onClose={()=>setExpandedResult(null)} className="ft-payment-result-dialog rounded-xl border p-4" aria-label="Visualização completa do resultado">
   {selectedResult&&<div className="space-y-3">
    <div className="flex items-center justify-between gap-2"><h3 className="font-bold">{selectedResult.label}</h3><button type="button" aria-label="Fechar prévia" onClick={()=>setExpandedResult(null)} className="rounded border p-2"><X size={16}/></button></div>
    <pre className="whitespace-pre-wrap break-words rounded-lg border p-3 text-sm">{selectedResult.text||selectedResult.detail}</pre>
    <p className="text-xs">{selectedResult.detail}</p>
    {feedback&&<p role="status" className="text-xs">{feedback}</p>}
    <button type="button" disabled={!selectedResult.text.trim()} onClick={()=>void copy(selectedResult.label,selectedResult.text)} className="rounded border px-3 py-2 text-xs font-bold">Copiar texto completo</button>
   </div>}
  </dialog>
  <p className="text-[11px]">Os nomes são textos para renomeação; preserve a extensão original. {grouped?'Ao selecionar lançamentos ou várias parcelas, salvar registra somente os textos com subtotal, mantendo os dados originais.':'Salvar todos os textos também registra os dados no Controle de Pagamentos, sem registrar quitação.'}</p>
  {feedback&&<p role="status" className="rounded-lg border p-2 text-xs">{feedback}</p>}
  <TemporaryCommentShelf shelf={temporary} entries={savedEntries}/>
  <CommentSaveNotice feedback={saveFeedback} onClose={()=>setSaveFeedback(null)}/>
 </div>;
}
