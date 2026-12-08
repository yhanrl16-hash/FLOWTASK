import {DashboardDetail,type DashboardDetailSelection} from './DashboardDetail';
import {SlaSpeedometer} from './SlaSpeedometer';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Home,Workflow,CalendarClock,BarChart3,ShieldAlert,LineChart,FileText,PlayCircle,CheckCircle2,AlertTriangle,ShieldCheck,Bell,Layers,Zap,ArrowRight,Settings2,Palette,Plus} from 'lucide-react';
import type {ProcessTask,Stage,User} from '../types';
import {dashboardSnapshot} from '../utils/dashboardSnapshot';
import {dashboardSlaBucket,isOperationallyActive} from '../utils/dashboardMetrics';
import {isTaskCompletedOrFinal} from '../utils/sla';
import {buildFlowIntelligence} from '../utils/flowIntelligence';
import {resolveProcessPriority,isOpenPriorityProcess} from '../utils/processPriority';
import {OPERATIONS_TYPES,OPERATIONS_PERIODS,operationsTrend,operationsStageVolume,operationsSlaHealth,processTypeLabel,type OperationsPeriod,type OperationsCategory} from '../utils/operationsCenter';
import {DashboardWindowLayout} from './DashboardWindowLayout';
import {TechnicalLogsPanel} from './TechnicalLogsPanel';
import {downloadDashboardDataAudit} from '../utils/dashboardDataAudit';
import {recordTechnicalFailure} from '../utils/technicalLogs';
import {DashboardView} from './DashboardView';
import {DashboardCardColorEditor} from './DashboardCardColorEditor';
import {CardTransparencyDialog} from './CardTransparencyControl';
import {loadDashboardCardColors,saveDashboardCardColors,bestCardTextColor,type DashboardCardId} from '../utils/dashboardCardColors';
import './OperationsCenter.css';
type Mode='overview'|'reports'|'intelligence'|'automation';
type Tab='overview'|'flow'|'deadlines'|'productivity'|'risk'|'analytics'|'reports'|'automation';
type Props={tasks:ProcessTask[];stages:Stage[];users:User[];now:Date;dataReady:boolean;clockReady:boolean;currentUserId:string;isAdmin:boolean;showMoveControls:boolean;mode:Mode;onMode:(m:Mode)=>void;onOpenTask:(t:ProcessTask)=>void;onNavigateToFilter:(type:string,value:string)=>void;onNewTask?:()=>void;onSheets?:()=>void;onSettings:()=>void;appearanceControl?:React.ReactNode;appearanceOpen?:boolean;onOpenAppearance?:()=>void;onCloseAppearance?:()=>void;renderIntelligence:(section:'analytics'|'risk'|'rules',tasks:ProcessTask[])=>React.ReactNode;reports:React.ReactNode};
const tabs=[{id:'overview',label:'Visão geral',Icon:Home},{id:'flow',label:'Fluxo operacional',Icon:Workflow},{id:'deadlines',label:'Prazos e prioridades',Icon:CalendarClock},{id:'productivity',label:'Produtividade',Icon:BarChart3},{id:'risk',label:'Flow Risk',Icon:ShieldAlert},{id:'analytics',label:'Analytics',Icon:LineChart}] as const;
const fmt=(n:number)=>n.toLocaleString('pt-BR');
const pct=(n:number)=>n.toLocaleString('pt-BR',{maximumFractionDigits:1})+'%';
function Heading({Icon,title,subtitle,children}:{Icon:typeof Home;title:string;subtitle:string;children?:React.ReactNode}){return <div className="ops-card-heading"><span className="ops-icon"><Icon size={19}/></span><div className="min-w-0 flex-1"><h2>{title}</h2><p>{subtitle}</p></div>{children}</div>;}
export function OperationsCenter(p:Props){
 const {tasks,stages,users,now,dataReady,clockReady,mode,onMode,onOpenTask}=p;
 const [tab,setTab]=useState<Tab>('overview'),[category,setCategory]=useState<OperationsCategory>('all'),[period,setPeriod]=useState<OperationsPeriod>('month');
 const [drill,setDrill]=useState<{title:string;ids:string[]}|null>(null),[editColors,setEditColors]=useState(false),[colors,setColors]=useState(loadDashboardCardColors),[error,setError]=useState('');
 const [detail,setDetail]=useState<DashboardDetailSelection|null>(null);
 const [logsOpen,setLogsOpen]=useState(false);
 const [auditMessage,setAuditMessage]=useState('');
 const exportDataAudit=()=>{
  if(!p.isAdmin||!dataReady)return;
  try{
   const report=downloadDashboardDataAudit({tasks,stages,users,now,category,period,dataReady,clockReady});
   setAuditMessage('Arquivo gerado: '+report.processRows.length+' processos, '+report.checks.filter(c=>c.status==='divergente').length+' divergências de conciliação. Confira também as suspeitas de duplicidade.');
  }catch(e){recordTechnicalFailure(p.currentUserId,'dashboard','data-audit-export',e);setAuditMessage('Não foi possível gerar a auditoria de dados.');}
 };
 const root=useRef<HTMLDivElement>(null);
 const mosaic=useRef<HTMLDivElement>(null);
 // Pack natural-height cards using 4px tracks and a 12px vertical gap.
 useEffect(()=>{
  const grid=mosaic.current;
  if(!grid||typeof ResizeObserver==='undefined')return;
  const panels=Array.from(grid.children).filter((child):child is HTMLElement=>child instanceof HTMLElement);
  const measure=(panel:HTMLElement)=>{
   const height=panel.getBoundingClientRect().height;
   if(height<=0)return;
   const span='span '+Math.ceil((height+12)/4);
   if(panel.style.gridRowEnd!==span)panel.style.gridRowEnd=span;
  };
  const observer=new ResizeObserver(entries=>{
   for(const entry of entries)measure(entry.target as HTMLElement);
  });
  for(const panel of panels){measure(panel);observer.observe(panel,{box:'border-box'});}
  grid.dataset.mosaicReady='true';
  return ()=>{
   observer.disconnect();
   delete grid.dataset.mosaicReady;
   for(const panel of panels)panel.style.gridRowEnd='';
  };
 },[dataReady]);
 // Export only structural measurements, never process identifiers or card content.
 const dashboardDiagnostics=()=>{
  const grid=mosaic.current, bounds=grid?.getBoundingClientRect();
  const allowed=new Set(['ops-entries','ops-gauge','ops-attention','ops-stage-volume','ops-priority','ops-analytics','ops-workflow']);
  const round=(n:number)=>Math.round(n);
  return {view:'dashboard',dataReady,clockReady,viewport:{width:window.innerWidth,height:window.innerHeight},mosaic:{active:grid?.dataset.mosaicReady==='true',width:bounds?round(bounds.width):null,columns:grid?getComputedStyle(grid).gridTemplateColumns:null,cards:grid&&bounds?Array.from(grid.children).filter((node):node is HTMLElement=>node instanceof HTMLElement&&allowed.has(node.dataset.dashboardWindow||'')).map(card=>{
   const rect=card.getBoundingClientRect();
   return {id:card.dataset.dashboardWindow,x:round(rect.left-bounds.left),y:round(rect.top-bounds.top),width:round(rect.width),height:round(rect.height),scrollHeight:card.scrollHeight,clientHeight:card.clientHeight,order:getComputedStyle(card).order};
  }):[]}};
 };
 const scope=useMemo(()=>tasks.filter(t=>category==='all'||t.category===category),[tasks,category]);
 const snap=useMemo(()=>dataReady?dashboardSnapshot(scope,stages,users,now):null,[scope,stages,users,now,dataReady]);
 const health=useMemo(()=>dataReady&&clockReady?operationsSlaHealth(scope,stages,now):null,[scope,stages,now,dataReady,clockReady]);
 const volume=useMemo(()=>dataReady?operationsStageVolume(scope,stages):[],[scope,stages,dataReady]);
 const trend=useMemo(()=>dataReady?operationsTrend(scope,now,period):[],[scope,now,period,dataReady]);
 const minute=Math.floor(now.getTime()/60000)*60000;
 const model=useMemo(()=>dataReady?buildFlowIntelligence(tasks,stages,new Date(minute),48,clockReady):null,[tasks,stages,minute,dataReady,clockReady]);
 const byId=new Map(scope.map(t=>[t.id,t]));
 const risks=(model?.risks||[]).filter(r=>byId.has(r.taskId)&&(r.level==='critical'||r.level==='high'));
 const riskRows=Array.from(new Set(risks.map(r=>r.taskId))).map(id=>({task:byId.get(id)!,risk:risks.find(r=>r.taskId===id)!}));
 const active=scope.filter(t=>isOperationallyActive(t,stages));
 const priority=scope.filter(t=>isOpenPriorityProcess(t,stages)).map(task=>({task,priority:resolveProcessPriority(task,stages,now)})).filter(r=>r.priority.level==='alta'||r.priority.level==='urgente').sort((a,b)=>(a.priority.level==='urgente'?0:1)-(b.priority.level==='urgente'?0:1)||(a.priority.daysRemaining??Infinity)-(b.priority.daysRemaining??Infinity));
 const overdue=health?scope.filter(t=>dashboardSlaBucket(t,stages,now)==='prazo_vencido'):[];
 const final=scope.filter(t=>isTaskCompletedOrFinal(t.currentStageId,stages));
 const selected=tab;
 const scrollToSection=(id:Tab)=>document.getElementById('ops-section-'+id)?.scrollIntoView({block:'start',behavior:'auto'});
 const navigate=(id:Tab)=>{setDrill(null);setTab(id);if(mode!=='overview')onMode('overview');scrollToSection(id);};
 // Existing external routes remain usable; all content stays mounted.
 useEffect(()=>{if(mode==='overview')return;const id:Tab=mode==='intelligence'?'analytics':mode;setTab(id);scrollToSection(id);},[mode]);
 const show=(title:string,rows:ProcessTask[])=>setDetail({title,kind:'snapshot',rows});
 const expand=(title:string,rows?:ProcessTask[],note?:string)=><button type="button" className="ops-link" disabled={!dataReady} aria-label={'Expandir '+title} onClick={()=>setDetail({title,kind:rows?'snapshot':'trend',rows,note})}>Expandir ↗</button>;
 const style=(id:DashboardCardId)=>colors[id]?{'--ops-custom-bg':colors[id],'--ops-custom-text':bestCardTextColor(colors[id]!)} as React.CSSProperties:undefined;
 const cards=[{id:'kpi-total',label:'Processos cadastrados',value:snap?fmt(snap.totalTasks):'—',Icon:FileText,tone:'blue',items:scope},{id:'kpi-active',label:'Em andamento',value:snap?fmt(snap.activeCount):'—',Icon:PlayCircle,tone:'green',items:active},{id:'kpi-completed',label:'Em etapa final',value:snap?fmt(snap.emEtapaFinalCount):'—',Icon:CheckCircle2,tone:'purple',items:final},{id:'sla-overdue',label:'Vencidos',value:health?fmt(health.overdue):'—',Icon:AlertTriangle,tone:'red',items:overdue},{id:'panel-gauge',label:'Saúde do SLA',value:health?.percent!=null?pct(health.percent):'—',Icon:ShieldCheck,tone:'green',items:[]}] as const;
 const top=[...volume].sort((a,b)=>b.count-a.count).slice(0,5),max=Math.max(1,...top.map(r=>r.count));
 const legacy={tasks:scope,stages,users,now,currentUserId:p.currentUserId,isDashboardAdmin:p.isAdmin,showMoveControls:p.showMoveControls,onOpenTask,onNavigateToFilter:p.onNavigateToFilter};
 const historyProps={tasks:scope,stages,now};
 return <section className="ft-operations-center ft-glass-dashboard" aria-label="Central de Comando Operacional">
 <header className="ops-head"><div className="ops-heading"><span className="ops-icon"><BarChart3 size={26}/></span><div><h1>Central de Comando Operacional</h1><p>FLOWTASK · Operations Center — visão integrada e desempenho operacional</p></div></div><div className="ops-filters"><div><span className="ops-label">Tipo de processo</span><div className="ops-filter-group"><button type="button" aria-pressed={category==='all'} onClick={()=>{setCategory('all');setDrill(null);}}>Todos os processos</button>{OPERATIONS_TYPES.map(t=><button key={t.id} type="button" aria-pressed={category===t.id} onClick={()=>{setCategory(t.id);setDrill(null);}}>{t.label}</button>)}</div></div><div><span className="ops-label">Período · gráfico histórico</span><div className="ops-filter-group">{OPERATIONS_PERIODS.map(t=><button key={t.id} type="button" aria-pressed={period===t.id} onClick={()=>setPeriod(t.id)}>{t.label}</button>)}</div></div></div></header>
 <nav className="ops-tabs" aria-label="Atalhos da visão geral">{tabs.map(({id,label,Icon})=><button key={id} type="button" aria-current={selected===id?'page':undefined} onClick={()=>navigate(id)}><Icon size={18}/><span>{label}</span></button>)}</nav>
 <div className="ops-tools">{p.isAdmin&&<button type="button" disabled={!dataReady} title={!dataReady?"Aguardando base confirmada":"Exportar indicadores, cálculos, fontes e duplicidades"} onClick={exportDataAudit}><FileText size={14}/> Baixar auditoria da Dashboard (JSON)</button>}<button type="button" aria-expanded={logsOpen} aria-controls="ops-dashboard-logs" onClick={()=>setLogsOpen(v=>!v)}><FileText size={14}/> Logs técnicos</button><button onClick={()=>navigate('reports')}>Relatórios</button><button onClick={()=>navigate('automation')}>Automações</button>{p.onNewTask&&<button onClick={p.onNewTask}><Plus size={14}/> Novo processo</button>}{p.onSheets&&<button onClick={p.onSheets}>Planilhas</button>}<button type="button" aria-label="Editar cores" aria-expanded={Boolean(p.appearanceOpen)} onClick={()=>p.appearanceOpen?p.onCloseAppearance?.():p.onOpenAppearance?.()}><Palette size={16}/></button>{p.isAdmin&&<button aria-label="Configurar dashboard" onClick={p.onSettings}><Settings2 size={16}/></button>}</div>
 {auditMessage&&<p role="status" className="ops-notice">{auditMessage}</p>}
 {p.isAdmin&&!dataReady&&<p className="text-xs">Auditoria de dados disponível após a confirmação da base.</p>}
 {logsOpen&&<div id="ops-dashboard-logs"><TechnicalLogsPanel uid={p.currentUserId} initialScope="dashboard" fixedScope diagnostics={dashboardDiagnostics} health={[{label:'Base compartilhada',state:dataReady?'confirmado':'pendente'},{label:'Expediente SLA',state:clockReady?'confirmado':'pendente'}]}/></div>}
 {p.appearanceOpen&&<CardTransparencyDialog onClose={()=>{setEditColors(false);p.onCloseAppearance?.();}}>
  {p.appearanceControl}
  <button type="button" aria-expanded={editColors} onClick={()=>setEditColors(v=>!v)} className="mt-2 w-full rounded-lg border border-slate-500 px-3 py-2 text-left text-xs font-semibold text-white">{editColors?'▾':'▸'} Temas específicos do Dashboard</button>
  {editColors&&<DashboardCardColorEditor colors={colors} onChange={next=>{try{saveDashboardCardColors(next);setColors(next);setError('');}catch(e){recordTechnicalFailure(p.currentUserId,'dashboard','card-colors-save',e);setError(String(e));}}} onClose={()=>setEditColors(false)}/>}
 </CardTransparencyDialog>}
 {error&&<p role="alert" className="ops-notice">{error}</p>}
 {!dataReady&&<p role="status" className="ops-notice">Aguardando confirmação dos processos e etapas. Indicadores indisponíveis.</p>}
 {dataReady&&!clockReady&&<p role="status" className="ops-notice">Expediente SLA ainda não confirmado. Indicadores de prazo indisponíveis; riscos sem SLA são parciais.</p>}
 <div ref={root} id="ops-section-overview" className="ops-body">
 <DashboardWindowLayout rootRef={root} isAdmin={p.isAdmin} userId={p.currentUserId} showControls={p.showMoveControls} compact/>
 <div className="ops-kpi-grid">{cards.map(({id,label,value,Icon,tone,items})=><article key={label} data-dashboard-window={'ops-'+id} className={'ops-card ops-kpi ops-tone-'+tone} style={style(id)}><button disabled={!dataReady||(label==='Vencidos'&&!health)||(label==='Saúde do SLA'&&!health)} onClick={()=>label==='Saúde do SLA'?show(label,scope.filter(t=>!['sem_sla','pausado'].includes(dashboardSlaBucket(t,stages,now)))):show(label,[...items])}><span className="ops-icon"><Icon size={25}/></span><span><span className="ops-kpi-label">{label}</span><strong>{value}</strong><small>Posição atual da base</small></span></button></article>)}</div>
 <div ref={mosaic} className="ops-mosaic-grid">
 <article data-dashboard-window="ops-entries" className="ops-card" style={style('panel-chart')}><Heading Icon={BarChart3} title="Entradas × Conclusões" subtitle="Volume registrado no período selecionado">{expand("Entradas × Conclusões")}</Heading>{dataReady?<TrendChart rows={trend}/>:<p>Aguardando dados confirmados.</p>}</article>
 <article data-dashboard-window="ops-gauge" className="ops-card" style={style('panel-gauge')}><Heading Icon={ShieldCheck} title="Saúde operacional" subtitle="Cumprimento de prazos · posição atual">{expand("Saúde operacional",health?scope.filter(t=>!['sem_sla','pausado'].includes(dashboardSlaBucket(t,stages,now))):[],"SLA medido: "+(health?fmt(health.measured):"indisponível")+" · No prazo: "+(health?fmt(health.onTime):"—")+" · Vencidos: "+(health?fmt(health.overdue):"—"))}</Heading><SlaSpeedometer className="ops-gauge" percent={health?.percent}/><div className="ops-health"><button disabled={!health} onClick={()=>show('SLA no prazo',scope.filter(t=>['dentro_do_prazo','proximo_do_vencimento','vencendo'].includes(dashboardSlaBucket(t,stages,now))))}>No prazo<strong>{health?fmt(health.onTime):'—'}</strong></button><button disabled={!health} onClick={()=>show('SLA vencido',overdue)}>Vencidos<strong>{health?fmt(health.overdue):'—'}</strong></button></div></article>
 <article data-dashboard-window="ops-attention" className="ops-card"><Heading Icon={Bell} title="Central de atenção" subtitle="Processos de maior criticidade">{expand("Central de atenção",riskRows.map(r=>r.task))}<button className="ops-link" onClick={()=>navigate('risk')}>Flow Risk <ArrowRight size={14}/></button></Heading><div className="ops-list">{dataReady?(riskRows.length?riskRows.slice(0,3).map(({task,risk})=><button className="ops-alert-row" key={task.id} onClick={()=>onOpenTask(task)}><span><strong>{task.processNumber}</strong><small>{processTypeLabel(task.category)}</small><small>{risk.detail}</small></span><span className={'ops-status '+(risk.level==='critical'?'critical':'high')}>{risk.level==='critical'?'Crítico':'Alto risco'}</span></button>):<p>Sem riscos altos ou críticos identificados.</p>):<p>Dados indisponíveis.</p>}</div></article>
 
 <article data-dashboard-window="ops-stage-volume" className="ops-card" style={style('panel-stages')}><Heading Icon={Layers} title="Etapas com maior volume" subtitle="Processos ativos por etapa">{expand("Etapas com maior volume",active)}</Heading>{dataReady?(top.length?top.map(({stage,count})=><button key={stage.id} className="ops-stage-row" onClick={()=>show(stage.name,active.filter(t=>t.currentStageId===stage.id))}><span>{stage.name}</span><span className="ops-bar"><i style={{width:count/max*100+'%',background:stage.color||'#579bff'}}/></span><strong>{fmt(count)} ({pct(count/Math.max(1,active.length)*100)})</strong></button>):<p>Sem processos ativos nesta seleção.</p>):<p>Dados indisponíveis.</p>}</article>
 <article data-dashboard-window="ops-priority" className="ops-card" style={style('panel-today')}><Heading Icon={Zap} title="Prioridades operacionais" subtitle="Alertas e ações que exigem atenção">{expand("Prioridades operacionais",[...new Map([...overdue,...final,...priority.map(r=>r.task)].map(t=>[t.id,t])).values()])}</Heading><div className="ops-list">{[{label:'processos vencidos',value:health?health.overdue:null,detail:'SLA atual',rows:overdue,tone:'red'},{label:'processos em etapa final',value:snap?snap.emEtapaFinalCount:null,detail:'Conferir situação de finalização',rows:final,tone:'amber'},{label:'processos com prioridade alta ou urgente',value:dataReady?priority.length:null,detail:'Vistoria, pagamento ou ajuste manual',rows:priority.map(r=>r.task),tone:'blue'}].map(r=><button key={r.label} disabled={r.value===null} className={'ops-alert-row ops-tone-'+r.tone} onClick={()=>show(r.label,r.rows)}><span><strong>{r.value===null?'—':fmt(r.value)} {r.label}</strong><small>{r.detail}</small></span><ArrowRight size={15}/></button>)}</div></article>
 <article data-dashboard-window="ops-analytics" className="ops-card"><Heading Icon={BarChart3} title="Analytics" subtitle="Mapa de calor e análises avançadas">{expand("Analytics — processos da seleção",scope,"O mapa de calor completo permanece disponível no painel Analytics.")}</Heading><div className="ops-analytics-preview"><p>Visualize concentrações de volume, risco e SLA por etapa, equipe e tipo de processo.</p><HeatPreview {...historyProps} ready={dataReady}/></div><button className="ops-primary" onClick={()=>navigate('analytics')}>Acessar mapa de calor e Analytics <ArrowRight size={16}/></button></article>
 {dataReady&&<section data-dashboard-window="ops-workflow" className="ops-card"><Heading Icon={Workflow} title="Esteira operacional" subtitle="Etapas reais do catálogo · processos em andamento">{expand("Esteira operacional",active)}</Heading>{volume.length?volume.map(({stage,count})=><button key={stage.id} className="ops-stage-row" onClick={()=>show(stage.name,active.filter(t=>t.currentStageId===stage.id))}><span>{stage.name}</span><span className="ops-bar"><i style={{width:count/Math.max(1,...volume.map(r=>r.count))*100+'%',background:stage.color||'#579bff'}}/></span><strong>{fmt(count)}</strong></button>):<p>Nenhum processo ativo.</p>}</section>}
 </div></div>
 {drill&&dataReady&&<section className="ops-card"><Heading Icon={Layers} title={drill.title} subtitle="Processos correspondentes ao indicador selecionado"><button className="ops-link" onClick={()=>setDrill(null)}>Fechar</button></Heading><div className="ops-drill">{drill.ids.map(id=>byId.get(id)).filter((t):t is ProcessTask=>Boolean(t)).map(t=><button key={t.id} className="ops-alert-row" onClick={()=>onOpenTask(t)}><span><strong>{t.processNumber} · {t.clientName||t.taskName}</strong><small>{stages.find(s=>s.id===t.currentStageId)?.name||'Etapa não localizada'}</small></span><ArrowRight size={16}/></button>)}{!drill.ids.length&&<p>Nenhum processo nesta seleção.</p>}</div></section>}
 {dataReady&&clockReady?<DashboardView {...legacy} section="integrated"/>:<div className="ops-integrated-unavailable">{([{id:'flow',label:'Fluxo operacional'},{id:'deadlines',label:'Prazos e prioridades'},{id:'productivity',label:'Produtividade'},{id:'analytics',label:'Analytics'}] as const).map(({id,label})=><section key={id} id={'ops-section-'+id} className="ops-card"><h2>{label}</h2><p role="status">Aguardando dados e expediente SLA confirmados.</p></section>)}</div>}
 <section className="ops-integrated-group" aria-label="Analytics avançado">{p.renderIntelligence('analytics',scope)}</section>
 <section id="ops-section-risk" className="ops-integrated-group" aria-label="Flow Risk"><h2 className="ops-integrated-title">Flow Risk</h2><p className="text-xs">Análise global de riscos, inclusive duplicidades entre categorias; os filtros da visão geral não restringem esta auditoria.</p>{p.renderIntelligence('risk',tasks)}</section>
 <section id="ops-section-reports" className="ops-integrated-group" aria-label="Relatórios"><h2 className="ops-integrated-title">Relatórios</h2><p className="text-xs">Relatórios da base completa, com os próprios filtros.</p>{!dataReady&&<p role="status">Aguardando confirmação da base para exibir os relatórios.</p>}<div hidden={!dataReady}>{p.reports}</div></section>
 <section id="ops-section-automation" className="ops-integrated-group" aria-label="Automações"><h2 className="ops-integrated-title">Automações</h2>{p.renderIntelligence('rules',tasks)}</section>
 {detail&&<DashboardDetail key={detail.title} selection={detail} tasks={scope} stages={stages} now={now} period={period} dataReady={dataReady} onClose={()=>setDetail(null)} onOpenTask={onOpenTask}/>}
 </section>;
}
function TrendChart({rows}:{rows:ReturnType<typeof operationsTrend>}){
 const max=Math.max(1,...rows.flatMap(r=>[r.entries,r.completed])),x=(i:number)=>40+i*540/Math.max(1,rows.length-1),y=(n:number)=>155-n/max*125;
 return <><svg viewBox="0 0 600 185" className="ops-trend" role="img" aria-label="Entradas e conclusões registradas"><g opacity=".25">{[0,1,2,3,4].map(i=><g key={i}><line x1="35" x2="585" y1={y(max*i/4)} y2={y(max*i/4)} stroke="currentColor"/><text x="30" y={y(max*i/4)+3} fill="currentColor" fontSize="10" textAnchor="end">{Math.round(max*i/4)}</text></g>)}</g>{(['entries','completed'] as const).map((key,j)=><g key={key}><polyline fill="none" stroke={j?'#34d399':'#579bff'} strokeWidth="2.5" points={rows.map((r,i)=>x(i)+','+y(r[key])).join(' ')}/>{rows.map((r,i)=><circle key={i} cx={x(i)} cy={y(r[key])} r="3" fill={j?'#34d399':'#579bff'}><title>{r.label}: {r[key]}</title></circle>)}</g>)}{rows.map((r,i)=>i%Math.max(1,Math.ceil(rows.length/8))===0?<text key={i} x={x(i)} y="177" textAnchor="middle" fill="currentColor" fontSize="10">{r.label}</text>:null)}</svg><div className="ops-chart-legend"><span><i style={{background:'#579bff'}}/> Entradas ({fmt(rows.reduce((a,b)=>a+b.entries,0))})</span><span><i style={{background:'#34d399'}}/> Conclusões registradas ({fmt(rows.reduce((a,b)=>a+b.completed,0))})</span></div></>;
}
function HeatPreview({tasks,now,ready}:{tasks:ProcessTask[];stages:Stage[];now:Date;ready:boolean}){
 if(!ready)return <small>Sem dados confirmados</small>;
 const days=Array.from({length:35},(_,i)=>{const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()-34+i);return {d,count:tasks.reduce((a,t)=>a+(t.history||[]).filter(h=>{const v=new Date(h.timestamp);return v.toDateString()===d.toDateString()&&v<=now;}).length,0)};});
 const max=Math.max(1,...days.map(d=>d.count));return <div className="ops-heat-preview" aria-label="Movimentações dos últimos 35 dias">{days.map(({d,count})=><span key={d.toISOString()} title={d.toLocaleDateString('pt-BR')+': '+count+' movimentações'} style={{background:count?'#34d399':'currentColor',opacity:count ? .2+.8*count/max : .12}}/>)}</div>;
}
