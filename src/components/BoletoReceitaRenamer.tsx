import React,{useEffect,useId,useState} from 'react';
import {BoletoReceitaTemplateSettings} from './BoletoReceitaTemplateSettings';
import {BOLETO_RECEITA_SETTINGS_EVENT,loadBoletoReceitaSettings} from '../utils/boletoReceitaSettings';
import {SearchableSelect} from './SearchableSelect';
import {useFormCatalog} from './ConfiguredProcessFields';
import {boletoObraOptions} from '../utils/boletoObraOptions';
import {findCompanyWork} from '../services/companyWorks';
import type {ProcessTask} from '../types';
import {useSessionDraftState} from '../hooks/useSessionDraftState';
import {formatBoletoReceitaName,type BoletoReceitaNameFields} from '../utils/attachmentFilename';

const initialFields=(task?:ProcessTask):BoletoReceitaNameFields=>({
 quadra:task?.quadra||'',
 lote:task?.lote||'',
 obra:task?.enterprise||task?.loteamento||'',
 receitaTipo:'',
 receitaAnoInicial:'',
 receitaAnoFinal:'',
 vencimento:'',
});

/** Modelo independente dos comentários financeiros: gera apenas nome de arquivo. */
export function BoletoReceitaRenamer({task,userId,tasks=[],isAdmin=false}:{
 task?:ProcessTask;
 userId:string;
 tasks?:ProcessTask[];
 isAdmin?:boolean;
}){
 const draftScope='comment-generator:boleto-receita:'+(task?.id||'sem-processo');
 const [savedFields,setFields]=useSessionDraftState<BoletoReceitaNameFields>(
  userId,draftScope,'fields',()=>initialFields(task),
 );
 // Rascunhos de versões antigas não contêm o tipo de receita; completar sem perder dados.
 const fields={...initialFields(task),...savedFields};
 const [message,setMessage]=useState('');
 const [showSettings,setShowSettings]=useState(false);
 const [settings,setSettings]=useState(loadBoletoReceitaSettings);
 useEffect(()=>{
  const update=()=>setSettings(loadBoletoReceitaSettings());
  window.addEventListener(BOLETO_RECEITA_SETTINGS_EVENT,update);
  return ()=>window.removeEventListener(BOLETO_RECEITA_SETTINGS_EVENT,update);
 },[]);
 const catalog=useFormCatalog();
 const obraOptions=boletoObraOptions(tasks,catalog.options.enterprise||[],fields.obra);
 const obraConfigurada=findCompanyWork(fields.obra,'workCode');
 const receitaListId=useId();
 const receitaOptions=Array.from(new Set([
  ...settings.revenueTypes,
  ...catalog.costTypes.filter(type=>type.active).map(type=>type.label),
 ].map(label=>label.trim()).filter(Boolean)));

 const change=(key:keyof BoletoReceitaNameFields,value:string)=>{
  setFields(previous=>({...previous,[key]:value}));
  setMessage('');
 };
 let result='';
 let validation='';
 try{result=formatBoletoReceitaName(fields,settings.template);}
 catch(error){validation=error instanceof Error?error.message:'Confira os dados informados.';}

 const copy=async()=>{
  if(!result){setMessage(validation||'Preencha os dados do boleto para gerar o nome.');return;}
  try{
   await navigator.clipboard.writeText(result);
   setMessage('Nome do boleto copiado. Preserve a extensão original do arquivo ao renomeá-lo.');
  }catch{
   setMessage('Não foi possível copiar automaticamente. Selecione o texto na prévia.');
  }
 };
 return <section className="space-y-4 rounded-xl border border-indigo-200 bg-indigo-50/50 p-4"
  aria-label="Renomeação de boleto de receita">
  <div>
   <div className="flex flex-wrap items-center justify-between gap-2">
    <h2 className="text-base font-bold text-indigo-950">Renomeação de boleto — Receita</h2>
    {isAdmin&&<button type="button" aria-expanded={showSettings} onClick={()=>setShowSettings(value=>!value)} className="rounded-lg border border-indigo-400 bg-indigo-800 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-700">{showSettings?'Fechar configurações':'Editar configurações do boleto'}</button>}
   </div>
   <p className="mt-1 text-xs text-slate-700">
    Escolha uma obra cadastrada no FLOWTASK ou digite outra. Informe o tipo de receita (IPTU, LIXO ou outros), o período e o vencimento.
    O padrão do nome é editável nas configurações; o período de um único ano continua sem repetição.
    O nome não é salvo automaticamente nem altera o arquivo original.
   </p>
  </div>
  {showSettings&&isAdmin&&<BoletoReceitaTemplateSettings isAdmin onClose={()=>setShowSettings(false)}/>}
  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
   <label className="text-xs font-bold text-slate-800">Quadra *
    <input aria-label="Quadra do boleto de receita" type="text" required maxLength={100}
     value={fields.quadra} onChange={event=>change('quadra',event.target.value)}
     placeholder="Ex.: 05"
     className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm text-slate-900"/>
   </label>
   <label className="text-xs font-bold text-slate-800">Lote *
    <input aria-label="Lote do boleto de receita" type="text" required maxLength={100}
     value={fields.lote} onChange={event=>change('lote',event.target.value)}
     placeholder="Ex.: 12"
     className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm text-slate-900"/>
   </label>
   <div className="space-y-2">
    <label className="block text-xs font-bold text-slate-800">Selecionar obra / empreendimento existente
     <SearchableSelect aria-label="Selecionar obra cadastrada no FLOWTASK"
      value={fields.obra} onChange={event=>change('obra',event.target.value)}
      className="mt-1 w-full rounded-lg border border-slate-500 bg-slate-900 p-2.5 text-sm text-white">
      <option value="">Selecione uma obra cadastrada</option>
      {obraOptions.map(option=><option value={option.value} key={option.value}>{option.label}</option>)}
     </SearchableSelect>
    </label>
    <label className="block text-xs font-bold text-slate-800">Obra no nome do boleto (editável) *
     <input aria-label="Obra do boleto de receita" type="text" required maxLength={100}
      value={fields.obra} onChange={event=>change('obra',event.target.value)}
      placeholder="Ex.: A3"
      className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm text-slate-900"/>
    </label>
    {obraConfigurada&&<p className="text-[11px] font-medium text-indigo-950">Município configurado: {obraConfigurada.city}/{obraConfigurada.uf} · {obraConfigurada.loteamento}</p>}
   </div>
   <label className="text-xs font-bold text-slate-800">Tipo de receita *
    <input aria-label="Tipo de receita do boleto" list={receitaListId} type="text" required maxLength={100}
     value={fields.receitaTipo} onChange={event=>change('receitaTipo',event.target.value)}
     placeholder="Ex.: IPTU, LIXO, CIP ou outros"
     className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm text-slate-900"/>
    <datalist id={receitaListId}>
     {receitaOptions.map(option=><option key={option} value={option}/>)}
    </datalist>
    <span className="mt-1 block text-[11px] font-normal text-slate-600">Escolha uma sugestão ou digite outro tipo de receita.</span>
   </label>
   <label className="text-xs font-bold text-slate-800">Receita — ano inicial *
    <input aria-label="Ano inicial da receita" type="text" inputMode="numeric" required maxLength={4}
     value={fields.receitaAnoInicial} onChange={event=>change('receitaAnoInicial',event.target.value)}
     placeholder="2025"
     className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm text-slate-900"/>
   </label>
   <label className="text-xs font-bold text-slate-800">Receita — ano final *
    <input aria-label="Ano final da receita" type="text" inputMode="numeric" required maxLength={4}
     value={fields.receitaAnoFinal} onChange={event=>change('receitaAnoFinal',event.target.value)}
     placeholder="2026"
     className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm text-slate-900"/>
   </label>
   <label className="text-xs font-bold text-slate-800">Vencimento do boleto *
    <input aria-label="Vencimento do boleto de receita" type="date" required
     value={fields.vencimento} onChange={event=>change('vencimento',event.target.value)}
     className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm text-slate-900"/>
   </label>
  </div>
  <div>
   <h3 className="mb-2 text-sm font-bold text-indigo-950">Prévia do nome do boleto</h3>
   <p className="mb-2 break-words text-[11px] text-slate-600">Padrão ativo: {settings.template}</p>
   <pre aria-label="Prévia da renomeação do boleto de receita"
    className="whitespace-pre-wrap break-words rounded-xl bg-slate-900 p-4 font-mono text-sm leading-6 text-emerald-300">
    {result||'Preencha os campos obrigatórios para gerar o nome do boleto.'}
   </pre>
   {!result&&<p className="mt-2 text-xs text-amber-900">{validation}</p>}
  </div>
  <div className="flex flex-wrap gap-2">
   <button type="button" onClick={copy}
    className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-600">
    Copiar nome do boleto
   </button>
   <button type="button" onClick={()=>{setFields(initialFields(task));setMessage('Campos restaurados.');}}
    className="rounded-lg border border-slate-400 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50">
    Restaurar dados do processo
   </button>
  </div>
  {message&&<p role="status" className="text-xs font-semibold text-slate-700">{message}</p>}
 </section>;
}
