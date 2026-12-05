import React,{useState} from 'react';
import {contingencyCalculation} from '../utils/contingencyCalculation';
import {ContingencyLocalSettings} from './ContingencyLocalSettings';

const money=(cents:number)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(cents/100);

/** No AccessContext, operational app, Firestore, cached processes or remote write APIs. Local visual preferences only. */
export function QuotaContingencyWorkspace({uid,onRetry,onLogout,busy=false}:{uid:string;onRetry:()=>void;onLogout:()=>void;busy?:boolean}){
 const [tab,setTab]=useState<'status'|'calculator'|'settings'>('status');
 const [base,setBase]=useState('0'),[deductions,setDeductions]=useState('0'),[installments,setInstallments]=useState('1');
 const result=contingencyCalculation(base,deductions,installments);
 return <main className="min-h-screen bg-slate-950 p-4 text-slate-100 sm:p-8" aria-label="Workspace de contingência FLOWTASK">
  <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-700 p-4">
   <div><p className="text-xs font-bold text-emerald-400">FLOWTASK</p><h1 className="text-xl font-bold">Workspace de contingência</h1></div>
   <button type="button" disabled={busy} onClick={onLogout} className="rounded-lg border border-slate-500 px-4 py-2 text-sm">Sair da conta</button>
  </header>
  <div className="mx-auto mt-4 max-w-6xl space-y-4">
   <section role="status" className="rounded-xl border border-amber-400/50 bg-amber-950/30 p-4">
    <h2 className="font-semibold text-amber-200">Identidade confirmada · acesso restrito</h2>
    <p className="mt-2 text-sm">O Firestore atingiu seu limite de leituras. A autenticação e a referência no Realtime Database estão disponíveis, mas as permissões operacionais não foram confirmadas.</p>
    <p className="mt-2 text-xs text-slate-300">Esta área não carrega processos, dados financeiros cadastrados, arquivos ou permissões em cache. As configurações visuais são locais e não alteram o banco.</p>
    <button type="button" disabled={busy} onClick={onRetry} className="mt-3 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white">Verificar disponibilidade do Firestore</button>
   </section>
   <nav aria-label="Ferramentas de contingência" className="flex flex-wrap gap-2">
    <button type="button" aria-pressed={tab==='status'} onClick={()=>setTab('status')} className={'rounded-lg border border-slate-600 px-4 py-2 text-sm '+(tab==='status'?'bg-slate-700':'')}>Visão geral</button>
    <button type="button" aria-pressed={tab==='calculator'} onClick={()=>setTab('calculator')} className={'rounded-lg border border-slate-600 px-4 py-2 text-sm '+(tab==='calculator'?'bg-slate-700':'')}>Calculadora avulsa</button>
    <button type="button" aria-pressed={tab==='settings'} onClick={()=>setTab('settings')} className={'rounded-lg border border-slate-600 px-4 py-2 text-sm '+(tab==='settings'?'bg-slate-700':'')}>Configurações locais</button>
   </nav>
   {tab==='status'?<section className="rounded-xl border border-slate-700 p-4">
    <h2 className="font-semibold">Disponibilidade das funcionalidades</h2>
    <dl className="mt-3 space-y-3 text-sm"><div className="flex justify-between gap-3"><dt>Identidade Firebase / Realtime Database</dt><dd className="text-emerald-300">Confirmada</dd></div><div className="flex justify-between gap-3"><dt>Cálculos manuais sem vínculo com processos</dt><dd className="text-emerald-300">Disponível</dd></div><div className="flex justify-between gap-3"><dt>Design Studio e Navigation Studio (locais)</dt><dd className="text-emerald-300">Disponíveis</dd></div><div className="flex justify-between gap-3"><dt>Processos, relatórios oficiais e arquivos</dt><dd className="text-amber-300">Indisponíveis</dd></div><div className="flex justify-between gap-3"><dt>Identity Manager, permissões e gravações</dt><dd className="text-amber-300">Indisponíveis</dd></div></dl>
   </section>:tab==='settings'?null:<section className="space-y-4 rounded-xl border border-slate-700 p-4">
    <h2 className="font-semibold">Simulação manual de saldo e parcelas</h2>
    <p className="text-xs text-slate-300">Apenas aritmética. Não representa cálculo oficial de distrato, não aplica parâmetros do sistema e não salva os valores. Não informe dados pessoais.</p>
    <div className="grid gap-3 sm:grid-cols-3">
     <label className="text-sm">Valor base (R$)<input type="number" min="0" step=".01" value={base} onChange={e=>setBase(e.target.value)} className="mt-1 block w-full rounded-lg border border-slate-600 bg-slate-900 p-2"/></label>
     <label className="text-sm">Total de descontos (R$)<input type="number" min="0" step=".01" value={deductions} onChange={e=>setDeductions(e.target.value)} className="mt-1 block w-full rounded-lg border border-slate-600 bg-slate-900 p-2"/></label>
     <label className="text-sm">Número de parcelas<input type="number" min="1" max="240" step="1" value={installments} onChange={e=>setInstallments(e.target.value)} className="mt-1 block w-full rounded-lg border border-slate-600 bg-slate-900 p-2"/></label>
    </div>
    {result?<dl className="grid gap-3 sm:grid-cols-2"><div><dt className="text-xs text-slate-300">Saldo aritmético</dt><dd className="text-lg font-bold">{money(result.balance)}</dd></div><div><dt className="text-xs text-slate-300">Total não negativo para simulação</dt><dd className="text-lg font-bold">{money(result.total)}</dd></div>{result.count>1&&<div><dt className="text-xs text-slate-300">Primeiras {result.count-1} parcelas</dt><dd className="font-semibold">{money(result.installment)}</dd></div>}<div><dt className="text-xs text-slate-300">Última parcela</dt><dd className="font-semibold">{money(result.last)}</dd></div></dl>:<p role="alert" className="text-sm text-amber-200">Informe valores válidos com até dois decimais e de 1 a 240 parcelas.</p>}
    <button type="button" onClick={()=>{setBase('0');setDeductions('0');setInstallments('1');}} className="rounded border border-slate-500 px-3 py-2 text-xs">Limpar cálculo</button>
   </section>}
   <div hidden={tab!=='settings'}>{tab==='settings'&&<ContingencyLocalSettings uid={uid}/>}</div>
  </div>
 </main>;
}
