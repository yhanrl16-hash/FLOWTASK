import React from 'react';
import {APP_VERSION} from '../services/releaseNotes';
const examples=[
 {number:'DEMO-001',kind:'Distrato Bilateral',stage:'Em conferência',progress:45},
 {number:'DEMO-002',kind:'Cancelamento Administrativo',stage:'Aguardando aprovação',progress:70},
 {number:'DEMO-003',kind:'Reaproveitamento de Crédito',stage:'Finalizado',progress:100},
];
export function PublicDemoView({onLogin}:{onLogin:()=>void}){
 return <main className="min-h-screen bg-slate-100 text-slate-900">
  <header className="border-b bg-white px-6 py-5 flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-black text-indigo-800">FLOWTASK <span className="text-xs text-slate-500">v{APP_VERSION}</span></h1><p className="text-xs text-slate-500">Ambiente público de demonstração — dados fictícios</p></div><button onClick={onLogin} className="rounded-lg bg-indigo-700 px-4 py-2 font-semibold text-white">Entrar com conta autorizada</button></header>
  <section className="mx-auto max-w-5xl space-y-6 px-5 py-9">
   <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5"><h2 className="text-xl font-bold">Demonstração segura</h2><p className="mt-2 text-sm">Exemplos fictícios, sem CPF, CNPJ, nomes de clientes, contratos, documentos, valores financeiros, IDs reais, planilhas ou conexão aos processos do Firestore. Este ambiente é somente visualização.</p></div>
   <div className="grid gap-4 sm:grid-cols-3">{[{label:'Processos fictícios',value:'3'},{label:'Etapas ilustrativas',value:'3'},{label:'Dados reais expostos',value:'0'}].map(x=><div key={x.label} className="rounded-xl border bg-white p-5 shadow-sm"><div className="text-sm text-slate-500">{x.label}</div><div className="mt-2 text-3xl font-bold text-indigo-700">{x.value}</div></div>)}</div>
   <h2 className="text-lg font-bold">Exemplos de acompanhamento</h2>
   <div className="grid gap-4 md:grid-cols-3">{examples.map(e=><article key={e.number} className="rounded-xl border bg-white p-5 shadow-sm"><p className="font-mono text-xs text-slate-500">{e.number} · EXEMPLO FICTÍCIO</p><h3 className="mt-2 font-bold">{e.kind}</h3><p className="mt-3 text-sm">{e.stage}</p><div className="mt-3 h-2 rounded bg-slate-100"><div className="h-2 rounded bg-indigo-600" style={{width:e.progress+'%'}}/></div></article>)}</div>
   <p className="text-xs text-slate-500">© 2026 FLOWTASK · Idealizado por Yhan Lopes · Desenvolvido com auxílio de Inteligência Artificial (ChatGPT/OpenAI).</p>
  </section>
 </main>;
}
