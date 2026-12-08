import React,{useEffect,useMemo,useState} from 'react';
import {GitCommitHorizontal,GitMerge,ExternalLink,RefreshCw,AlertTriangle,FileDown,FileJson} from 'lucide-react';
import {fetchSecureGithubHistory} from '../services/githubHistory';
import {classifyHistoryPaths,HISTORY_UNKNOWN_AREA} from '../utils/githubHistoryAreas';
import {buildTechnicalHistoryEditorReport,buildTechnicalHistoryStructuredLogs,downloadHistoryEditorFile,summarizeTechnicalHistory}
 from '../utils/githubHistoryEditorReport';
import type {HistoryPullRequest,HistoryCommit,TechnicalHistoryCatalog,TechnicalHistorySelection}
 from '../utils/githubHistoryEditorReport';

type PR=HistoryPullRequest;
type Commit=HistoryCommit;
type History=TechnicalHistoryCatalog;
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
 const [area,setArea]=useState('all');
 const [from,setFrom]=useState('');
 const [to,setTo]=useState('');
 const [page,setPage]=useState(1);
 const [order,setOrder]=useState<'desc'|'asc'>('desc');
 const [exportScope,setExportScope]=useState<'all'|'filtered'>('all');
 const [downloadError,setDownloadError]=useState('');
 const [protocolSearch,setProtocolSearch]=useState('');
 const [protocolPage,setProtocolPage]=useState(1);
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
 const areasAvailable=useMemo(()=>{
  if(!history)return [];
  return [...new Set([
   ...history.commits.flatMap(commit=>classifyHistoryPaths(commit.changedPaths)),
   ...history.pullRequests.flatMap(pr=>classifyHistoryPaths(pr.changedPaths)),
  ])].sort((a,b)=>a.localeCompare(b,'pt-BR'));
 },[history]);
 const areaReview=useMemo(()=>{
  if(!history)return [];
  const counts=new Map<string,number>();
  for(const commit of history.commits){
   for(const name of classifyHistoryPaths(commit.changedPaths)){
    if(name===HISTORY_UNKNOWN_AREA)continue;
    counts.set(name,(counts.get(name)||0)+1);
   }
  }
  return [...counts.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'pt-BR'));
 },[history]);
 const filtered=useMemo(()=>{
  if(!history)return [];
  const query=search.toLocaleLowerCase('pt-BR').trim();
  if(category==='prs')return applyOrder(history.pullRequests.filter(p=>{
   if(status!=='all'&&p.state!==status)return false;
   if(area!=='all'&&!classifyHistoryPaths(p.changedPaths).includes(area))return false;
   const haystack=[p.number,p.title,p.author,p.head,p.base,p.headSha,p.mergeCommitSha,...(p.changedPaths||[])].join(' ').toLocaleLowerCase('pt-BR');
   if(query&&!haystack.includes(query))return false;
   const day=dayKey(p.createdAt||p.mergedAt||p.updatedAt);
   return (!from||(day!==''&&day>=from))&&(!to||(day!==''&&day<=to));
  }),order);
  return applyOrder(history.commits.filter(c=>{
   if(area!=='all'&&!classifyHistoryPaths(c.changedPaths).includes(area))return false;
   const haystack=[c.sha,c.subject,c.author,c.committer,c.prNumber||'',...(c.changedPaths||[])].join(' ').toLocaleLowerCase('pt-BR');
   if(query&&!haystack.includes(query))return false;
   const day=dayKey(c.committedAt);
   return (!from||(day!==''&&day>=from))&&(!to||(day!==''&&day<=to));
  }),order);
 },[history,category,search,status,area,from,to,order]);
 const recentChanges=useMemo(()=>history?summarizeTechnicalHistory(history,6):[],[history]);
 const selection=():TechnicalHistorySelection=>{
  if(!history)return {pullRequests:[],commits:[],scope:exportScope};
  if(exportScope==='all')return {pullRequests:history.pullRequests,commits:history.commits,scope:'all'};
  if(category==='prs'){
   const prs=filtered as PR[];
   const references=new Set(prs.map(pr=>pr.number));
   return {pullRequests:prs,commits:history.commits.filter(commit=>commit.prNumber!==null&&references.has(commit.prNumber)),scope:'filtered'};
  }
  const commits=filtered as Commit[];
  const references=new Set(commits.map(commit=>commit.prNumber).filter((id):id is number=>id!==null));
  return {pullRequests:history.pullRequests.filter(pr=>references.has(pr.number)),commits,scope:'filtered'};
 };
 const exportReport=(extension:'txt'|'json')=>{
  if(!history)return;
  try{
   setDownloadError('');
   const selected:TechnicalHistorySelection={...selection(),viewEvidence:{category,status,area,from,to,order,searchPresent:!!search.trim(),matchedCount:filtered.length,page:currentPage,pageSize:PER_PAGE,visibleReferences:category==='prs'?(visible as PR[]).map(pr=>pr.number):(visible as Commit[]).map(commit=>commit.sha)}};
   const content=extension==='txt'?
    buildTechnicalHistoryEditorReport(history,selected):
    buildTechnicalHistoryStructuredLogs(history,selected);
   downloadHistoryEditorFile(content,extension,selected.scope);
  }catch(e){setDownloadError(e instanceof Error?e.message:'Não foi possível gerar o relatório do histórico.');}
 };
 const pages=Math.max(1,Math.ceil(filtered.length/PER_PAGE));
 const currentPage=Math.min(page,pages);
 const visible=filtered.slice((currentPage-1)*PER_PAGE,currentPage*PER_PAGE);
 const clean=()=>{setSearch('');setStatus('all');setArea('all');setFrom('');setTo('');setOrder('desc');setPage(1);};
 if(loading)return <p role="status" className="rounded-xl border border-slate-700 bg-slate-900 p-5 text-sm text-slate-200">Carregando histórico do GitHub...</p>;
 if(error||!history)return <div role="alert" className="rounded-xl border border-amber-700 bg-slate-900 p-5 text-sm text-slate-200">
  <strong className="text-amber-200">Histórico técnico ainda não disponível neste ambiente.</strong>
  <p className="mt-2">{error||'Catálogo ainda não sincronizado.'} Nenhuma data ou alteração foi presumida.</p>
  <p className="mt-2 text-xs leading-5 text-slate-300">A importação é feita pelo workflow privado do GitHub Actions, que consulta commits e PRs e publica o catálogo protegido no Firestore. É necessário que a execução tenha concluído e que as regras de leitura estejam efetivamente publicadas. A aba não expõe o histórico privado por uma URL pública.</p>
  <button type="button" className="mt-3 rounded-lg bg-indigo-600 px-4 py-2 text-white" onClick={()=>setReload(n=>n+1)}>Verificar novamente</button>
 </div>;
 const complete=history.coverage.pullRequestsComplete&&history.coverage.commitsComplete;
 const protocolRecords=history.pullRequests.filter(pr=>pr.editorProtocol);
 const queryProtocol=protocolSearch.trim().toLocaleLowerCase('pt-BR');
 const matchedProtocols=protocolRecords.filter(pr=>[pr.number,pr.author,pr.title,JSON.stringify(pr.editorProtocol)].join(' ').toLocaleLowerCase('pt-BR').includes(queryProtocol));
 const protocolPages=Math.max(1,Math.ceil(matchedProtocols.length/10));
 const protocolCurrentPage=Math.min(protocolPage,protocolPages);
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
   <div className="mt-3 grid gap-3 sm:grid-cols-2">
    <div className="rounded-lg border border-slate-700 bg-slate-950 p-3 text-xs">
     <strong className="block text-sm text-white">Auditoria dos caminhos de código</strong>
     <span className="mt-1 block text-slate-300">{history.coverage.changeFilesComplete?'Caminhos coletados de todos os commits acessíveis.':'Caminhos incompletos ou ainda não verificados.'}</span>
     <span className="mt-1 block text-slate-400">Listas de arquivos limitadas a 24 por registro; contagens completas quando disponíveis.</span>
    </div>
    <div className="rounded-lg border border-slate-700 bg-slate-950 p-3 text-xs">
     <strong className="block text-sm text-white">Período coberto por commits</strong>
     <span className="mt-1 block text-slate-300">Primeiro registro: {dateText(history.commits.at(-1)?.committedAt)}</span>
     <span className="mt-1 block text-slate-300">Mais recente: {dateText(history.commits[0]?.committedAt)}</span>
    </div>
   </div>
   {!!areaReview.length&&<div className="mt-3 rounded-lg border border-slate-700 bg-slate-950 p-3">
    <h3 className="text-xs font-bold text-white">Áreas com alterações identificadas nos arquivos Git</h3>
    <div className="mt-2 flex flex-wrap gap-2">
     {areaReview.map(([name,count])=><button type="button" key={name}
       onClick={()=>{setArea(name);setPage(1);}}
       className="rounded-full border border-slate-600 bg-slate-800 px-2.5 py-1 text-[11px] text-slate-100 hover:bg-slate-700"
       title="Filtrar registros por arquivos classificados nesta área">{name}: {numberText(count)} commits</button>)}
    </div>
    <p className="mt-2 text-[11px] text-slate-400">Classificação automática pelo caminho dos arquivos, não comprovação funcional de cada mudança. Os mesmos commits podem aparecer em múltiplas áreas.</p>
   </div>}
   {!complete&&<p role="note" className="mt-3 flex items-start gap-2 rounded-lg border border-amber-700/50 bg-amber-950/30 p-3 text-xs text-amber-100"><AlertTriangle size={16} className="shrink-0"/>A coleta inicial não confirma todos os commits ou todos os metadados dos PRs. Dados ausentes aparecem como não informados até a sincronização completa.</p>}
   <p className="mt-3 text-xs leading-5 text-slate-400">Horários no fuso de Araguaína (UTC−3). Um PR mesclado, um commit e uma implantação em produção são eventos diferentes. O catálogo não comprova deploy.</p>
  </header>
  <section aria-label="Resumo das últimas alterações" className="rounded-xl border border-slate-700 bg-slate-900 p-4 text-slate-100">
   <h3 className="text-sm font-bold text-white">Resumo do que foi alterado</h3>
   <p className="mt-1 text-xs text-slate-300">Síntese dos últimos PRs mesclados no catálogo privado. Os títulos descrevem as mudanças informadas, não comprovam funcionamento ou implantação.</p>
   {recentChanges.length?<ol className="mt-3 grid gap-2 md:grid-cols-2">
    {recentChanges.map(change=><li key={change.id} className="rounded-lg border border-slate-700 bg-slate-950 p-3 text-xs">
      <a href={change.source} target="_blank" rel="noopener noreferrer" className="font-bold text-cyan-200 hover:underline">PR #{change.id} — {change.summary}</a>
      <p className="mt-1 text-slate-400">Mesclado: {change.when}</p>
      <p className="mt-1 text-slate-300">Áreas: {change.areas.join(', ')}</p>
     </li>)}
   </ol>:<p className="mt-3 text-xs text-slate-400">Nenhum PR mesclado está disponível neste catálogo.</p>}
  </section>
  <section aria-label="Protocolos 0 e 1" className="rounded-xl border border-slate-700 bg-slate-900 p-4 text-slate-100 space-y-3">
   <h3 className="text-sm font-bold text-white">Protocolos 0 e 1 — Relatório por solicitação</h3>
   <p className="text-xs text-slate-300">Protocolo 0 registra o pedido; Protocolo 1 registra alterações, remoções, desfazimentos, restaurações e itens não executados declarados pelo editor. A declaração não comprova CI, diff ou publicação.</p>
   <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
    <div className="rounded-lg border border-slate-700 bg-slate-950 p-3 text-xs"><strong className="block text-xl text-cyan-200">{new Set(protocolRecords.map(p=>p.editorProtocol?.id)).size}</strong>Solicitações identificadas</div>
    <div className="rounded-lg border border-slate-700 bg-slate-950 p-3 text-xs"><strong className="block text-xl text-cyan-200">{protocolRecords.length}</strong>PRs com declaração</div>
    <div className="rounded-lg border border-slate-700 bg-slate-950 p-3 text-xs"><strong className="block text-xl text-amber-200">{history.pullRequests.length-protocolRecords.length}</strong>PRs sem registro válido</div>
   </div>
   <label className="flex flex-col gap-1 text-xs">Pesquisar solicitação, ação ou PR
    <input type="search" value={protocolSearch} onChange={e=>{setProtocolSearch(e.target.value);setProtocolPage(1);}} placeholder="ID, descrição, desfeito, restaurado..." className="rounded-lg border border-slate-500 bg-slate-950 p-2 text-sm text-white"/>
   </label>
   {!matchedProtocols.length&&<p className="text-xs text-slate-300">Nenhuma declaração válida encontrada. Não é possível reconstruir solicitações ou reversões sem registro explícito.</p>}
   {matchedProtocols.slice((protocolCurrentPage-1)*10,protocolCurrentPage*10).map(pr=>{
    const record=pr.editorProtocol!;
    return <details key={pr.number} className="rounded-lg border border-slate-700 bg-slate-950 p-3 text-xs">
     <summary className="cursor-pointer font-semibold text-cyan-200 break-words">{record.id} · PR #{pr.number} · {record.request} ({stateLabel(pr.state)})</summary>
     <div className="mt-3 space-y-2 break-words">
      <p>Editor/autor do PR: {pr.author||'Não informado'} · Criação: {dateText(pr.createdAt)} · <a className="underline text-cyan-200" href={safeLink('pull',String(pr.number))} target="_blank" rel="noopener noreferrer">Abrir PR</a></p>
      <p><strong>Protocolo 0 — Escopo:</strong> {record.scope}</p>
      <p><strong>Resultado esperado:</strong> {record.expected}</p>
      <p><strong>Protocolo 1 — Alterações declaradas:</strong></p>
      {!record.changes.length&&<p>Nenhuma alteração declarada até a coleta.</p>}
      {record.changes.map((event,index)=><div key={index} className="rounded border border-slate-700 p-2 space-y-1">
       <strong className="text-white">{index+1}. {event.action.replaceAll('_',' ').toUpperCase()}</strong>
       <p>Antes: {event.before}</p><p>Depois: {event.after}</p><p>Motivo: {event.reason}</p>
       <p>PR anterior: {event.previousPr?<a className="text-cyan-200 underline" href={safeLink('pull',String(event.previousPr))} target="_blank" rel="noopener noreferrer">#{event.previousPr}</a>:'Não informado'}</p>
      </div>)}
      <p><strong>Validação declarada:</strong> {record.validation.replaceAll('_',' ')} · {record.notes||'Sem observações'}</p>
     </div>
    </details>;
   })}
   {protocolPages>1&&<div className="flex items-center justify-between text-xs"><button type="button" disabled={protocolCurrentPage===1} onClick={()=>setProtocolPage(protocolCurrentPage-1)} className="rounded border border-slate-500 px-3 py-2 disabled:opacity-50">Anterior</button><span>{protocolCurrentPage} / {protocolPages}</span><button type="button" disabled={protocolCurrentPage===protocolPages} onClick={()=>setProtocolPage(protocolCurrentPage+1)} className="rounded border border-slate-500 px-3 py-2 disabled:opacity-50">Próxima</button></div>}
   <p className="text-xs text-slate-400">Os arquivos TXT e JSON do relatório técnico abaixo incluem os registros no escopo exportado. PRs antigos sem declaração continuam sem registro.</p>
  </section>
  <section aria-label="Exportar histórico técnico e logs" className="rounded-xl border border-indigo-700 bg-slate-900 p-4 text-slate-100">
   <h3 className="text-sm font-bold text-white">Relatório de alterações e logs para o editor de código</h3>
   <p className="mt-1 text-xs leading-5 text-slate-300">Reúne o resumo das modificações, PRs, commits, datas, SHAs, arquivos alterados e um roteiro de testes e revisão. Não contém logs de execução do navegador, Firestore ou GitHub Actions; esses devem ser anexados separadamente. Nenhum teste ou deploy é presumido.</p>
   <div className="mt-3 flex flex-wrap items-end gap-3">
    <label className="flex min-w-[180px] flex-col gap-1 text-xs font-semibold text-slate-100">Registros a incluir
     <select aria-label="Abrangência do relatório técnico" value={exportScope} onChange={e=>setExportScope(e.target.value as 'all'|'filtered')}
       className="rounded-lg border border-slate-500 bg-slate-950 px-3 py-2 text-sm text-white">
      <option value="all">Todo o catálogo disponível</option>
      <option value="filtered">Resultados dos filtros atuais</option>
     </select>
    </label>
    <button type="button" onClick={()=>exportReport('txt')} className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-500"><FileDown size={16}/>Baixar relatório + logs (TXT)</button>
    <button type="button" onClick={()=>exportReport('json')} className="inline-flex items-center gap-2 rounded-lg border border-slate-500 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800"><FileJson size={16}/>Baixar logs estruturados (JSON)</button>
   </div>
   {downloadError&&<p role="alert" className="mt-2 text-xs font-semibold text-red-200">{downloadError}</p>}
   <p className="mt-3 text-[11px] leading-5 text-slate-400">Inclui metadados de repositório privado; encaminhar somente a editores autorizados. Para analisar falhas de um processo específico, complemente com o Log técnico por aba do próprio processo.</p>
  </section>
  <div role="tablist" aria-label="Tipo de registro" className="flex flex-wrap gap-2">
   <button type="button" role="tab" aria-selected={category==='prs'} onClick={()=>{setCategory('prs');setPage(1);}} className={'inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold '+(category==='prs'?'bg-cyan-400 text-slate-950':'border border-slate-600 bg-slate-900 text-white')}><GitMerge size={16}/>PRs ({history.pullRequests.length})</button>
   <button type="button" role="tab" aria-selected={category==='commits'} onClick={()=>{setCategory('commits');setPage(1);}} className={'inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold '+(category==='commits'?'bg-cyan-400 text-slate-950':'border border-slate-600 bg-slate-900 text-white')}><GitCommitHorizontal size={16}/>Commits ({history.commits.length})</button>
  </div>
  <div className="grid gap-3 rounded-xl border border-slate-700 bg-slate-900 p-4 text-xs text-white sm:grid-cols-2 xl:grid-cols-5">
   <label className="flex flex-col gap-1">Pesquisar<input value={search} type="search" onChange={e=>{setSearch(e.target.value);setPage(1);}} placeholder="PR, descrição, autor, SHA" className="rounded-lg border border-slate-500 bg-slate-950 p-2.5 text-sm text-white placeholder:text-slate-500"/></label>
   <label className="flex flex-col gap-1">Área técnica<select aria-label="Filtrar por área técnica" value={area} onChange={e=>{setArea(e.target.value);setPage(1);}} className="rounded-lg border border-slate-500 bg-slate-950 p-2.5 text-sm"><option value="all">Todas as áreas</option>{areasAvailable.map(name=><option key={name} value={name}>{name}</option>)}</select></label>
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
     <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Áreas afetadas identificadas">
      {classifyHistoryPaths(p.changedPaths).map(name=><span key={name} className="rounded border border-slate-600 bg-slate-800 px-2 py-1 text-[11px] text-slate-200">{name}</span>)}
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
      <div className="mt-3 border-t border-slate-700 pt-3">
       <dt className="font-semibold text-slate-200">Arquivos identificados no Git</dt>
       {p.changedPaths?.length?<ul className="mt-2 list-disc space-y-1 pl-4 font-mono text-[11px] text-slate-300">{p.changedPaths.map(path=><li key={path} className="break-all">{path}</li>)}</ul>:
        <p className="mt-1 text-slate-400">Caminhos não confirmados no Git para este PR; confira o diff pelo link do GitHub.</p>}
       {!!p.pathsTruncated&&<p className="mt-2 text-amber-200">Lista resumida: alguns caminhos não foram exibidos.</p>}
      </div>
      <p className="mt-3 text-slate-400">Descrição integral, revisões e diffs podem ser consultados no GitHub por usuários com acesso ao repositório.</p>
     </details>
    </article>):(visible as Commit[]).map(c=><article key={c.sha} className="rounded-xl border border-slate-700 bg-slate-900 p-4 sm:p-5">
     <h3 className="break-words text-sm font-semibold">{c.subject||'Sem mensagem'}</h3>
     <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Áreas afetadas identificadas">{classifyHistoryPaths(c.changedPaths).map(name=><span key={name} className="rounded border border-slate-600 bg-slate-800 px-2 py-1 text-[11px] text-slate-200">{name}</span>)}</div>
     <a href={safeLink('commit',c.sha)} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block font-mono text-xs text-cyan-200 underline">{c.sha.slice(0,12)} <ExternalLink size={12} className="inline"/></a>
     <p className="mt-2 text-xs">Data do commit: <strong>{dateText(c.committedAt)}</strong> · Autor: {c.author||'Não informado'}</p>
     <details className="mt-3 border-t border-slate-700 pt-3 text-xs"><summary className="cursor-pointer font-semibold text-indigo-200">Detalhes do commit</summary>
      <p className="mt-2">Autoria: {dateText(c.authoredAt)}</p><p className="mt-1">Committer: {c.committer||'Não informado'}</p>
      <p className="mt-1 break-all">SHA completo: <span className="font-mono">{c.sha}</span></p>
      <p className="mt-1">Commits pais: {c.parents?.length?c.parents.map(s=>s.slice(0,10)).join(', '):'Não informados'}</p>
      <p className="mt-2">Arquivos modificados identificados: {numberText(c.filesChanged)}</p>
      {c.changedPaths?.length?<ul className="mt-2 list-disc space-y-1 pl-4 font-mono text-[11px]">{c.changedPaths.map(path=><li key={path} className="break-all">{path}</li>)}</ul>:
       <p className="mt-2 text-slate-400">Sem arquivos identificados ou dados de escopo não disponíveis.</p>}
      {!!c.pathsTruncated&&<p className="mt-2 text-amber-200">Lista resumida de caminhos (limite de 24 arquivos).</p>}
      {!!c.prNumber&&<p className="mt-2">PR citado na mensagem: <a href={safeLink('pull',String(c.prNumber))} target="_blank" rel="noopener noreferrer" className="text-cyan-200 underline">#{c.prNumber}</a></p>}
     </details>
    </article>)}
  </div>
  <nav aria-label="Paginação do histórico" className="flex items-center justify-center gap-3 text-sm text-white"><button type="button" disabled={currentPage===1} onClick={()=>setPage(p=>p-1)} className="rounded-lg border border-slate-600 px-3 py-2 disabled:opacity-40">Anterior</button><span>Página {currentPage} de {pages}</span><button type="button" disabled={currentPage>=pages} onClick={()=>setPage(p=>p+1)} className="rounded-lg border border-slate-600 px-3 py-2 disabled:opacity-40">Próxima</button></nav>
  <p className="text-xs leading-5 text-slate-400">Fonte: Git e API do GitHub, sincronizados em blocos no Firestore com acesso exclusivo a contas autorizadas. A revisão automática enumera commits, PRs e arquivos rastreáveis, sem abrir nem validar manualmente cada diferença do código. O catálogo exclui corpos de PRs, conteúdo de diffs e e-mails. Recarregar consulta o índice mais recente armazenado; não utiliza tokens do GitHub no navegador.</p>
 </section>;
}
