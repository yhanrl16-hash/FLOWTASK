import React,{useEffect,useMemo,useState} from 'react';
import {fetchSecureGithubHistory} from '../services/githubHistory';
import {mergeSystemUpdates,type BuildUpdate} from '../content/systemUpdateJournal';
import type {HistoryPullRequest} from '../utils/githubHistoryEditorReport';
declare const __FLOWTASK_BUILD_UPDATES__:BuildUpdate[];
const built=typeof __FLOWTASK_BUILD_UPDATES__==='undefined'?[]:__FLOWTASK_BUILD_UPDATES__;
export function SystemUpdatesView(){
 const [history,setHistory]=useState<HistoryPullRequest[]>([]);
 const [status,setStatus]=useState('Carregando catálogo privado…');
 const [limit,setLimit]=useState(30);
 useEffect(()=>{
  let active=true;
  fetchSecureGithubHistory().then(value=>{
   if(!active)return;
   const data=value as {repository?:string;pullRequests?:HistoryPullRequest[];generatedAt?:string};
   if(data.repository!=='yhanrl16-hash/FLOWTASK'||!Array.isArray(data.pullRequests))throw Error('Catálogo inválido');
   setHistory(data.pullRequests);
   setStatus(data.generatedAt?'Catálogo técnico gerado em '+new Date(data.generatedAt).toLocaleString('pt-BR'):'Catálogo técnico disponível.');
  }).catch(()=>{if(active)setStatus('Catálogo privado indisponível. Exibindo registros recuperados e identificados no build.');});
  return()=>{active=false;};
 },[]);
 const updates=useMemo(()=>mergeSystemUpdates(history,built),[history]);
 return <section aria-label="Atualizações do sistema" className="space-y-3 rounded-xl border border-neutral-700 p-4">
  <h2 className="text-lg font-bold">Atualizações do sistema</h2>
  <p className="text-xs opacity-80">Uma entrada por PR integrada à main. Recompilações, tentativas e merges já registrados não criam novas entradas. A presença no build não comprova testes nem publicação de regras externas.</p>
  <p role="status" className="text-xs">{status}</p>
  <p className="text-xs">{updates.length} atualizações identificadas</p>
  <div className="space-y-2">{updates.slice(0,limit).map(row=><article key={row.id} className="rounded-lg border border-neutral-700 p-3">
   <div className="flex flex-wrap items-center justify-between gap-2"><strong className="text-sm">#{row.pr} — {row.title}</strong><span className="text-xs">{row.includedInBuild?'Incluída no build':'Integrada · build não confirmado'}</span></div>
   <p className="mt-1 text-xs opacity-80">{row.date?new Date(row.date.length===10?row.date+'T12:00:00-03:00':row.date).toLocaleDateString('pt-BR',{timeZone:'America/Araguaina'}):'Data indisponível'}</p>
  </article>)}</div>
  {updates.length>limit&&<button type="button" onClick={()=>setLimit(n=>n+30)} className="rounded border px-3 py-2 text-xs">Mostrar mais atualizações</button>}
 </section>;
}
