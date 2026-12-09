import {BulkStageControls,type BulkStageAdvance} from './BulkStageControls';
import React,{useMemo,useState} from 'react';
import {flowAvailability,flowSyncChecks,type FlowSyncState} from '../utils/flowAvailability';
import type {ProcessTask,Stage} from '../types';
import {buildFlowIntelligence,buildAdvancedFlowAnalytics,RISK_LABELS,type RiskKind,type RiskLevel} from '../utils/flowIntelligence';
import {formatReportElapsed} from '../utils/reportOperationalMetrics';
import {useSessionDraftState} from '../hooks/useSessionDraftState';
import {useSharedFlowPreference} from '../hooks/useSharedFlowPreference';

export type FlowIntelligenceSection='queue'|'risk'|'analytics'|'rules';
type Rule={id:string;kind:RiskKind;min:RiskLevel;action:'alert'|'queue';enabled:boolean};
const sectionLabels:Record<FlowIntelligenceSection,string>={queue:'Fila inteligente',risk:'Flow Risk',analytics:'Analytics avançado',rules:'Automações'};
const rank:Record<RiskLevel,number>={critical:3,high:2,moderate:1};
const severity:Record<RiskLevel,string>={critical:'Crítico',high:'Alto',moderate:'Moderado'};
const priority={urgente:'Urgente',alta:'Alta',normal:'Normal',baixa:'Baixa'};
const percent=(n:number,d:number)=>d?(100*n/d).toLocaleString('pt-BR',{maximumFractionDigits:1})+'%':'Sem registros';
const date=(v:string|number)=>new Date(v).toLocaleString('pt-BR');
const field='ft-intelligence-field rounded-lg border p-2 text-sm';
const panel='ft-intelligence-panel rounded-xl border p-4 shadow-sm';
const button='ft-intelligence-button rounded-lg border px-3 py-2 text-sm font-semibold';
function Metric({label,value,detail}:{label:string;value:React.ReactNode;detail:string}){
 return <div className={panel}><div className="text-xs font-semibold text-slate-600">{label}</div><div className="mt-2 text-xl font-bold tabular-nums">{value}</div><p className="mt-1 text-xs text-slate-600">{detail}</p></div>;
}
export function FlowIntelligenceView({tasks,stages,now,uid,sync,onRetryClock,onOpenTask,section,onBulkStageAdvance,embeddedOverview=false}:{embeddedOverview?:boolean;tasks:ProcessTask[];stages:Stage[];now:Date;uid:string;section:FlowIntelligenceSection;onBulkStageAdvance?:BulkStageAdvance;sync:FlowSyncState;onRetryClock:()=>void;onOpenTask:(task:ProcessTask)=>void}){
 const tab=section;
 const [selectedIds,setSelectedIds]=useState<string[]>([]);
 const toggle=(id:string)=>setSelectedIds(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);
 const [queuePhase,setQueuePhase]=useSessionDraftState<'before'|'after'>(uid,'flow-intelligence','queuePhase','before');
 const afterApproval=queuePhase==='after';
 const [kind,setKind]=useState<RiskKind|'all'>('all');
 const [query,setQuery]=useState('');
 const [ruleKind,setRuleKind]=useState<RiskKind>('sla');
 const [ruleLevel,setRuleLevel]=useState<RiskLevel>('high');
 const [ruleAction,setRuleAction]=useState<Rule['action']>('alert');
 const [rules,setRules]=useSharedFlowPreference<Rule[]>(uid,'rules',[]);
 const [stalledHours,setStalledHours]=useSharedFlowPreference<number>(uid,'stalledHours',48);
 const [onlyAutomated,setOnlyAutomated]=useState(false);
 // Minute precision avoids rerunning expensive duplicate and financial checks every tick.
 const {dataReady:ready,clockReady}=flowAvailability(sync);
 const checks=flowSyncChecks(sync);
 const syncPanel=(!ready||!clockReady)&&<div role="status" className={panel}><h3 className="font-bold">{ready?'Expediente SLA ainda não confirmado':'Sincronização da base de processos'}</h3><p className="mt-1 text-sm">{ready?'Os dados confirmados estão disponíveis. Somente riscos de SLA e inatividade em horas úteis ficam temporariamente suspensos.':'Os dados dos processos ainda não estão confirmados. Nenhum indicador provisório será exibido.'}</p><div className="mt-3 space-y-2">{checks.map(check=><div key={check.label} className="border-b border-slate-200 pb-2 text-sm"><strong className={check.status==='Falha'?'ft-intelligence-failed':check.status==='Confirmado'||check.status==='Sem pendências'?'ft-intelligence-confirmed':'ft-intelligence-waiting'}>{check.label}: {check.status}</strong>{check.detail&&<p className="break-words text-xs text-slate-600">{check.detail}</p>}</div>)}</div>{!clockReady&&<button type="button" className={button+' mt-3'} onClick={onRetryClock}>Tentar sincronizar novamente</button>}{!ready&&<p className="mt-2 text-xs text-slate-600">Consulte a Central de Notificações para resolver falhas de gravação. Não recarregue a página enquanto houver alterações pendentes.</p>}</div>;
 const minute=Math.floor(now.getTime()/60000)*60000;
 const model=useMemo(()=>ready?buildFlowIntelligence(tasks,stages,new Date(minute),[24,48,72,96].includes(stalledHours)?stalledHours:48,clockReady):null,[tasks,stages,minute,ready,stalledHours,clockReady]);
 const analytics=useMemo(()=>ready&&tab==='analytics'?buildAdvancedFlowAnalytics(tasks,stages,new Date(minute),clockReady):null,[tasks,stages,minute,ready,tab,clockReady]);
 if(!ready||!model)return <section className="ft-intelligence-view space-y-4" aria-label={sectionLabels[section]}><header className={panel}><h2 className="text-xl font-bold">{sectionLabels[section]}</h2></header>{syncPanel}</section>;
 const byId=new Map(tasks.map(t=>[t.id,t]));
 const matches=(task:ProcessTask)=>!query.trim()||[task.processNumber,task.clientName,task.enterprise,task.currentAssignee].some(v=>v?.toLocaleLowerCase('pt-BR').includes(query.trim().toLocaleLowerCase('pt-BR')));
 const automated=model.risks.flatMap(r=>rules.filter(rule=>rule.enabled&&rule.kind===r.kind&&rank[r.level]>=rank[rule.min]).map(rule=>({risk:r,rule})));
 const promoted=new Set(automated.filter(a=>a.rule.action==='queue').map(a=>a.risk.taskId));
 const alerted=new Set(automated.map(a=>a.risk.taskId));
 const queue=[...(afterApproval?model.afterApprovalQueue:model.queue)].sort((a,b)=>Number(promoted.has(b.task.id))-Number(promoted.has(a.task.id)));
 const open=(id:string)=>{const task=byId.get(id);if(task)onOpenTask(task);};
 const visibleRisk=model.risks.filter(r=>(kind==='all'||kind===r.kind)&&(!onlyAutomated||alerted.has(r.taskId))&&byId.has(r.taskId)&&matches(byId.get(r.taskId)!));
 const queueIds=new Set(queue.map(row=>row.task.id));
 const scopedRisks=tab==='queue'?model.risks.filter(r=>queueIds.has(r.taskId)):model.risks;
 const scopedAlerts=tab==='queue'?[...alerted].filter(id=>queueIds.has(id)).length:alerted.size;
 const displayQueue=queue.filter(row=>matches(row.task)&&(!onlyAutomated||alerted.has(row.task.id)));
 const visibleIds=[...new Set(tab==='queue'?displayQueue.map(r=>r.task.id):tab==='risk'?visibleRisk.map(r=>r.taskId):[])];
 const selected=visibleIds.filter(id=>selectedIds.includes(id));
 const addRule=()=>{
  if(rules.some(r=>r.kind===ruleKind&&r.min===ruleLevel&&r.action===ruleAction))return;
  setRules([...rules,{id:crypto.randomUUID(),kind:ruleKind,min:ruleLevel,action:ruleAction,enabled:true}]);
 };
 return <section className="ft-intelligence-view space-y-4" aria-label={sectionLabels[section]}>
  {!embeddedOverview&&<header className={panel}><h2 className="text-xl font-bold">{sectionLabels[section]}</h2><p className="mt-1 text-sm text-slate-600">Auditoria operacional somente leitura, com regras compartilhadas do sistema e atualização por minuto enquanto esta central estiver aberta. Nenhum processo é alterado automaticamente.</p></header>}
  {syncPanel}
  {tab==='queue'&&<nav className="flex flex-wrap gap-2" aria-label="Fases da fila inteligente">{([['before','Até a aprovação',model.queue.length],['after','Pós-aprovação',model.afterApprovalQueue.length]] as const).map(([id,label,count])=><button key={id} type="button" aria-pressed={queuePhase===id} onClick={()=>setQueuePhase(id)} className={'rounded-lg px-4 py-2 text-sm font-bold '+(queuePhase===id?'bg-indigo-700 text-white':'border border-slate-300 bg-white text-slate-700')}>{label}{model.approvalBoundaryKnown?' ('+count+')':''}</button>)}</nav>}
  {tab==='queue'&&model.approvalBoundaryKnown&&model.unclassifiedCount>0&&<p role="status" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">{model.unclassifiedCount} processo(s) ativo(s) sem etapa reconhecida. Consulte Flow Risk para conferir a integridade do cadastro.</p>}
  {!embeddedOverview&&<div className="grid gap-3 sm:grid-cols-3"><Metric label={tab==='queue'?(afterApproval?"Processos pós-aprovação":"Processos até a aprovação"):"Processos em andamento"} value={tab==='queue'?(model.approvalBoundaryKnown?queue.length:"Indisponível"):model.activeCount} detail={tab==='queue'?(afterApproval?"Aprovados ou em etapas posteriores, ainda ativos":"Anteriores à aprovação ou aguardando decisão"):"Exclui encerrados e arquivados"}/><Metric label={clockReady?"Processos com risco crítico":"Riscos críticos identificados (parcial)"} value={new Set(scopedRisks.filter(r=>r.level==='critical').map(r=>r.taskId)).size} detail={clockReady?"Processos únicos, não alertas":"Sem aferição de SLA atual"}/><Metric label="Automações com correspondência" value={scopedAlerts} detail="Processos que atendem às regras da sessão"/></div>}
  {embeddedOverview&&tab==='risk'&&<div className="flex flex-wrap gap-3 text-xs"><span>Processos com risco crítico{!clockReady?' (parcial)':''}: <strong>{new Set(scopedRisks.filter(r=>r.level==='critical').map(r=>r.taskId)).size}</strong></span><span>Correspondências com automações: <strong>{scopedAlerts}</strong></span></div>}
  {(tab==='queue'||tab==='risk')&&<label className="block text-sm font-semibold">Pesquisar processo <input className={'mt-1 block w-full '+field} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Número, titular, obra ou responsável"/></label>}
  {(tab==='queue'||tab==='risk')&&<label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={onlyAutomated} onChange={e=>setOnlyAutomated(e.target.checked)}/>Somente processos correspondentes a automações</label>}
  {onBulkStageAdvance&&(tab==='queue'||tab==='risk')&&<BulkStageControls stages={stages} ids={selected} visibleIds={visibleIds} onSelectAll={checked=>setSelectedIds(checked?visibleIds:[])} onAdvance={onBulkStageAdvance} onSucceeded={ids=>setSelectedIds(old=>old.filter(id=>!ids.includes(id)))}/>}
  {tab==='queue'&&<div className={panel}><h3 className="font-bold">Ordem sugerida de trabalho{!clockReady?' (sem SLA atual)':''}</h3><p className="text-xs text-slate-600">{afterApproval?'Processos aprovados ou em etapas posteriores, ainda ativos.':'Processos até a etapa de aprovação, ainda não aprovados.'} Risco, prioridade oficial e regras de destaque. Previsão pela mediana do tempo corrido entre abertura e conclusão registrada da mesma categoria, mínimo de cinco casos.</p>
   <div className="mt-3 divide-y divide-slate-200">{displayQueue.map(row=><div key={row.task.id} className="flex flex-wrap items-center justify-between gap-2 py-3"><div className="min-w-0">{onBulkStageAdvance&&<input className="mr-2" type="checkbox" aria-label={'Selecionar '+row.task.processNumber} checked={selectedIds.includes(row.task.id)} onChange={()=>toggle(row.task.id)}/>}<strong>{row.task.processNumber} · {row.task.clientName}</strong><p className="text-xs text-slate-600">{row.task.currentAssignee||'Responsável não informado'} · {priority[row.priority.level]} · {row.risks.length} risco(s){promoted.has(row.task.id)?' · Destaque automático':''}</p><p className="text-xs text-slate-600">{row.projected===null?'Previsão indisponível':row.projected<now.getTime()?'Acima da duração histórica mediana':'Estimativa: '+date(row.projected)} · {row.samples} caso(s) históricos</p></div><button type="button" className={button} onClick={()=>open(row.task.id)}>Abrir processo</button></div>)}{!model.approvalBoundaryKnown?<p role="status" className="py-3 text-sm">Não foi localizada uma etapa de aprovação no catálogo. Confira a configuração das etapas.</p>:!displayQueue.length&&<p className="py-3 text-sm">Nenhum processo corresponde ao filtro.</p>}</div>
  </div>}
  {tab==='risk'&&<div className={panel}><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold">Central de riscos</h3><select aria-label="Categoria do risco" className={field} value={kind} onChange={e=>setKind(e.target.value as RiskKind|'all')}><option value="all">Todos os riscos</option>{Object.entries(RISK_LABELS).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></div><div className={'mt-3 divide-y divide-slate-200 '+(embeddedOverview?'fc-scroll':'')}>{visibleRisk.map((risk,i)=><div key={risk.taskId+':'+risk.kind+':'+i} className="flex flex-wrap items-center justify-between gap-2 py-3"><div>{onBulkStageAdvance&&<input type="checkbox" aria-label={'Selecionar '+byId.get(risk.taskId)?.processNumber} checked={selectedIds.includes(risk.taskId)} onChange={()=>toggle(risk.taskId)}/>}<p className="text-xs font-bold text-slate-600">{severity[risk.level]} · {RISK_LABELS[risk.kind]}</p><strong>{byId.get(risk.taskId)?.processNumber}</strong><p className="text-sm">{risk.detail}</p></div><button type="button" className={button} onClick={()=>open(risk.taskId)}>Conferir processo</button></div>)}{!visibleRisk.length&&<p className="py-3 text-sm">Nenhum risco identificado neste filtro pelas regras disponíveis.</p>}</div></div>}
  {tab==='analytics'&&analytics&&<div className="space-y-3"><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
   <Metric label="Aprovação na primeira decisão" value={percent(analytics.firstPass,analytics.decisionSamples)} detail={analytics.decisionSamples+' processos com decisão registrada'}/>
   {!embeddedOverview&&<Metric label="Índice de retrabalho" value={percent(analytics.rework,analytics.processSamples)} detail={analytics.rework+' de '+analytics.processSamples+' processos encaminhados para correção'}/>}
   <Metric label="Espera média por aprovação" value={formatReportElapsed(analytics.averageApprovalWait)} detail={analytics.approvalWaitSamples+' pares de datas registrados; tempo corrido'}/>
   <Metric label="Cumprimento histórico de SLA" value={percent(analytics.metrics.withinSla,analytics.metrics.measuredSla)} detail={analytics.metrics.measuredSla+' passagens aferidas'}/>
   </div>{!embeddedOverview&&<div className={panel}><h3 className="font-bold">Gargalos por etapa</h3><p className="text-xs text-slate-600">Volume ativo e duração das passagens concluídas, a partir dos relatórios operacionais.</p>{analytics.metrics.stageRows.map(row=><div key={row.id} className="flex flex-wrap justify-between gap-2 border-b border-slate-200 py-2 text-sm"><strong>{row.name}</strong><span>{analytics.metrics.activeStageRows.find(s=>s.id===row.id)?.current??0} ativos · {formatReportElapsed(row.averageMs)} · {row.passages} passagens</span></div>)}</div>}<div className="grid gap-3 sm:grid-cols-2">{([['Motivos de pendências ativas',analytics.pendingReasons],['Conclusões por usuário registrador',analytics.responsibles]] as const).map(([label,rows])=><div key={label} className={panel}><h3 className="font-bold">{label}</h3>{rows.map(([name,count])=><div key={name} className="flex justify-between gap-2 border-b border-slate-200 py-2 text-sm"><span>{name}</span><strong>{count}</strong></div>)}{!rows.length&&<p className="text-sm text-slate-600">Sem registros.</p>}</div>)}</div></div>}
  {tab==='rules'&&<div className={panel}><h3 className="font-bold">Motor de regras da sessão</h3><p className="mt-1 text-sm text-slate-600">Quando a condição ocorrer, destacar a fila ou sinalizar na central. As preferências são da sessão do usuário; não executam mudanças de etapa, gravações, notificações externas ou ações em segundo plano.</p>
   <label className="mt-3 block text-sm">Sem movimentação de etapa após <select className={field} value={stalledHours} onChange={e=>setStalledHours(Number(e.target.value))}>{[24,48,72,96].map(h=><option key={h} value={h}>{h} horas úteis</option>)}</select></label>
   <div className="mt-3 flex flex-wrap items-end gap-2"><label className="text-sm">Quando <select className={'block '+field} value={ruleKind} onChange={e=>setRuleKind(e.target.value as RiskKind)}>{Object.entries(RISK_LABELS).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label><label className="text-sm">Gravidade mínima <select className={'block '+field} value={ruleLevel} onChange={e=>setRuleLevel(e.target.value as RiskLevel)}>{Object.entries(severity).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label><label className="text-sm">Executar <select className={'block '+field} value={ruleAction} onChange={e=>setRuleAction(e.target.value as Rule['action'])}><option value="alert">Sinalizar na central</option><option value="queue">Destacar na fila</option></select></label><button type="button" className={button} onClick={addRule}>Adicionar regra</button></div>
   <div className="mt-4 divide-y divide-slate-200">{rules.map(rule=><div key={rule.id} className="flex flex-wrap items-center justify-between gap-2 py-3"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={rule.enabled} onChange={e=>setRules(rules.map(r=>r.id===rule.id?{...r,enabled:e.target.checked}:r))}/>{RISK_LABELS[rule.kind]} · {severity[rule.min]} ou superior · {rule.action==='queue'?'Destacar fila':'Sinalizar'} · {new Set(automated.filter(a=>a.rule.id===rule.id).map(a=>a.risk.taskId)).size} correspondência(s)</label><button className={button} type="button" onClick={()=>setRules(rules.filter(r=>r.id!==rule.id))}>Excluir regra</button></div>)}</div>
   {!rules.length&&<p className="mt-2 text-sm">Nenhuma regra personalizada cadastrada.</p>}</div>}
 </section>;
}
