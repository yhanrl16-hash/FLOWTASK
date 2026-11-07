import {SearchableSelect} from './SearchableSelect';
import {boletoObraOptions} from '../utils/boletoObraOptions';
import {BOLETO_RECEITA_SETTINGS_EVENT,loadBoletoReceitaSettings} from '../utils/boletoReceitaSettings';
import {buildPaymentBoletoName,emptyPaymentBoletoFields,paymentBoletoAttempted,paymentBoletoValues,type PaymentBoletoFields} from '../utils/paymentBoletoName';
import {CommentSupplierSelect} from './CommentSupplierSelect';
import {CommentSaveNotice,type CommentSaveFeedback} from './CommentSaveNotice';
import {addCommentSupplier,commentSupplierOptions,loadCommentSuppliers,saveCommentSuppliers} from '../utils/commentSuppliers';
import React,{useEffect,useMemo,useState} from 'react';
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
export function MunicipalTitleFeeGenerator({task,tasks=[],userId,onSaveAllGeneratedComments}:{task?:ProcessTask;tasks?:ProcessTask[];userId:string;onSaveAllGeneratedComments?:(taskId:string,entries:ReadonlyArray<{model:string;content:string}>)=>boolean}){
 const [values,setValues]=useSessionDraftState(userId,`municipal-fee:${task?.id||'manual'}`,'values',()=>defaultMunicipalFeeValues(task));
 const [boletoFields,setBoletoFields]=useSessionDraftState<PaymentBoletoFields>(userId,`municipal-fee:${task?.id||'manual'}`,'boletoFields',emptyPaymentBoletoFields);
 const [boletoSettings,setBoletoSettings]=useState(loadBoletoReceitaSettings);
 const boletoObraId=React.useId(),boletoReceitaId=React.useId();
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
 const boletoData=paymentBoletoValues(values,boletoFields,task);
 const boletoWorks=boletoObraOptions(tasks,catalog.options.enterprise||[],boletoData.obra);
 const boletoAttempted=paymentBoletoAttempted(boletoFields);
 const boletoResult=useMemo(()=>{
  if(!boletoAttempted)return {name:'',error:''};
  try{return {name:buildPaymentBoletoName(values,boletoFields,task,boletoSettings.template),error:''};}
  catch(error){return {name:'',error:error instanceof Error?error.message:'Não foi possível gerar o nome do boleto.'};}
 },[values,boletoFields,task,boletoSettings.template,boletoAttempted]);
 const savedEntries=[
  ...outputs.map(item=>({model:item.label,content:item.text.trim()})),
  ...(boletoResult.name?[{model:'Renomeação — boleto de receita',content:boletoResult.name}]:[]),
 ];
 const saveBlocked=outputs.length!==4||outputs.some(item=>!item.text.trim())||(boletoAttempted&&!boletoResult.name);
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
   setSaveFeedback({type:'error',message:'Confira os comentários e os dados do boleto. O vencimento do boleto é obrigatório para incluir a renomeação. Nenhum comentário foi alterado.'});
   return;
  }
  const entries=savedEntries;
  try{
   const success=onSaveAllGeneratedComments(task.id,entries);
   setFeedback('');
   setSaveFeedback(success
    ?{type:'success',message:`Todos os ${entries.length} textos foram registrados no processo ${task.processNumber}: comentário público, histórico a pagar, histórico pago, modelo de nome de arquivo e, quando preenchida, renomeação do boleto. Os comentários anteriores foram preservados. A sincronização com o Firestore ocorre separadamente.`}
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
 return <div className="space-y-5">
  <section className="rounded-xl border border-indigo-200 bg-indigo-50 p-4 sm:p-5">
   <h2 className="text-base font-bold text-indigo-950">Pagamentos — comentário, histórico e arquivo</h2>
   <p className="mt-1 text-xs leading-5 text-indigo-800">Preencha os dados abaixo uma única vez para gerar o comentário público, os dois históricos contábeis e o padrão de renomeação do arquivo. Campos existentes no processo selecionado são preenchidos automaticamente, mas podem ser corrigidos.</p>
   <p className="mt-2 text-xs text-indigo-900">Fornecedor = opção selecionada na lista; você pode cadastrar outra prefeitura, empresa ou prestador; o código aparece somente no título, nunca no texto para copiar. Variável <code>[PGTO_NOMEFORNECEDOR]</code>. Documento/NF = <code>[PGTO_NUMNF]</code>. Todos os textos são salvos juntos somente ao acionar o botão de salvamento.</p>
  </section>
  <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
   <h3 className="text-sm font-bold text-slate-800">Dados compartilhados para comentários e renomeação de boletos</h3>
   <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
      : <label key={field.key} className="min-w-0 text-xs font-semibold text-slate-700">
          {field.label}
          <input
           aria-label={field.label}
           type={field.type||'text'}
           inputMode={field.key==='valor'?'decimal':undefined}
           value={values[field.key]}
           onChange={event=>change(field.key,event.target.value)}
           placeholder={field.placeholder}
           maxLength={field.key==='numeroDocumento'||field.key==='numeroProcessoPagamento'?80:160}
           className="mt-1 block w-full min-w-0 rounded-lg border border-slate-300 bg-white p-2 text-sm font-normal text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </label>
     )}
   </div>
   <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
    <p className="text-xs text-slate-600">Valor em reais (ex.: 46,10). Data para o arquivo: DD-MM-AAAA. Campos não preenchidos são omitidos do texto final.</p>
    <button type="button" onClick={()=>{setValues(defaultMunicipalFeeValues(task));setBoletoFields(emptyPaymentBoletoFields());setFeedback('Campos restaurados com os dados disponíveis do processo.');}} className="rounded-md border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">Restaurar dados</button>
   </div>
  </section>
  <section aria-label="Renomeação de boletos integrada ao pagamento" className="space-y-3 rounded-xl border border-indigo-300 bg-white p-4 sm:p-5">
   <div>
    <h3 className="text-sm font-bold text-indigo-950">Renomeação dos boletos — no mesmo pagamento</h3>
    <p className="mt-1 text-xs leading-5 text-slate-600">Quadra e lote vêm dos dados acima. Obra, receita e período aproveitam os dados do processo e podem ser corrigidos aqui. O vencimento do boleto é diferente da data de pagamento.</p>
   </div>
   <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
    <label className="min-w-0 text-xs font-semibold text-slate-800">Obra do boleto
     <input aria-label="Obra do boleto no pagamento" type="text" list={boletoObraId} maxLength={100} value={boletoData.obra} onChange={event=>updateBoleto('obra',event.target.value)} placeholder="Ex.: A5" className="mt-1 block w-full min-w-0 rounded-lg border border-slate-300 bg-white p-2 text-sm font-normal text-slate-900"/>
     <datalist id={boletoObraId}>{boletoWorks.map(item=><option key={item.value} value={item.value}>{item.label}</option>)}</datalist>
    </label>
    <label className="min-w-0 text-xs font-semibold text-slate-800">Tipo de receita do boleto
     <input aria-label="Tipo de receita do boleto no pagamento" type="text" list={boletoReceitaId} maxLength={100} value={boletoData.receitaTipo} onChange={event=>updateBoleto('receitaTipo',event.target.value)} placeholder="Ex.: IPTU, LIXO, CIP" className="mt-1 block w-full min-w-0 rounded-lg border border-slate-300 bg-white p-2 text-sm font-normal text-slate-900"/>
     <datalist id={boletoReceitaId}>{boletoSettings.revenueTypes.map(item=><option key={item} value={item}/>)}</datalist>
    </label>
    <label className="min-w-0 text-xs font-semibold text-slate-800">Ano inicial da receita
     <input aria-label="Ano inicial do boleto no pagamento" type="text" inputMode="numeric" maxLength={4} value={boletoData.receitaAnoInicial} onChange={event=>updateBoleto('anoInicial',event.target.value)} placeholder="Ex.: 2025" className="mt-1 block w-full min-w-0 rounded-lg border border-slate-300 bg-white p-2 text-sm font-normal text-slate-900"/>
    </label>
    <label className="min-w-0 text-xs font-semibold text-slate-800">Ano final da receita
     <input aria-label="Ano final do boleto no pagamento" type="text" inputMode="numeric" maxLength={4} value={boletoData.receitaAnoFinal} onChange={event=>updateBoleto('anoFinal',event.target.value)} placeholder="Ex.: 2026" className="mt-1 block w-full min-w-0 rounded-lg border border-slate-300 bg-white p-2 text-sm font-normal text-slate-900"/>
    </label>
    <label className="min-w-0 text-xs font-semibold text-slate-800">Vencimento do boleto
     <input aria-label="Vencimento do boleto no pagamento" type="date" value={boletoFields.vencimento} onChange={event=>updateBoleto('vencimento',event.target.value)} className="mt-1 block w-full min-w-0 rounded-lg border border-slate-300 bg-white p-2 text-sm font-normal text-slate-900"/>
    </label>
    <label className="min-w-0 text-xs font-semibold text-slate-800 sm:col-span-2 lg:col-span-3">Informações adicionais do boleto (opcional)
     <textarea aria-label="Complemento do nome do boleto" rows={2} maxLength={80} value={boletoFields.complemento} onChange={event=>updateBoleto('complemento',event.target.value)} placeholder="Ex.: 2ª VIA, PARCELA 03, BOLETO ATUALIZADO" className="mt-1 block w-full min-w-0 rounded-lg border border-slate-300 bg-white p-2 text-sm font-normal text-slate-900"/>
    </label>
   </div>
   <div className="space-y-2">
    <h4 className="text-xs font-bold text-indigo-950">Prévia da renomeação do boleto</h4>
    <pre aria-label="Nome do boleto no pagamento" className="whitespace-pre-wrap break-words rounded-xl bg-slate-950 p-3 font-mono text-xs leading-6 text-emerald-200">{boletoResult.name||'Preencha o vencimento do boleto e os demais dados necessários para gerar o nome.'}</pre>
    {boletoResult.error&&<p role="alert" className="text-xs text-amber-900">{boletoResult.error}</p>}
    <p className="text-xs text-slate-600">{boletoResult.name?'O nome acima será incluído no mesmo salvamento dos comentários.':'Sem um nome válido de boleto, somente os quatro textos originais são salvos.'} O arquivo não é renomeado automaticamente; preserve a extensão original (.pdf, por exemplo).</p>
    <button type="button" disabled={!boletoResult.name} onClick={()=>void copy('Nome do boleto',boletoResult.name)} className="rounded-lg bg-indigo-700 px-3 py-2 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-40">Copiar nome do boleto</button>
   </div>
  </section>
  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-300 bg-indigo-50 p-4">
   <div>
    <p className="text-sm font-extrabold text-indigo-950">Salvar todos os comentários</p>
    <p className="mt-1 text-xs text-indigo-900">Um único salvamento inclui os quatro textos originais e, se o boleto estiver preenchido e validado, também o nome detalhado para renomeação. O arquivo original não é renomeado.</p>
   </div>
   <button type="button" onClick={saveAll} disabled={!task||!onSaveAllGeneratedComments||saveBlocked} className="rounded-lg border border-emerald-400 bg-emerald-800 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-40">
    Salvar todos os {savedEntries.length} textos no processo
   </button>
  </div>
  <div className="grid gap-4 lg:grid-cols-2">
   {outputs.map(item=><section key={item.id} className="min-w-0 space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
     <div className="flex flex-wrap items-start justify-between gap-2">
      <h3 className="text-sm font-bold text-slate-800">{item.label}{prefeitura?.codigo?` — CÓD. ${prefeitura.codigo}`:''}{task?.clientName?.trim()?` — ${task.clientName.trim()}`:''}</h3>
      <button
       type="button"
       onClick={()=>void copy(item.label,item.text)}
       title={`Copiar ${item.label.toLowerCase()} disponível na prévia`}
       className="rounded-lg bg-indigo-700 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-600 disabled:cursor-not-allowed disabled:opacity-40">
       {item.id==='arquivo'?'Copiar nome do arquivo':'Copiar texto'}
      </button>

     </div>
     <pre className="min-h-24 whitespace-pre-wrap break-words rounded-lg border border-slate-500 bg-slate-950 p-3 font-mono text-xs leading-6 text-emerald-200">{item.text}</pre>
     {item.missing.length>0
      ? <p className="text-xs leading-5 text-amber-800">Confira os valores informados: {item.missing.map(key=>MUNICIPAL_FEE_FIELDS.find(f=>f.key===key)?.label||key).join(' · ')}.</p>
      : <p className="text-xs font-semibold text-emerald-700">{item.text.trim()?'Texto pronto para conferência e cópia.':'Preencha os dados que deseja incluir no texto.'}</p>}
    </section>)}
  </div>
  <p className="text-xs leading-5 text-slate-500">
   O nome gerado é apenas o texto para renomeação: mantenha a extensão original do arquivo (por exemplo, .pdf).
   Verifique os dados, a conferência financeira e a documentação antes de efetuar pagamentos; gerar um comentário não registra quitação.
  </p>
  {feedback&&<p role="status" className="rounded-lg bg-blue-50 p-3 text-sm text-blue-900">{feedback}</p>}
  <CommentSaveNotice feedback={saveFeedback} onClose={()=>setSaveFeedback(null)}/>
 </div>;
}
