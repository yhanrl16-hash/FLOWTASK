import {DashboardDetail,type DashboardDetailSelection} from './DashboardDetail';
import {DashboardOverviewBands,overviewStatusRows,overviewSlaRows} from './DashboardOverviewBands';
import {DASHBOARD_ROTATION_MS} from '../utils/dashboardWindowLayout';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Home,Workflow,CalendarClock,BarChart3,ShieldAlert,LineChart,FileText,ShieldCheck,Zap,Settings2,Palette,Plus} from 'lucide-react';
import type {ProcessTask,Stage,User} from '../types';
import {dashboardSnapshot} from '../utils/dashboardSnapshot';
import {dashboardApprovalForwardings} from '../utils/dashboardApprovalForwardings';
import {isOperationallyActive,dashboardSlaBucket,hasCorrectionRework,matchesDashboardStage,matchesDashboardSla} from '../utils/dashboardMetrics';
import {isTaskCompletedOrFinal} from '../utils/sla';
import {resolveProcessPriority,isOpenPriorityProcess} from '../utils/processPriority';
import {buildFlowIntelligence} from '../utils/flowIntelligence';
import {flowCommandStages,flowCommandRisks,flowCommandOwnership,duplicateMetricOwners,inspectFlowCommandLayout,FLOWCOMMAND_PANELS} from '../utils/flowCommandModel';
import {formatReportElapsed} from '../utils/reportOperationalMetrics';
import {OPERATIONS_TYPES,operationsSlaHealth,type OperationsCategory} from '../utils/operationsCenter';
import {DashboardWindowLayout} from './DashboardWindowLayout';
import {DASHBOARD_PERIOD_OPTIONS,initialDashboardPeriodSelection,selectDashboardPeriod,type DashboardPeriod} from '../utils/dashboardPeriodSelection';
import {initialCustomPeriod,editCustomPeriod,applyCustomPeriod,clearCustomPeriod,customPeriodHasUnappliedChanges,formatCustomPeriodDay} from '../utils/dashboardCustomPeriod';
import {resolveDashboardPeriod} from '../utils/dashboardPeriodRange';
import {dashboardGlobalTrend,dashboardMovementSeries,dashboardForwardingSeries,dashboardMonthRange,intersectDashboardRanges} from '../utils/dashboardTemporalSeries';
import {dashboardCounterScope} from '../utils/dashboardCounterScope';
import {getApprovalNavigationBuckets} from '../utils/approvalNavigation';
import {getArchiveNavigationBuckets} from '../utils/archiveNavigation';
import {getProcessesInNavigationGroup} from '../utils/processNavigationCounts';
import {TechnicalLogsPanel} from './TechnicalLogsPanel';
import {downloadDashboardDataAudit} from '../utils/dashboardDataAudit';
import {recordTechnicalFailure} from '../utils/technicalLogs';
import {DashboardView} from './DashboardView';
import {DashboardCardColorEditor} from './DashboardCardColorEditor';
import {CardTransparencyDialog} from './CardTransparencyControl';
import {loadDashboardCardColors,saveDashboardCardColors,bestCardTextColor,type DashboardCardId} from '../utils/dashboardCardColors';
import './OperationsCenter.css';
type Mode='overview'|'reports'|'intelligence'|'automation';
type ToolSection='reports'|'automation';
type Props={tasks:ProcessTask[];stages:Stage[];users:User[];now:Date;dataReady:boolean;clockReady:boolean;currentUserId:string;isAdmin:boolean;showMoveControls:boolean;mode:Mode;onMode:(m:Mode)=>void;onOpenTask:(t:ProcessTask)=>void;onNavigateToFilter:(type:string,value:string)=>void;onNewTask?:()=>void;onSheets?:()=>void;onSettings:()=>void;appearanceControl?:React.ReactNode;appearanceOpen?:boolean;onOpenAppearance?:()=>void;onCloseAppearance?:()=>void;renderIntelligence:(section:'analytics'|'risk'|'rules',tasks:ProcessTask[])=>React.ReactNode;reports:React.ReactNode};
const fmt=(n:number)=>n.toLocaleString('pt-BR');
const pct=(n:number)=>n.toLocaleString('pt-BR',{maximumFractionDigits:1})+'%';
function Heading({Icon,title,subtitle,children}:{Icon:typeof Home;title:string;subtitle:string;children?:React.ReactNode}){return <div className="ops-card-heading"><span className="ops-icon"><Icon size={19}/></span><div className="min-w-0 flex-1"><h2>{title}</h2>{subtitle&&<p>{subtitle}</p>}</div>{children}</div>;}
export function OperationsCenter(p:Props){
 const {tasks,stages,users,now,dataReady,clockReady,mode,onMode,onOpenTask}=p;
 const tab='overview' as const;
 const [toolSection,setToolSection]=useState<ToolSection|null>(mode==='reports'?'reports':mode==='automation'?'automation':null);
 const [category,setCategory]=useState<OperationsCategory>('all');
 const [periodSelection,setPeriodSelection]=useState(initialDashboardPeriodSelection);
 const [customPeriod,setCustomPeriod]=useState(initialCustomPeriod);
 const [counterPreset,setCounterPreset]=useState<Exclude<DashboardPeriod,'custom'>>('all');
 const period=periodSelection.historical;
 const [editColors,setEditColors]=useState(false),[colors,setColors]=useState(loadDashboardCardColors),[error,setError]=useState('');
 const [detail,setDetail]=useState<DashboardDetailSelection|null>(null),[logsOpen,setLogsOpen]=useState(false),[auditMessage,setAuditMessage]=useState('');
 const root=useRef<HTMLDivElement>(null),mosaic=useRef<HTMLDivElement>(null);
 const [rotation,setRotation]=useState(0),[autoRotate,setAutoRotate]=useState(true);
 useEffect(()=>{if(!autoRotate||!dataReady||p.showMoveControls||detail||p.appearanceOpen||logsOpen||toolSection)return;const timer=window.setInterval(()=>{if(document.visibilityState!=='visible'||window.matchMedia('(prefers-reduced-motion: reduce)').matches||root.current?.contains(document.activeElement)||root.current?.querySelector('button:hover,select:hover,input:hover'))return;setRotation(i=>i+1);},DASHBOARD_ROTATION_MS);return ()=>window.clearInterval(timer);},[tab,autoRotate,dataReady,p.showMoveControls,detail,p.appearanceOpen,logsOpen,toolSection]);
 const visualRotation=p.showMoveControls?0:rotation;
 const scope=useMemo(()=>tasks.filter(t=>category==='all'||t.category===category),[tasks,category]);
 const counterRange=useMemo(()=>periodSelection.selected==='custom'&&customPeriod.applied?customPeriod.applied:resolveDashboardPeriod(counterPreset,now),[periodSelection.selected,customPeriod.applied,counterPreset,now]);
 const counterScope=useMemo(()=>dashboardCounterScope(scope,counterRange,now,t=>isOperationallyActive(t,stages)),[scope,counterRange,now,stages]);
 const snap=useMemo(()=>dataReady?dashboardSnapshot(counterScope.stock,stages,users,now,{registered:counterScope.registered,financial:scope,financialRange:counterRange}):null,[counterScope,scope,stages,users,now,dataReady,counterRange]);
 const health=useMemo(()=>dataReady&&clockReady?operationsSlaHealth(counterScope.stock,stages,now):null,[counterScope,stages,now,dataReady,clockReady]);
 const trend=useMemo(()=>dataReady?dashboardGlobalTrend(scope,counterRange,now).buckets:[],[scope,now,counterRange,dataReady]);
 const [forwardingMonth,setForwardingMonth]=useState('');
 const forwarded=useMemo(()=>dataReady?dashboardApprovalForwardings(scope,now,forwardingMonth,counterRange):null,[scope,now,forwardingMonth,dataReady,counterRange]);
 const forwardingRange=useMemo(()=>forwardingMonth?intersectDashboardRanges(counterRange,dashboardMonthRange(forwardingMonth,now)):counterRange,[counterRange,forwardingMonth,now]);
 const forwardingSeries=useMemo(()=>forwarded?dashboardForwardingSeries(forwarded.periodTasks,forwardingRange,now):[],[forwarded,forwardingRange,now]);
 const stageModel=useMemo(()=>dataReady?flowCommandStages(scope,stages,now,clockReady,counterScope.stock,counterRange):null,[scope,counterScope,counterRange,stages,now,dataReady,clockReady]);
 const minute=Math.floor(now.getTime()/60000)*60000;
 const model=useMemo(()=>dataReady?buildFlowIntelligence(tasks,stages,new Date(minute),48,clockReady):null,[tasks,stages,minute,dataReady,clockReady]);
 const riskModel=useMemo(()=>flowCommandRisks(model?.risks||[],new Set(scope.map(t=>t.id))),[model,scope]);
 const [mapMonth,setMapMonth]=useState(''),[mapStage,setMapStage]=useState('all'),[mapUser,setMapUser]=useState('all'),[mapDay,setMapDay]=useState<string|null>(null);
 const movementTasks=useMemo(()=>scope.map(task=>({...task,history:(task.history||[]).filter(h=>(mapStage==='all'||h.newStageName===mapStage)&&(mapUser==='all'||h.user===mapUser))})),[scope,mapStage,mapUser]);
 const movementRange=useMemo(()=>mapMonth?intersectDashboardRanges(counterRange,dashboardMonthRange(mapMonth,now)):counterRange,[counterRange,mapMonth,now]);
 const movements=useMemo(()=>dataReady?dashboardMovementSeries(movementTasks,movementRange,now):[],[movementTasks,now,dataReady,movementRange]);
 const selectedMovement=movements.find(row=>row.key===mapDay);
 const selectedMovements=selectedMovement?.events??[];
 const changeMapMonth=(value:string)=>{setMapMonth(value);setMapDay(null);};
 const byId=new Map(scope.map(t=>[t.id,t]));
 const active=counterScope.stock.filter(t=>isOperationallyActive(t,stages));
 const attention=riskModel.attention.flatMap(r=>{const task=byId.get(r.taskId);return task?[{task,risks:r.risks}]:[];});
 const priorityTasks=counterScope.stock.filter(t=>isOpenPriorityProcess(t,stages)).map(task=>({task,priority:resolveProcessPriority(task,stages,now)})).filter(row=>['alta','urgente'].includes(row.priority.level)).sort((a,b)=>(a.priority.level==='urgente'?0:1)-(b.priority.level==='urgente'?0:1)||(a.priority.daysRemaining??Infinity)-(b.priority.daysRemaining??Infinity));
 const counterStockIds=new Set(counterScope.stock.map(t=>t.id));
 const payments=riskModel.paymentIds.flatMap(id=>{const task=byId.get(id);return task&&counterStockIds.has(id)?[task]:[];});
 const jump=(id:string)=>{document.getElementById(id)?.scrollIntoView({block:'start',behavior:'auto'});};
 const openTool=(id:ToolSection)=>{if(toolSection===id)jump('ops-section-'+id);setToolSection(id);onMode(id);};
 useEffect(()=>{if(mode==='reports'||mode==='automation')setToolSection(mode);else{setToolSection(null);if(mode==='intelligence')jump('ops-section-analytics');}},[mode]);
 useEffect(()=>{if(toolSection)jump('ops-section-'+toolSection);},[toolSection]);
 // Dense 2px tracks: independent content heights, six-pixel gutters. Observe only actual windows.
 useEffect(()=>{
  const grid=mosaic.current;if(!grid||typeof ResizeObserver==='undefined')return;
  const cards=Array.from(grid.querySelectorAll<HTMLElement>(':scope > [data-dashboard-window]'));
  const measure=(card:HTMLElement)=>{const height=card.getBoundingClientRect().height;if(height<=0)return;const gap=Number.parseFloat(getComputedStyle(grid).getPropertyValue('--fc-gap'))||10;const span='span '+Math.ceil((height+gap)/2);if(card.style.gridRowEnd!==span)card.style.gridRowEnd=span;};
  const observer=new ResizeObserver(entries=>{for(const entry of entries)measure(entry.target as HTMLElement);});
  for(const card of cards){measure(card);observer.observe(card,{box:'border-box'});}
  grid.dataset.mosaicReady='true';
  return ()=>{observer.disconnect();delete grid.dataset.mosaicReady;for(const card of cards)card.style.gridRowEnd='';};
 },[tab,dataReady]);
 const dashboardDiagnostics=()=>{
  const grid=mosaic.current,container=root.current,bounds=container?.getBoundingClientRect();
  const cards=container&&bounds?Array.from(container.querySelectorAll<HTMLElement>('[data-dashboard-window]')).map(card=>{const r=card.getBoundingClientRect();return {id:card.dataset.dashboardWindow||'',x:Math.round(r.left-bounds.left),y:Math.round(r.top-bounds.top),width:Math.round(r.width),height:Math.round(r.height),scrollHeight:card.scrollHeight,clientHeight:card.clientHeight};}):[];
  const indicatorGroups=container?Array.from(container.querySelectorAll<HTMLElement>('.fc-category-band,.fc-finance-band,.fc-status-strip,.fc-sla-strip')).map(group=>{
   const tiles=Array.from(group.querySelectorAll<HTMLElement>(':scope > .fc-band-tile')).map(tile=>{const rect=tile.getBoundingClientRect(),computed=getComputedStyle(tile);return {id:tile.dataset.indicatorKey,tone:tile.dataset.indicatorTone,width:rect.width,height:rect.height,background:computed.backgroundColor,alpha:computed.getPropertyValue('--ft-live-glass-alpha').trim()};});
   const spread=(values:number[])=>values.length?Math.max(...values)-Math.min(...values):0;
   const widthSpread=spread(tiles.map(t=>t.width)),heightSpread=spread(tiles.map(t=>t.height));
   return {group:group.className,count:tiles.length,width:group.clientWidth,scrollWidth:group.scrollWidth,columns:getComputedStyle(group).gridTemplateColumns,widthSpread,heightSpread,uniform:widthSpread<=1&&heightSpread<=1,tiles};
  }):[];
  const declared=flowCommandOwnership();
  const observed=cards.flatMap(card=>{const keys=FLOWCOMMAND_PANELS[card.id as keyof typeof FLOWCOMMAND_PANELS]||[];return keys.map(key=>({panel:card.id,key}));});
  return {view:'dashboard',activeTab:tab,dataReady,clockReady,category,period,requestedPeriod:periodSelection.selected,requestedCustomRange:periodSelection.selected==='custom'?customPeriod.applied:null,counterRange,counterScope:{registered:counterScope.registered.length,stock:counterScope.stock.length,undatedActive:counterScope.undatedActive,finance:'rubricas atuais por data de aprovação/cálculo, pagamentos por data efetiva/prevista'},rotation:{enabled:autoRotate,intervalMs:DASHBOARD_ROTATION_MS,offset:visualRotation,pausedForLayoutEditing:p.showMoveControls,indicatorOrder:container?Array.from(container.querySelectorAll<HTMLElement>('[data-indicator-key]')).map(el=>el.dataset.indicatorKey):[],panelOrder:[...cards].sort((a,b)=>a.y-b.y||a.x-b.x).map(card=>card.id)},indicatorGroups,viewport:{width:window.innerWidth,height:window.innerHeight},mosaic:{active:grid?.dataset.mosaicReady==='true',width:bounds?.width??null,columns:grid?getComputedStyle(grid).gridTemplateColumns:null,cards,...inspectFlowCommandLayout(cards,grid?Number.parseFloat(getComputedStyle(grid).getPropertyValue('--fc-gap'))||10:10)},uniqueness:{declared,observed,duplicateOwners:duplicateMetricOwners(observed),missingPanels:tab==='overview'?Object.keys(FLOWCOMMAND_PANELS).filter(id=>!cards.some(c=>c.id===id)):null,coverage:'Contrato de propriedade dos indicadores da visão geral; não é análise semântica universal de relatórios.'},displayed:tab==='overview'&&dataReady?{base:snap?{total:snap.totalTasks,active:snap.activeCount,final:snap.emEtapaFinalCount,canceled:snap.canceladosCount,archive:snap.archiveCount}:null,categories:snap?{unilateral:snap.unilateralCount,bilateral:snap.bilateralCount,legal:snap.acordoCount}:null,processIndicators:overviewStatusRows(snap).map(([label,value,,filter])=>({label,value,filter})),trend,approvalForwardings:forwarded?{source:forwarded.source,timezone:forwarded.timezone,month:forwarded.month,periodCount:forwarded.periodTasks.length,today:{day:forwarded.today.day,count:forwarded.today.count},days:forwardingSeries.map(({key,label,count})=>({day:key,label,count}))}:null,stages:stageModel,priority:priorityTasks.map(({task,priority})=>({id:task.id,level:priority.level,reason:priority.reason})),productivity:snap?.responsibleStats.map(({user,...stats})=>({userId:user.id,...stats, vencidas:clockReady?stats.vencidas:null})),sla:health?{...health,rows:overviewSlaRows(snap).map(([label,value,filter])=>({label,value,filter}))}:null,riskReference:{scope:'Recorte da categoria sem SLA/pagamento; referência de diagnóstico, não a lista global renderizada pelo Flow Risk.',uniqueProcesses:attention.length,byKind:Object.fromEntries([...new Set(attention.flatMap(r=>r.risks.map(x=>x.kind)))].map(kind=>[kind,attention.filter(r=>r.risks.some(x=>x.kind===kind)).length]))},movements:movements.map(({key,label,count})=>({date:key,label,count})),movementFilters:{month:mapMonth||null,stage:mapStage,userSelected:mapUser!=='all',selectedDay:mapDay},finance:snap?{...snap.finance,paymentRisk:payments.length}:null}:null};
 };
 const exportDataAudit=()=>{if(!p.isAdmin||!dataReady)return;try{const report=downloadDashboardDataAudit({tasks,stages,users,now,category,period,dataReady,clockReady,globalRange:counterRange,movementFilter:{range:movementRange,stage:mapStage,user:mapUser},flowCommand:dashboardDiagnostics()});setAuditMessage('Auditoria gerada: '+report.processRows.length+' processos.');}catch(e){recordTechnicalFailure(p.currentUserId,'dashboard','data-audit-export',e);setAuditMessage('Não foi possível gerar a auditoria de dados.');}};
 const show=(title:string,rows:ProcessTask[],note?:string)=>setDetail({title,kind:'snapshot',rows,note});
 const showCounterFilter=(type:string,value:string)=>{
  // No recorte integral sem categoria, preservar a navegação existente.
  if(counterRange.kind==='all'&&category==='all'){p.onNavigateToFilter(type,value);return;}
  const stock=counterScope.stock;
  let rows:ProcessTask[];
  if(type==='category')rows=counterScope.registered.filter(t=>t.category===value);
  else if(type==='stage')rows=stock.filter(t=>matchesDashboardStage(t,stages,value,now));
  else if(type==='sla')rows=stock.filter(t=>matchesDashboardSla(t,stages,now,value));
  else if(type==='group'&&value==='approvals'){const b=getApprovalNavigationBuckets(stock,stages,now);rows=[...b.pending,...b.sent,...b.approved];}
  else if(type==='group'&&value==='archive'){const b=getArchiveNavigationBuckets(stock,stages);rows=[...b.pending,...b.sent];}
  else if(type==='group'&&(value==='payments'||value==='completed'))rows=getProcessesInNavigationGroup(stock,stages,value);
  else {p.onNavigateToFilter(type,value);return;}
  const label=type==='category'?value: type==='sla'?overviewSlaRows(snap).find(row=>row[2]===value)?.[0]:overviewStatusRows(snap).find(row=>row[2]===type&&row[3]===value)?.[0];
  show(label??value,rows,type==='category'?'Cadastros no período.':'Situação atual dos processos no recorte operacional.');
 };
 const expand=(title:string,action:()=>void,disabled=!dataReady)=><button type="button" className="ops-link fc-expand" title={'Expandir '+title} aria-label={'Expandir '+title} disabled={disabled} onClick={action}>Detalhes <span aria-hidden="true">↗</span></button>;
 const style=(id:DashboardCardId)=>colors[id]?{'--ops-custom-bg':colors[id],'--ops-custom-text':bestCardTextColor(colors[id]!)} as React.CSSProperties:undefined;
 const legacy={tasks:counterScope.stock,stages,users,now,clockReady,currentUserId:p.currentUserId,isDashboardAdmin:p.isAdmin,showMoveControls:p.showMoveControls,onOpenTask,onNavigateToFilter:p.onNavigateToFilter};
 return <section className="ft-operations-center ft-glass-dashboard ft-flowcommand" aria-label="FlowCommand">
 <header className="ops-head"><div className="ops-heading"><span className="ops-icon"><BarChart3 size={19}/></span><div><h1>FLOWCOMMAND</h1><p>Central de comando operacional</p></div></div><div className="ops-filters"><label className="ops-label">Categoria <select aria-label="Categoria da Dashboard" value={category} onChange={e=>{setCategory(e.target.value as OperationsCategory);setDetail(null);setMapDay(null);}}><option value="all">Todas</option>{OPERATIONS_TYPES.map(t=><option key={t.id} value={t.id}>{t.label}</option>)}</select></label><label className="ops-label">Período da Dashboard <select aria-label="Período da Dashboard" aria-describedby="dashboard-period-status" value={periodSelection.selected} onChange={e=>{const value=e.target.value;setPeriodSelection(previous=>selectDashboardPeriod(previous,value));const option=DASHBOARD_PERIOD_OPTIONS.find(item=>item.id===value);if(option&&option.id!=='custom'){setCounterPreset(option.id);setCustomPeriod(clearCustomPeriod());}setDetail(null);setMapDay(null);}}>{DASHBOARD_PERIOD_OPTIONS.map(t=><option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
 {periodSelection.selected==='custom'&&<div className="ops-custom-period" role="group" aria-label="Período personalizado">
  <label className="ops-label">Data inicial<input type="date" lang="pt-BR" aria-label="Data inicial" aria-describedby="dashboard-custom-period-feedback" aria-invalid={Boolean(customPeriod.error)} value={customPeriod.draft.from} onChange={e=>{const value=e.target.value;setCustomPeriod(previous=>editCustomPeriod(previous,'from',value));}}/></label>
  <label className="ops-label">Data final<input type="date" lang="pt-BR" aria-label="Data final" aria-describedby="dashboard-custom-period-feedback" aria-invalid={Boolean(customPeriod.error)} value={customPeriod.draft.to} onChange={e=>{const value=e.target.value;setCustomPeriod(previous=>editCustomPeriod(previous,'to',value));}}/></label>
  <div className="ops-filter-group"><button type="button" onClick={()=>{setCustomPeriod(previous=>applyCustomPeriod(previous,now));setDetail(null);setMapDay(null);}}>Aplicar</button><button type="button" onClick={()=>{setCustomPeriod(clearCustomPeriod());setDetail(null);setMapDay(null);}}>Limpar</button></div>
  <div id="dashboard-custom-period-feedback" className="ops-custom-period-feedback" aria-live="polite">
   {customPeriod.error&&<span role="alert" className="ops-notice">{customPeriod.error}</span>}
   {customPeriod.applied?<span>Intervalo confirmado: {formatCustomPeriodDay(customPeriod.applied.startDay)} a {formatCustomPeriodDay(customPeriod.applied.endDay)}.{customPeriodHasUnappliedChanges(customPeriod)?' Alterações não aplicadas.':''}</span>:<span>Informe as datas (dd/mm/aaaa) e aplique para confirmar o intervalo.</span>}
  </div>
 </div>}
 </div><div className="ops-tools"><button type="button" aria-pressed={autoRotate} onClick={()=>setAutoRotate(v=>!v)} title="Alternar indicadores a cada 30 segundos; pausa durante interação e edição do layout">{autoRotate?'Pausar alternância':'Ativar alternância'}</button>{p.onNewTask&&<button onClick={p.onNewTask}><Plus size={14}/> Novo</button>}{p.onSheets&&<button onClick={p.onSheets}>Planilhas</button>}<button onClick={()=>openTool('reports')} title="Relatórios"><FileText size={14}/> Relatórios</button><button onClick={()=>openTool('automation')} title="Automações"><Zap size={14}/> Automações</button><button type="button" aria-expanded={logsOpen} aria-controls="ops-dashboard-logs" onClick={()=>setLogsOpen(v=>!v)}><ShieldCheck size={14}/> FlowAudit</button><button type="button" aria-label="Editar cores" aria-expanded={Boolean(p.appearanceOpen)} onClick={()=>p.appearanceOpen?p.onCloseAppearance?.():p.onOpenAppearance?.()}><Palette size={16}/></button>{p.isAdmin&&<button aria-label="Configurar dashboard" onClick={p.onSettings}><Settings2 size={16}/></button>}</div></header>

 <p id="dashboard-period-status" role="status" className="ops-notice">Contadores: {counterRange.kind==='range'?formatCustomPeriodDay(counterRange.startDay)+' a '+formatCustomPeriodDay(counterRange.endDay):counterRange.kind==='all'?'Todo o período':'Intervalo inválido'}. {periodSelection.selected==='custom'&&!customPeriod.applied?'Confirme as datas para alterar o recorte. ':''}Cadastro e categorias usam a data de abertura; etapas e SLA mostram situação atual dos processos com evento no período ou ainda ativos desde antes do fim, não uma reconstrução histórica. {counterScope.undatedActive>0?counterScope.undatedActive+' ativos sem data mantidos por segurança. ':''}Séries de entradas/conclusões, encaminhamentos e movimentações usam o mesmo intervalo. Finanças: valores atuais por data de cálculo ou aprovação; pagamentos por previsão ou baixa comprovada. Análises históricas complementares ainda em integração.</p>
 {logsOpen&&<div id="ops-dashboard-logs">{p.isAdmin&&<button type="button" className="ops-link" disabled={!dataReady} onClick={exportDataAudit}>Baixar auditoria de dados e layout (JSON)</button>}<TechnicalLogsPanel uid={p.currentUserId} initialScope="dashboard" fixedScope diagnostics={dashboardDiagnostics} health={[{label:'Base compartilhada',state:dataReady?'confirmado':'pendente'},{label:'Expediente SLA',state:clockReady?'confirmado':'pendente'}]}/></div>}
 {auditMessage&&<p role="status" className="ops-notice">{auditMessage}</p>}
 {p.appearanceOpen&&<CardTransparencyDialog onClose={()=>{setEditColors(false);p.onCloseAppearance?.();}}>{p.appearanceControl}<button type="button" aria-expanded={editColors} onClick={()=>setEditColors(v=>!v)} className="ops-link">Temas específicos da Dashboard</button>{editColors&&<DashboardCardColorEditor colors={colors} onChange={next=>{try{saveDashboardCardColors(next);setColors(next);setError('');}catch(e){recordTechnicalFailure(p.currentUserId,'dashboard','card-colors-save',e);setError(String(e));}}} onClose={()=>setEditColors(false)}/>}</CardTransparencyDialog>}
 {error&&<p role="alert" className="ops-notice">{error}</p>}
 {!dataReady&&<p role="status" className="ops-notice">Base ainda não confirmada. Indicadores indisponíveis.</p>}
 {dataReady&&!clockReady&&<p role="status" className="ops-notice">Expediente SLA não confirmado; indicadores de prazo indisponíveis.</p>}
 <div ref={root} id="ops-section-overview" className="ops-body"><DashboardWindowLayout rootRef={root} isAdmin={p.isAdmin} userId={p.currentUserId} showControls={p.showMoveControls} compact rotation={visualRotation}/>
 <DashboardOverviewBands snap={snap} clockReady={clockReady} rotation={visualRotation} paymentRisk={dataReady?payments.length:null} onPaymentRisk={()=>show('Riscos de pagamento',payments)} onFilter={showCounterFilter} onBase={kind=>kind==='total'?show('Processos cadastrados',counterScope.registered):kind==='active'?show('Em andamento',counterScope.stock.filter(t=>isOperationallyActive(t,stages))):show('Em etapa final',counterScope.stock.filter(t=>isTaskCompletedOrFinal(t.currentStageId,stages)))} onSlaDetails={()=>show('Processos com SLA em curso ou pausado',counterScope.stock.filter(t=>dashboardSlaBucket(t,stages,now)!=='sem_sla'))} style={style}/>
 <div ref={mosaic} className="ops-mosaic-grid">

 <article data-dashboard-window="ops-entries" className="ops-card" style={style('panel-chart')}><Heading Icon={BarChart3} title="Entradas × Conclusões" subtitle="Registros no período">{expand('Entradas × Conclusões',()=>setDetail({title:'Entradas × Conclusões',kind:'trend'}))}</Heading>{dataReady?<TrendChart rows={trend}/>:<p>—</p>}</article>
 <article data-dashboard-window="ops-approval-forwardings" className="ops-card" aria-label="Encaminhados para aprovação por dia">
  <Heading Icon={FileText} title="Encaminhados para aprovação" subtitle="Data efetiva registrada · horário de Brasília"/>
  {forwarded?<>{counterRange.kind==='range'&&<div className="fc-line"><button type="button" className="text-left" onClick={()=>show('Encaminhados para aprovação no período',forwarded.periodTasks,'Último encaminhamento efetivo registrado por processo.')}>No período selecionado</button><strong className="tabular-nums">{fmt(forwarded.periodTasks.length)}</strong></div>}<div className="fc-line">
   <button type="button" className="text-left" onClick={()=>show('Encaminhados para aprovação — '+forwarded.today.label,forwarded.today.tasks,'Último encaminhamento registrado por processo.')}>Hoje · {forwarded.today.label}</button>
   <strong className="tabular-nums">{fmt(forwarded.today.count)}</strong>
  </div>
  <div className="fc-map-controls"><label>Mês <input type="month" aria-label="Mês dos encaminhamentos para aprovação" value={forwardingMonth} max={forwarded.currentMonth} onChange={e=>setForwardingMonth(e.target.value)}/></label><button type="button" className="ops-link" onClick={()=>setForwardingMonth('')}>Período global</button></div>
  <div className="fc-heat-complete" role="group" aria-label="Quantidade de processos encaminhados por intervalo">
   {forwardingSeries.map(day=><button type="button" key={day.key} data-level={day.count===0?0:day.count<3?1:day.count<7?2:day.count<12?3:4} title={day.label+': '+day.count+' processos encaminhados'} aria-label={day.label+': '+day.count+' processos encaminhados'} onClick={()=>show('Encaminhados para aprovação — '+day.label,day.events,'Último encaminhamento registrado por processo.')}>
    <span>{day.label}</span><strong>{fmt(day.count)}</strong>
   </button>)}
  </div><p className="mt-2">Última data registrada por processo. Selecione um intervalo para ver os processos. {!forwardingSeries.length?'Sem registros neste recorte.':''}</p></>:<p>—</p>}
 </article>
 <article data-dashboard-window="ops-workflow" className="ops-card" style={style('panel-stages')}><Heading Icon={Workflow} title="Desempenho por etapa" subtitle="Ativos atuais · passagens encerradas no período">{expand('Desempenho por etapa',()=>show('Processos ativos por etapa',active))}</Heading>{stageModel?<><div className="fc-scroll"><table className="fc-table"><thead><tr><th>Etapa</th><th>Ativos</th><th>Passagens</th><th>Tempo médio</th></tr></thead><tbody>{stageModel.rows.map(row=><tr key={row.stageId}><th><button type="button" onClick={()=>show(row.name,active.filter(t=>t.currentStageId===row.stageId),'Processos ativos atualmente na etapa no recorte selecionado; passagens e média consideram a data de encerramento da etapa.')}>{row.name}</button></th><td>{fmt(row.active)}</td><td>{fmt(row.passages)}</td><td>{formatReportElapsed(row.averageMs)}</td></tr>)}</tbody></table>{!stageModel.rows.length&&<p>Sem registros.</p>}</div><div className="fc-line"><button type="button" onClick={()=>show("Processos encaminhados para correção",counterScope.stock.filter(t=>hasCorrectionRework(t,stages,now,counterRange)))}>Retrabalho por correção</button><strong>{stageModel.reworkBase?pct(stageModel.reworkCount/stageModel.reworkBase*100):'—'}</strong></div></>:<p>—</p>}</article>

 <article data-dashboard-window="ops-priorities" className="ops-card"><Heading Icon={CalendarClock} title="Prioridades operacionais" subtitle="Vistoria, primeira parcela e ajuste manual">{expand('Prioridades operacionais',()=>show('Prioridades operacionais',priorityTasks.map(r=>r.task)))}</Heading>{dataReady?<div className="fc-scroll">{priorityTasks.map(({task,priority})=><button key={task.id} type="button" className={'fc-risk-row '+(priority.level==='urgente'?'fc-risk-critical':'fc-risk-high')} onClick={()=>onOpenTask(task)}><strong>{task.processNumber}</strong><span>{priority.level.toUpperCase()} · {task.clientName||task.taskName}</span><small>{priority.reason}</small></button>)}{!priorityTasks.length&&<p>Nenhum processo com prioridade alta ou urgente.</p>}</div>:<p>—</p>}</article>
 <article data-dashboard-window="ops-attention" className="ops-card fc-wide" id="ops-section-risk"><Heading Icon={ShieldAlert} title="Flow Risk — Atenção e riscos" subtitle="Auditoria global de riscos, inclusive entre categorias"/><div className="fc-embedded-intelligence">{p.renderIntelligence('risk',tasks)}</div></article>
 <article data-dashboard-window="ops-analytics" className="ops-card fc-full-map" id="ops-section-movement-map"><Heading Icon={LineChart} title="Mapa de movimentações" subtitle={mapMonth?'Mês selecionado dentro do período global':'Movimentações no período global'}/>{dataReady?<><div className="fc-map-controls"><label>Mês <input type="month" value={mapMonth} onChange={e=>changeMapMonth(e.target.value)}/></label><button type="button" className="ops-link" onClick={()=>changeMapMonth('')}>Período global</button><label>Etapa <select value={mapStage} onChange={e=>{setMapStage(e.target.value);setMapDay(null);}}><option value="all">Todas</option>{stages.map(s=><option key={s.id} value={s.name}>{s.name}</option>)}</select></label><label>Responsável <select value={mapUser} onChange={e=>{setMapUser(e.target.value);setMapDay(null);}}><option value="all">Todos</option>{[...new Set(scope.flatMap(t=>(t.history||[]).map(h=>h.user)).filter(Boolean))].sort().map(user=><option key={user} value={user}>{user}</option>)}</select></label></div><div className="fc-heat-complete">{movements.map(d=><button type="button" key={d.key} data-level={d.count===0?0:d.count<3?1:d.count<7?2:d.count<12?3:4} aria-pressed={mapDay===d.key} title={d.label+': '+d.count+' movimentações'} aria-label={d.label+': '+d.count+' movimentações'} onClick={()=>setMapDay(old=>old===d.key?null:d.key)}><span>{d.label}</span><strong>{fmt(d.count)}</strong></button>)}</div><div className="fc-heat-legend" aria-label="Legenda de intensidade">{['0 · Nenhuma','1–2 · Baixa','3–6 · Média','7–11 · Alta','12+ · Muito alta'].map((label,i)=><span key={label}><i data-level={i}/>{label}</span>)}</div>{!movements.length&&<p>Sem movimentações neste recorte.</p>}{selectedMovement&&<div className="fc-scroll"><div className="fc-line"><strong>{selectedMovement.label} · {selectedMovements.length} movimentações · {new Set(selectedMovements.map(r=>r.task.id)).size} processos</strong><button type="button" onClick={()=>setMapDay(null)}>Fechar</button></div>{selectedMovements.map(({task,entry},i)=><button type="button" key={task.id+':'+i} className="fc-risk-row" onClick={()=>{const original=byId.get(task.id);if(original)onOpenTask(original);}}><strong>{task.processNumber}</strong><span>{entry.previousStageName} → {entry.newStageName}</span><small>{entry.user} · {new Date(entry.timestamp).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}</small></button>)}{!selectedMovements.length&&<p>Nenhuma movimentação registrada.</p>}</div>}</>:<p>—</p>}</article>

 {dataReady&&<DashboardView {...legacy} section="overviewSupplement"/>}
 <article data-dashboard-window="ops-advanced-analytics" className="ops-card fc-wide" id="ops-section-analytics"><Heading Icon={LineChart} title="Analytics avançado" subtitle="Decisões, espera, SLA histórico e distribuição de pendências"/><div className="fc-embedded-intelligence">{p.renderIntelligence('analytics',scope)}</div></article>
 </div>
 {toolSection&&<section id={'ops-section-'+toolSection} className="ops-card fc-tool-section"><div className="fc-status-heading"><h2>{toolSection==='reports'?'Relatórios':'Automações'}</h2><button type="button" className="ops-link" onClick={()=>{setToolSection(null);onMode('overview');}}>Fechar ferramenta ×</button></div>{toolSection==='reports'?(dataReady?p.reports:<p>Aguardando base confirmada.</p>):p.renderIntelligence('rules',tasks)}</section>}
 </div>

 {detail&&<DashboardDetail key={detail.title} selection={detail} tasks={scope} stages={stages} now={now} period={period} globalRange={counterRange} dataReady={dataReady} onClose={()=>setDetail(null)} onOpenTask={onOpenTask}/>}
 </section>;
}
function TrendChart({rows}:{rows:ReturnType<typeof dashboardGlobalTrend>['buckets']}){
 const max=Math.max(1,...rows.flatMap(r=>[r.entries,r.completed])),x=(i:number)=>40+i*540/Math.max(1,rows.length-1),y=(n:number)=>155-n/max*125;
 return <><svg viewBox="0 0 600 185" className="ops-trend" role="img" aria-label="Entradas e conclusões registradas"><g opacity=".55">{[0,1,2,3,4].map(i=><g key={i}><line x1="35" x2="585" y1={y(max*i/4)} y2={y(max*i/4)} stroke="currentColor"/><text x="30" y={y(max*i/4)+3} fill="currentColor" fontSize="13" textAnchor="end">{Math.round(max*i/4)}</text></g>)}</g>{(['entries','completed'] as const).map((key,j)=><g key={key}><polyline fill="none" stroke={j?'#34d399':'#579bff'} strokeWidth="2.5" points={rows.map((r,i)=>x(i)+','+y(r[key])).join(' ')}/>{rows.map((r,i)=><circle key={i} cx={x(i)} cy={y(r[key])} r="3" fill={j?'#34d399':'#579bff'}><title>{r.label}: {r[key]}</title></circle>)}</g>)}{rows.map((r,i)=>i%Math.max(1,Math.ceil(rows.length/8))===0?<text key={i} x={x(i)} y="177" textAnchor="middle" fill="currentColor" fontSize="10">{r.label}</text>:null)}</svg><div className="ops-chart-legend"><span><i style={{background:'#579bff'}}/> Entradas ({fmt(rows.reduce((a,b)=>a+b.entries,0))})</span><span><i style={{background:'#34d399'}}/> Conclusões registradas ({fmt(rows.reduce((a,b)=>a+b.completed,0))})</span></div></>;
}
