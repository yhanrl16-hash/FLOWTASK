import React,{useState} from 'react';
import type {ProcessTask} from '../types';
import {useSessionDraftState} from '../hooks/useSessionDraftState';
import {formatBoletoReceitaName,type BoletoReceitaNameFields} from '../utils/attachmentFilename';

const initialFields=(task?:ProcessTask):BoletoReceitaNameFields=>({
 quadra:task?.quadra||'',
 lote:task?.lote||'',
 obra:task?.enterprise||task?.loteamento||'',
 receitaAnoInicial:'',
 receitaAnoFinal:'',
 vencimento:'',
});

/** Modelo independente dos comentários financeiros: gera apenas nome de arquivo. */
export function BoletoReceitaRenamer({task,userId}:{
 task?:ProcessTask;
 userId:string;
}){
 const draftScope='comment-generator:boleto-receita:'+(task?.id||'sem-processo');
 const [fields,setFields]=useSessionDraftState<BoletoReceitaNameFields>(
  userId,draftScope,'fields',()=>initialFields(task),
 );
 const [message,setMessage]=useState('');
 const change=(key:keyof BoletoReceitaNameFields,value:string)=>{
  setFields(previous=>({...previous,[key]:value}));
  setMessage('');
 };
 let result='';
 let validation='';
 try{result=formatBoletoReceitaName(fields);}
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
   <h2 className="text-base font-bold text-indigo-950">Renomeação de boleto — Receita</h2>
   <p className="mt-1 text-xs text-slate-700">
    Modelo: BOLETO QD XX LT XX OBRA RECEITA XXXX A XXXX VENC DD-MM-AAAA.
    Quadra, lote e obra são sugeridos a partir do processo; informe o período da receita e o vencimento.
    O nome não é salvo automaticamente nem altera o arquivo original.
   </p>
  </div>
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
   <label className="text-xs font-bold text-slate-800">Obra / Empreendimento *
    <input aria-label="Obra do boleto de receita" type="text" required maxLength={100}
     value={fields.obra} onChange={event=>change('obra',event.target.value)}
     placeholder="Ex.: Jardim das Palmeiras"
     className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm text-slate-900"/>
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
