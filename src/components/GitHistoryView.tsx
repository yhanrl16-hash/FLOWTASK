import React,{useEffect,useMemo,useState} from 'react';
import {GitCommitHorizontal,GitMerge,ExternalLink,RefreshCw,AlertTriangle} from 'lucide-react';
import {fetchSecureGithubHistory} from '../services/githubHistory';

type PR={number:number;title:string;state:'open'|'closed'|'merged'|'unknown';draft:boolean;createdAt:string|null;updatedAt:string|null;closedAt:string|null;mergedAt:string|null;author:string;base:string;head:string;headSha:string;mergeCommitSha:string;commits:number|null;files:number|null;additions:number|null;deletions:number|null;url:string};
type Commit={sha:string;subject:string;author:string;committer:string;authoredAt:string|null;committedAt:string|null;parents:string[];prNumber:number|null;url:string};
type History={schemaVersion:number;repository:string;generatedAt:string|null;coverage:{commitsComplete:boolean;pullRequestsComplete:boolean;commitsSource:string;pullRequestsSource:string;note:string};commits:Commit[];pullRequests:PR[]};
const PER_PAGE=18;
const TZ='America/Araguaina';
const dateFormatter=new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'medium',timeZone:TZ,hour12:false});
const dayFormatter=new Intl.DateTimeFormat('sv-SE',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:TZ});
function dateText(value:string|null|undefined){
 if(!value)return 'Não informado';
 const d=new Date(value);return Number.isNaN(d.getTime())?'Data inválida':dateFormatter.format(d);
}
function dayKey(value:string|null|undefined){
 if(!value)return '';
 const d=new Date(value);return Number.isNaN(d.getTime())?'':dayFormatter.format(d);
}
function numberText(value:number|null|undefined){return typeof value==='number'&&Number.isFinite(value)?value.toLocaleString('pt-BR'):'Não informado';}
function validHistory(data:unknown):data is History{
 if(!data||typeof data!=='object')return false;
 const x=data as Partial<History>;
 return x.schemaVersion===1&&x.repository==='yhanrl16-hash/FLOWTASK'&&Array.isArray(x.commits)&&Array.isArray(x.pullRequests)&&!!x.coverage&&typeof x.coverage.commitsComplete==='boolean'&&typeof x.coverage.pullRequestsComplete==='boolean';
}
function stateLabel(state:PR['state']){
 return state==='merged'?'Mesclado':state==='open'?'Aberto':state==='closed'?'Fechado sem mesclagem':'Estado não informado';
}
function statusStyle(state:PR['state']){
 return state==='merged'?'border-emerald-700 bg-emerald-950 text-emerald-200':state==='open'?'border-blue-700 bg-blue-950 text-blue-200':'border-slate-600 bg-slate-800 text-slate-300';
}
function applyOrder<T>(items:T[],order:'asc'|'desc'):T[]{return order==='asc'?items.slice().reverse():items;}
function safeLink(kind:'pull'|'commit',id:string){
 return 'https://github.com/yhanrl16-hash/FLOWTASK/'+kind+'/'+id;
}
export function GitHistoryView(){
 const [history,setHistory]=useState<History|null>(null);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 const [reload,setReload]=useState(0);
 const [category,setCategory]=useState<'prs'|'commits'>('prs');
 const [search,setSearch]=useState('');
 const [status,setStatus]=useState('all');
 const [from,setFrom]=useState('');
 const [to,setTo]=useState('');
 const [page,setPage]=useState(1);
 const [order,setOrder]=useState<'desc'|'asc'>('desc');
 useEffect(()=>{
  let cancelled=false;
  setLoading(true);setError('');
  fetchSecureGithubHistory().then(payload=>{
   if(cancelled)return;
   if(!validHistory(payload))throw Error('Formato do catálogo inválido.');
   setHistory(payload);setLoading(false);
  }).catch(e=>{
   if(!cancelled){setError(e instanceof Error?e.message:String(e));setLoading(false);}
  });
  return ()=>{cancelled=true;};
 },[reload]);
 const filtered=useMemo(()=>{
  if(!history)return [];
  const query=search.toLocaleLowerCase('pt-BR').trim();
  if(category==='prs')return applyOrder(history.pullRequests.filter(p=>{
   if(status!=='all'&&p.state!==status)return false;
   const haystack=[p.number,p.title,p.author,p.head,p.base,p.headSha,p.mergeCommitSha].join(' ').toLocaleLowerCase('pt-BR');
   if(query&&!haystack.includes(query))return false;
   const day=dayKey(p.createdAt||p.mergedAt||p.updatedAt);
   return (!from||(day!==''&&day>=from))&&(!to||(day!==''&&day<=to));
  }),order);
  return applyOrder(history.commits.filter(c=>{
   const haystack=[c.sha,c.subject,c.author,c.committer,c.prNumber||''].join(' ').toLocaleLowerCase('pt-BR');
   if(query&&!haystack.includes(query))return false;
   const day=dayKey(c.committedAt);
   return (!from||(day!==''&&day>=from))&&(!to||(day!==''&&day<=to));
  }),order);
 },[history,category,search,status,from,to,order]);
 const pages=Math.max(1,Math.ceil(filtered.length/PER_PAGE));
 const currentPage=Math.min(page,pages);
 const visible=filtered.slice((currentPage-1)*PER_PAGE,currentPage*PER_PAGE);
 const clean=()=>{setSearch('');setStatus('all');setFrom('');setTo('');setOrder('desc');setPage(1);};
 if(loading)return <p role="status" className="rounded-xl border border-slate-700 bg-slate-900 p-5 text-sm text-slate-200">Carregando histórico do GitHub...</p>;
 if(error||!history)return <div role="alert" className="rounded-xl border border-amber-700 bg-slate-900 p-5 text-sm text-slate-200"><strong className="text-amber-200">Histórico indisponível.</strong><p className="mt-2">{error||'Não há dados.'} Nenhuma data ou mudança foi presumida. A consulta exige que o histórico tenha sido sincronizado no Firestore e que as regras de leitura autorizada estejam publicadas.</p><button type="button" className="mt-3 rounded-lg bg-indigo-600 px-4 py-2 text-white" onClick={()=>setReload(n=>n+1)}>Tentar novamente</button></div>;
 const complete=history.coverage.pullRequestsComplete&&history.coverage.commitsComplete;
 return <section aria-label="Histórico de alterações técnicas" className="space-y-4">
  <header className="rounded-xl border border-slate-700 bg-slate-900 p-4 text-slate-100 sm:p-5">
   <div className="flex flex-wrap items-start justify-between gap-3">
    <div><h2 className="text-lg font-bold text-white">Histórico técnico do FLOWTASK</h2><p className="mt-1 text-sm text-slate-300">Alterações do GitHub desde o início do histórico acessível, separadas de lançamentos oficiais.</p></div>
    <button type="button" onClick={()=>setReload(n=>n+1)} className="inline-flex items-center gap-2 rounded-lg border border-slate-600 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"><RefreshCw size={14}/>Recarregar catálogo</button>
   </div>
   <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
    <div className="rounded-lg border border-slate-700 bg-slate-950 p-3"><strong className="block text-2xl text-cyan-200">{numberText(history.pullRequests.length)}</strong><span className="text-xs text-slate-400">PRs catalogados</span></div>
    <div className="rounded-lg border border-slate-700 bg-slate-950 p-3"><strong className="block text-2xl text-cyan-200">{numberText(history.commits.length)}</strong><span className="text-xs text-slate-400">Commits catalogados</span></div>
    <div className="col-span-2 rounded-lg border border-slate-700 bg-slate-950 p-3 sm:col-span-1"><strong className="block text-sm text-white">{complete?'Coleta integral concluída':'Cobertura parcial'}</strong><span className="mt-1 block text-xs text-slate-400">Catálogo: {dateText(history.generatedAt)}</span></div>
   </div>
   {!complete&&<p role="note" className="mt-3 flex items-start gap-2 rounded-lg border border-amber-700/50 bg-amber-950/30 p-3 text-xs text-amber-100"><AlertTriangle size={16} className="shrink-0"/>A coleta inicial não confirma todos os commits ou todos os metadados dos PRs. Dados ausentes aparecem como não informados até a sincronização completa.</p>}
   <p className="mt-3 text-xs leading-5 text-slate-400">Horários no fuso de Araguaína (UTC−3). Um PR mesclado, um commit e uma implantação em produção são eventos diferentes. O catálogo não comprova deploy.</p>
  </header>
  <div role="tablist" aria-label="Tipo de registro" className="flex flex-wrap gap-2">
   <button type="button" role="tab" aria-selected={category==='prs'} onClick={()=>{setCategory('prs');setPage(1);}} className={'inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold '+(category==='prs'?'bg-cyan-400 text-slate-950':'border border-slate-600 bg-slate-900 text-white')}><GitMerge size={16}/>PRs ({history.pullRequests.length})</button>
   <button type="button" role="tab" aria-selected={category==='commits'} onClick={()=>{setCategory('commits');setPage(1);}} className={'inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold '+(category==='commits'?'bg-cyan-400 text-slate-950':'border border-slate-600 bg-slate-900 text-white')}><GitCommitHorizontal size={16}/>Commits ({history.commits.length})</button>
  </div>
  <div className="grid gap-3 rounded-xl border border-slate-700 bg-slate-900 p-4 text-xs text-white sm:grid-cols-2 xl:grid-cols-4">
   <label className="flex flex-col gap-1">Pesquisar<input value={search} type="search" onChange={e=>{setSearch(e.target.value);setPage(1);}} placeholder="PR, descrição, autor, SHA" className="rounded-lg border border-slate-500 bg-slate-950 p-2.5 text-sm text-white placeholder:text-slate-500"/></label>
   {category==='prs'?<label className="flex flex-col gap-1">Estado<select value={status} onChange={e=>{setStatus(e.target.value);setPage(1);}} className="rounded-lg border border-slate-500 bg-slate-950 p-2.5 text-sm"><option value="all">Todos os estados</option><option value="merged">Mesclados</option><option value="open">Abertos</option><option value="closed">Fechados sem merge</option><option value="unknown">Não informados</option></select></label>:<span className="hidden xl:block"/>}
   <label className="flex flex-col gap-1">A partir de<input value={from} type="date" onChange={e=>{setFrom(e.target.value);setPage(1);}} className="rounded-lg border border-slate-500 bg-slate-950 p-2.5 text-sm text-white"/></label>
   <label className="flex flex-col gap-1">Até<input value={to} type="date" min={from||undefined} onChange={e=>{setTo(e.target.value);setPage(1);}} className="rounded-lg border border-slate-500 bg-slate-950 p-2.5 text-sm text-white"/></label>
   <label className="flex flex-col gap-1">Ordem<select value={order} onChange={e=>{setOrder(e.target.value as 'desc'|'asc');setPage(1);}} className="rounded-lg border border-slate-500 bg-slate-950 p-2.5 text-sm"><option value="desc">Mais recentes primeiro</option><option value="asc">Mais antigos primeiro</option></select></label>
  </div>
  <div className="flex flex-wrap justify-between gap-3 text-xs text-slate-300"><span>Registros: {visible.length?((currentPage-1)*PER_PAGE+1):0}–{Math.min(currentPage*PER_PAGE,filtered.length)} de {filtered.length}</span><button type="button" onClick={clean} className="underline hover:text-white">Limpar filtros</button></div>
  <div role="tabpanel" className="space-y-3 text-slate-200">
   {visible.length===0&&<p className="rounded-xl border border-slate-700 bg-slate-900 p-5 text-sm">Nenhum registro corresponde à pesquisa.</p>}
   {category==='prs'?(visible as PR[]).map(p=><article key={p.number} className="rounded-xl border border-slate-700 bg-slate-900 p-4 sm:p-5">
     <div className="flex flex-wrap items-start justify-between gap-2">
      <h3 className="min-w-0 flex-1 break-words text-sm font-bold"><a href={safeLink('pull',String(p.number))} target="_blank" rel="noopener noreferrer" className="text-cyan-200 hover:underline">PR #{p.number} · {p.title||'Sem título'} <ExternalLink size={12} className="inline"/></a></h3>
      <span className={'rounded-full border px-2 py-1 text-[11px] font-semibold '+statusStyle(p.state)}>{stateLabel(p.state)}{p.draft?' · Rascunho':''}</span>
     </div>
     <p className="mt-2 text-xs">Autor: <strong>{p.author||'Não informado'}</strong> · Criação: <strong>{dateText(p.createdAt)}</strong></p>
     <p className="mt-1 text-xs text-slate-400">{p.mergedAt?'Mesclagem: '+dateText(p.mergedAt):p.closedAt?'Fechamento: '+dateText(p.closedAt):'Última alteração: '+dateText(p.updatedAt)}</p>
     <details className="mt-3 border-t border-slate-700 pt-3 text-xs"><summary className="cursor-pointer font-semibold text-indigo-200">Metadados e rastreabilidade</summary>
      <dl className="mt-3 grid gap-2 sm:grid-cols-2">
       <div><dt className="text-slate-400">Atualizado</dt><dd>{dateText(p.updatedAt)}</dd></div>
       <div><dt className="text-slate-400">Fechado</dt><dd>{dateText(p.closedAt)}</dd></div>
       <div><dt className="text-slate-400">Mesclado</dt><dd>{dateText(p.mergedAt)}</dd></div>
       <div><dt className="text-slate-400">Origem → destino</dt><dd className="break-all">{p.head||'Não informada'} → {p.base||'Não informada'}</dd></div>
       <div><dt className="text-slate-400">Commits vinculados</dt><dd>{numberText(p.commits)}</dd></div>
       <div><dt className="text-slate-400">Arquivos alterados</dt><dd>{numberText(p.files)}</dd></div>
       <div><dt className="text-slate-400">Linhas adicionadas / removidas</dt><dd>{numberText(p.additions)} / {numberText(p.deletions)}</dd></div>
       <div><dt className="text-slate-400">SHA do merge</dt><dd className="break-all font-mono">{p.mergeCommitSha||'Não informado'}</dd></div>
       <div className="sm:col-span-2"><dt className="text-slate-400">SHA da branch</dt><dd className="break-all font-mono">{p.headSha||'Não informado'}</dd></div>
      </dl>
      <p className="mt-3 text-slate-400">Descrição integral, revisões e diffs podem ser consultados no GitHub por usuários com acesso ao repositório.</p>
     </details>
    </article>):(visible as Commit[]).map(c=><article key={c.sha} className="rounded-xl border border-slate-700 bg-slate-900 p-4 sm:p-5">
     <h3 className="break-words text-sm font-semibold">{c.subject||'Sem mensagem'}</h3>
     <a href={safeLink('commit',c.sha)} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block font-mono text-xs text-cyan-200 underline">{c.sha.slice(0,12)} <ExternalLink size={12} className="inline"/></a>
     <p className="mt-2 text-xs">Data do commit: <strong>{dateText(c.committedAt)}</strong> · Autor: {c.author||'Não informado'}</p>
     <details className="mt-3 border-t border-slate-700 pt-3 text-xs"><summary className="cursor-pointer font-semibold text-indigo-200">Detalhes do commit</summary>
      <p className="mt-2">Autoria: {dateText(c.authoredAt)}</p><p className="mt-1">Committer: {c.committer||'Não informado'}</p>
      <p className="mt-1 break-all">SHA completo: <span className="font-mono">{c.sha}</span></p>
      <p className="mt-1">Commits pais: {c.parents?.length?c.parents.map(s=>s.slice(0,10)).join(', '):'Não informados'}</p>
      {!!c.prNumber&&<p className="mt-2">PR citado na mensagem: <a href={safeLink('pull',String(c.prNumber))} target="_blank" rel="noopener noreferrer" className="text-cyan-200 underline">#{c.prNumber}</a></p>}
     </details>
    </article>)}
  </div>
  <nav aria-label="Paginação do histórico" className="flex items-center justify-center gap-3 text-sm text-white"><button type="button" disabled={currentPage===1} onClick={()=>setPage(p=>p-1)} className="rounded-lg border border-slate-600 px-3 py-2 disabled:opacity-40">Anterior</button><span>Página {currentPage} de {pages}</span><button type="button" disabled={currentPage>=pages} onClick={()=>setPage(p=>p+1)} className="rounded-lg border border-slate-600 px-3 py-2 disabled:opacity-40">Próxima</button></nav>
  <p className="text-xs leading-5 text-slate-400">Fonte: Git e API do GitHub, sincronizados em blocos no Firestore com acesso exclusivo a contas autorizadas. O catálogo exclui corpos de PRs, diffs e e-mails. Recarregar consulta o índice mais recente armazenado; não utiliza tokens do GitHub no navegador.</p>
 </section>;
}
