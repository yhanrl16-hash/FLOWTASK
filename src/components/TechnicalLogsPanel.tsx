import React,{useEffect,useRef,useState} from 'react';
import {downloadExport} from '../utils/exportDownload';
import {classifyTechnicalFailure,clearTechnicalEvents,isTechnicalEnabled,readTechnicalStore,recordTechnicalEvent,recordTechnicalFailure,setTechnicalCapture,subscribeTechnicalLogs,technicalEventsForScope,type TechnicalLevel} from '../utils/technicalLogs';
import {APP_VERSION} from '../services/releaseNotes';
import {safeEditorScreen,EDITOR_REPRODUCTION_GUIDE} from '../utils/editorScreenEvidence';
import {PARAMETER_SECTIONS} from './ConfigurationParametersView';

export const TECHNICAL_SCOPES=[
 ['*','Todas as abas'],
 ...PARAMETER_SECTIONS.map(p=>['settings/'+p.id,p.title]),
 ['dashboard','Dashboard'],['all_tasks','Processos'],['my_tasks','Minhas tarefas'],['conference','Conferência'],['correction','Correções'],['approvals','Aprovação'],['payments','Pagamentos'],['archive','Arquivo'],['completed','Concluídos'],['overdue','Processos vencidos'],['calendar','Calendário e notas'],['flowcharts','Fluxogramas'],['simulation','Simulação'],['reports','Relatórios'],['audit','Auditoria'],['about','Sobre'],['process','Detalhe do processo'],
 ...['resumo','distrato','acordo','admin','revisao','documentos','etapas','comentarios','pendencias','aprovacao','pagamento','maintenance'].map(t=>['process/'+t,'Processo / '+t]),
] as const;
const scopeEvent='flowtask-technical-process-scope';
const failureEvent='flowtask-technical-render-failure';
export function useProcessTechnicalScope(tab:string){
 useEffect(()=>{window.dispatchEvent(new CustomEvent(scopeEvent,{detail:'process/'+tab}));return()=>{window.dispatchEvent(new CustomEvent(scopeEvent,{detail:''}));};},[tab]);
}
export function signalRenderFailure(error:unknown){
 if(typeof window!=='undefined')window.dispatchEvent(new CustomEvent(failureEvent,{detail:classifyTechnicalFailure(error)}));
}
export function TechnicalLogCapture({uid,scope,processOpen=false}:{uid:string;scope:string;processOpen?:boolean}){
 const current=useRef({scope,processOpen});current.current={scope,processOpen};
 const processScope=useRef('');
 useEffect(()=>{
  const activeScope=()=>current.current.processOpen?processScope.current||'process':current.current.scope;
  const tab=(e:Event)=>{processScope.current=String((e as CustomEvent).detail||'');};
  const error=(e:ErrorEvent)=>recordTechnicalFailure(uid,activeScope(),'browser-error',e.error||e.message);
  const rejected=(e:PromiseRejectionEvent)=>recordTechnicalFailure(uid,activeScope(),'unhandled-promise',e.reason);
  const render=(e:Event)=>recordTechnicalEvent(uid,activeScope(),'render','error',String((e as CustomEvent).detail));
  const online=()=>recordTechnicalEvent(uid,activeScope(),'connectivity','info','ONLINE');
  const offline=()=>recordTechnicalEvent(uid,activeScope(),'connectivity','warning','OFFLINE');
  window.addEventListener(scopeEvent,tab);window.addEventListener(failureEvent,render);
  window.addEventListener('error',error);window.addEventListener('unhandledrejection',rejected);
  window.addEventListener('online',online);window.addEventListener('offline',offline);
  return()=>{window.removeEventListener(scopeEvent,tab);window.removeEventListener(failureEvent,render);window.removeEventListener('error',error);window.removeEventListener('unhandledrejection',rejected);window.removeEventListener('online',online);window.removeEventListener('offline',offline);};
 },[uid]);
 return null;
}
export function useTechnicalFailure(uid:string,scope:string,operation:string,error:unknown){
 useEffect(()=>{if(error)recordTechnicalFailure(uid,scope,operation,error);},[uid,scope,operation,error]);
}
export function TechnicalLogsPanel({uid,initialScope='*',compact=false,health=[],fixedScope=false,diagnostics,activeScreenScope}:{uid:string;initialScope?:string;compact?:boolean;health?:{label:string;state:'confirmado'|'pendente'|'falha'}[];fixedScope?:boolean;diagnostics?:()=>Record<string,unknown>;activeScreenScope?:string}){
 const [store,setStore]=useState(()=>readTechnicalStore(uid)),[scope,setScope]=useState(initialScope),[level,setLevel]=useState<TechnicalLevel|'all'>('all'),[feedback,setFeedback]=useState('');
 useEffect(()=>{const update=()=>setStore(readTechnicalStore(uid));update();return subscribeTechnicalLogs(update);},[uid]);
 useEffect(()=>setScope(initialScope),[initialScope]);
 const entries=technicalEventsForScope(store,scope).filter(e=>level==='all'||e.level===level).slice().reverse();
 const enabled=store.enabled.includes(scope);
 const inherited=!enabled&&scope!=='*'&&isTechnicalEnabled(store,scope);
 const options=[...new Map<string,string>([...TECHNICAL_SCOPES,[initialScope,initialScope],...store.enabled.map(s=>[s,s]),...store.events.map(e=>[e.scope,e.scope])].map(([id,label])=>[id,label] as [string,string])).entries()];
 const act=(fn:()=>void)=>{setFeedback('');try{fn();}catch{setFeedback('Não foi possível gravar ou exportar o log neste navegador.');}};
 const exportLog=()=>act(()=>{
  const active=activeScreenScope??(fixedScope?initialScope:undefined);
  const screen=active&&(scope==='*'||active===scope||active.startsWith(scope+'/'))?safeEditorScreen(active):{status:'not-captured',reason:'O filtro selecionado não corresponde à tela atual; abra a aba e gere seu log.'};
  const report={format:'FLOWTASK_TECHNICAL_LOG_V1',evidenceVersion:2,activeScreen:active??null,screen,reproductionGuide:EDITOR_REPRODUCTION_GUIDE,coverage:{events:'eventos locais retidos e filtrados',screen:'somente tela atual; não representa todas as abas',captureEnabled:store.enabled,retentionLimit:1000},capturedAt:new Date().toISOString(),appVersion:APP_VERSION,scope,level,storage:'browser-local',online:navigator.onLine,health,...(diagnostics&&active&&(scope==='*'||active===scope||active.startsWith(scope+'/'))?{diagnostics:diagnostics()}:{}),events:entries};
  downloadExport(new Blob([JSON.stringify(report,null,2)],{type:'application/json;charset=utf-8'}),'FLOWTASK_Log_'+scope.replace(/[^a-zA-Z0-9_-]/g,'_')+'_'+new Date().toISOString().slice(0,10)+'.json');
  setFeedback('Arquivo de diagnóstico gerado.');
 });
 const controls=<div data-editor-log-exclude="true" className="space-y-3 pt-3">
  <p className="text-xs">Captura opcional neste navegador e nesta conta. Registra códigos de falha, origem, data e versão; não registra senhas, tokens, mensagens brutas, conteúdo de processos ou nomes de clientes. Limite: 1.000 eventos mais recentes. O download também inclui evidência numérica da tela atual, quando corresponde ao escopo, e limitações de cobertura. Não copia texto livre ou campos pessoais.</p>
  <div className="flex flex-wrap items-end gap-2">
   <label className="min-w-0 flex-1 text-xs">Aba ou módulo<select aria-label="Aba do log técnico" disabled={fixedScope} value={scope} onChange={e=>setScope(e.target.value)} className="mt-1 block w-full rounded border p-2 text-sm">{options.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
   <label className="text-xs">Nível<select value={level} onChange={e=>setLevel(e.target.value as TechnicalLevel|'all')} className="mt-1 block rounded border p-2 text-sm"><option value="all">Todos</option><option value="error">Falhas</option><option value="warning">Alertas</option><option value="info">Informações</option></select></label>
   <button type="button" className="rounded border px-3 py-2 text-sm" onClick={()=>act(()=>{setTechnicalCapture(uid,scope,!enabled);setFeedback(enabled?'Captura específica desativada.':'Captura ativada. Reproduza a falha na aba selecionada.');})}>{enabled?'Parar captura':'Ativar captura'}</button>
  </div>
  {inherited&&<p className="text-xs">Captura ativa por uma seleção mais ampla. Desative a seleção de origem para interromper.</p>}
  <div className="flex flex-wrap gap-2">
   <button type="button" className="rounded border px-3 py-2 text-xs" onClick={()=>{setFeedback(recordTechnicalEvent(uid,scope==='*'?'diagnostic':scope,'manual','info','MANUAL_MARK',true)?'Marcador inserido.':'Não foi possível gravar o marcador.');}}>Criar marcador</button>
   <button type="button" className="rounded bg-indigo-700 px-3 py-2 text-xs font-bold text-white" onClick={exportLog}>Gerar / baixar log (JSON)</button>
   <button type="button" className="rounded border px-3 py-2 text-xs" onClick={()=>act(()=>{if(window.confirm('Limpar apenas os logs técnicos deste filtro de abas?'))clearTechnicalEvents(uid,scope);})}>Limpar logs da aba</button>
  </div>
  {health.length>0&&<div className="grid gap-1 sm:grid-cols-2">{health.map(h=><p key={h.label} className="text-xs"><strong>{h.label}:</strong> {h.state}</p>)}</div>}
  <p className="text-xs font-semibold">{entries.length} evento(s) no filtro. Ausência de registros não comprova ausência de falhas.</p>
  <div className="max-h-72 overflow-auto rounded border"><table className="w-full text-left text-xs"><thead><tr><th className="p-2">Data/hora</th><th>Aba</th><th>Operação</th><th>Nível / código</th></tr></thead><tbody>{entries.slice(0,100).map(e=><tr key={e.id} className="border-t"><td className="p-2">{new Date(e.at).toLocaleString('pt-BR')}</td><td>{e.scope}</td><td>{e.operation}</td><td>{e.level} / {e.code}</td></tr>)}</tbody></table></div>
  {feedback&&<p role="status" className="text-xs">{feedback}</p>}
 </div>;
 return compact?<details className="rounded-xl border bg-white p-3"><summary className="cursor-pointer text-sm font-bold">Logs técnicos desta aba</summary>{controls}</details>:<section className={fixedScope?"space-y-2 rounded-xl border border-slate-300 bg-white p-4 text-slate-900":"space-y-2 rounded-xl border bg-white p-4"}><h2 className="text-lg font-bold">{fixedScope?"Logs técnicos da Dashboard":"Central de logs e diagnóstico por aba"}</h2>{controls}</section>;
}
