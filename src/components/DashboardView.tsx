import {SlaSpeedometer} from './SlaSpeedometer';
import {dashboardSnapshot} from '../utils/dashboardSnapshot';
import {dashboardSlaBucket,hasCorrectionRework,isStalled,openingBuckets,summarizeCompletionWork} from '../utils/dashboardMetrics';
import {resolveProcessPriority,isOpenPriorityProcess} from '../utils/processPriority';
import {summarizeReviewWork,formatConferenceWorkTime} from '../utils/conferenceWorkClock';
import {taskNameWithSale} from '../utils/processIdentity';
import React, {useState} from 'react';
import {DashboardWindowLayout} from './DashboardWindowLayout';
import {DashboardCardColorEditor} from './DashboardCardColorEditor';
import {loadDashboardCardColors,saveDashboardCardColors,bestCardTextColor} from '../utils/dashboardCardColors';
import type {DashboardCardColors,DashboardCardId} from '../utils/dashboardCardColors';
import {
  Clock,
  AlertTriangle,
  CheckCircle2,
  AlertOctagon,
  TrendingUp,
  Users,
  Layers,
  ArrowRight,
  ShieldAlert,
  Flame,
  Hourglass,
  Gavel,
  FileText,
  Camera,
  DollarSign,
  Calculator,
  Building,
  Palette,
} from 'lucide-react';
import { ProcessTask, Stage, User } from '../types';
import { calculateProcessSLA, formatDuration } from '../utils/sla';
import { Plus, FileSpreadsheet, RotateCcw } from 'lucide-react';
import {
  formatBRL,
} from '../utils/processCalculations';

interface DashboardViewProps {
  tasks: ProcessTask[];
  stages: Stage[];
  users: User[];
  now: Date;
  onOpenTask: (task: ProcessTask) => void;
  onNavigateToFilter: (filterType: string, value: string) => void;
  onOpenNewTask?: () => void;
  onOpenGoogleSheets?: () => void;
  onRestoreMockTasks?: () => void;
  currentUserId?:string;
  isDashboardAdmin?:boolean;
  showMoveControls?:boolean;
  section?:'all'|'flow'|'deadlines'|'productivity'|'analytics'|'integrated'|'overviewSupplement';
  clockReady?:boolean;
  /** Base própria do tempo de conclusão: conclusões registradas no período da Dashboard. */
  completionTasks?:ProcessTask[];
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  tasks,
  stages,
  users,
  now,
  onOpenTask,
  onNavigateToFilter,
  onOpenNewTask,
  onOpenGoogleSheets,
  onRestoreMockTasks,
  currentUserId='',
  isDashboardAdmin=false,
  showMoveControls=true,
  section='all',
  clockReady=true,
  completionTasks,
}) => {
  const dashboardRootRef=React.useRef<HTMLDivElement>(null);
  const [reviewClockVersion,setReviewClockVersion]=useState(0);
  React.useEffect(()=>{
    const refresh=()=>setReviewClockVersion(v=>v+1);
    const interval=window.setInterval(refresh,5000);
    window.addEventListener('storage',refresh);
    window.addEventListener('focus',refresh);
    return ()=>{window.clearInterval(interval);window.removeEventListener('storage',refresh);window.removeEventListener('focus',refresh);};
  },[]);
  const reviewWork=React.useMemo(()=>{
    try{return summarizeReviewWork(window.localStorage,currentUserId,tasks.map(t=>t.id));}
    catch{return summarizeReviewWork({length:0,key:()=>null,getItem:()=>null},currentUserId,[]);}
  },[tasks,currentUserId,reviewClockVersion]);
  const [showReviewDetails,setShowReviewDetails]=useState(false);
  const [showCompletionDetails,setShowCompletionDetails]=useState(false);
  const completionWork=React.useMemo(()=>summarizeCompletionWork(completionTasks??tasks,stages,now),[completionTasks,tasks,stages,now]);
  const formatCompletion=(ms:number|null)=>ms===null?'—':formatConferenceWorkTime(ms);

  const [period,setPeriod] = useState<'week'|'month'|'year'>('month');
  const [cardColors,setCardColors] = useState<DashboardCardColors>(loadDashboardCardColors);
  const [showCardColorEditor,setShowCardColorEditor] = useState(false);
  const [colorSaveError,setColorSaveError] = useState('');
  const changeCardColors=(next:DashboardCardColors)=>{
    try{
      saveDashboardCardColors(next);
      setCardColors(next);
      setColorSaveError('');
    }catch(error){
      setColorSaveError('Não foi possível salvar as cores: '+(error instanceof Error?error.message:String(error)));
    }
  };
  const cardColorProps=(id:DashboardCardId)=>{
    const color=cardColors[id];
    return {
      'data-dashboard-window':id==='panel-chart'||id==='panel-today'?undefined:id,
      ...(color?{
        'data-customized':'true' as const,
        style:{
          '--ft-dashboard-card-bg':color,
          '--ft-dashboard-card-text':bestCardTextColor(color),
        } as React.CSSProperties
      }:{})
    };
  };
  const chart = React.useMemo(()=>{
    return openingBuckets(tasks,now,period);
  },[tasks,now.getFullYear(),now.getMonth(),now.getDate(),period]);
  const [stalledHours,setStalledHours]=useState(48);
  const [heatmapMonth,setHeatmapMonth]=useState(()=>new Date(now.getFullYear(),now.getMonth(),1));
  const [heatmapSelectedDate,setHeatmapSelectedDate]=useState<string|null>(null);
  const [heatmapCategory,setHeatmapCategory]=useState('all');
  const [heatmapStage,setHeatmapStage]=useState('all');
  const [heatmapUser,setHeatmapUser]=useState('all');
  const heatmapEvents=React.useMemo(()=>tasks.flatMap(task=>(task.history||[]).map(entry=>({task,entry,at:new Date(entry.timestamp)})))
    .filter(event=>Number.isFinite(event.at.getTime())&&event.at.getFullYear()===heatmapMonth.getFullYear()&&event.at.getMonth()===heatmapMonth.getMonth()
      &&(heatmapCategory==='all'||event.task.category===heatmapCategory)
      &&(heatmapStage==='all'||event.entry.newStageName===heatmapStage)
      &&(heatmapUser==='all'||event.entry.user===heatmapUser)),[tasks,heatmapMonth,heatmapCategory,heatmapStage,heatmapUser]);
  const heatmapDateKey=(date:Date)=>date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0');
  const heatmapDays=React.useMemo(()=>{
    const first=new Date(heatmapMonth.getFullYear(),heatmapMonth.getMonth(),1);
    const offset=(first.getDay()+6)%7;
    return Array.from({length:Math.ceil((offset+new Date(first.getFullYear(),first.getMonth()+1,0).getDate())/7)*7},(_,i)=>{
      const date=new Date(first.getFullYear(),first.getMonth(),i-offset+1);
      const key=heatmapDateKey(date);
      const events=heatmapEvents.filter(event=>heatmapDateKey(event.at)===key);
      return {date,key,events,uniqueProcesses:new Set(events.map(event=>event.task.id)).size,inMonth:date.getMonth()===first.getMonth()};
    });
  },[heatmapMonth,heatmapEvents]);
  const selectedHeatmapDay=heatmapDays.find(day=>day.key===heatmapSelectedDate);
  const stalledTasks=React.useMemo(()=>tasks.filter(t=>isStalled(t,stages,now,stalledHours)),[tasks,stages,now.getTime(),stalledHours]);
  const reworkedTasks=React.useMemo(()=>tasks.filter(t=>hasCorrectionRework(t,stages,now)),[tasks,stages,now.getTime()]);
  const [selectedChartBar,setSelectedChartBar]=useState<number|null>(null);
  const [chartMode,setChartMode]=useState<'bars'|'line'>('bars');
  const snapshot=React.useMemo(()=>dashboardSnapshot(tasks,stages,users,now),[tasks,stages,users,now]);
  const {activeCount,slaCount,pausedCount,totalTasks,emConferenciaCount,emAprovacaoCount,aguardandoPagamentoCount,pagamentoEmAndamentoCount,finalizadosCount,emEtapaFinalCount,canceladosCount,dentroDoPrazo,proximoVencimento,vencendo,vencidos,vencidos24h,vencidos48h,responsibleStats,stageStats,unilateralCount,bilateralCount,acordoCount,expiredInspections,pendingInspections,finance}=snapshot;
  const priorityTasks=tasks.filter(t=>isOpenPriorityProcess(t,stages)).map(task=>({task,priority:resolveProcessPriority(task,stages,now)})).filter(row=>['alta','urgente'].includes(row.priority.level)).sort((a,b)=>(a.priority.level==='urgente'?0:1)-(b.priority.level==='urgente'?0:1)||(a.priority.daysRemaining??Infinity)-(b.priority.daysRemaining??Infinity));
  const urgentTasks = tasks
    .filter((t) => {
      return ['prazo_vencido','vencendo'].includes(dashboardSlaBucket(t,stages,now));
    })
    .sort((a, b) => {
      const slaA = calculateProcessSLA(a, stages, now);
      const slaB = calculateProcessSLA(b, stages, now);
      return slaA.remainingMs - slaB.remainingMs;
    });

  const showMoney=(m:{cents:number;samples:number})=>m.samples?formatBRL(m.cents/100):'Sem registros';
  const dashboardBlock0=()=> <>      <section data-dashboard-window="panel-chart" className="ft-glass-welcome-chart" aria-label="Evolução de novos processos">
                <section {...cardColorProps('panel-chart')} className="ft-glass-card ft-glass-productivity ft-dashboard-color-card" aria-label="Gráfico de processos cadastrados">
                  <div className="ft-glass-title"><div><h2>Novos processos</h2><p>Últimos 7/30 dias ou 12 meses de calendário</p></div><div className="flex items-center gap-2"><div className="ft-glass-period" role="group" aria-label="Tipo de gráfico"><button type="button" aria-pressed={chartMode==='bars'} onClick={()=>setChartMode('bars')}>Barras</button><button type="button" aria-pressed={chartMode==='line'} onClick={()=>setChartMode('line')}>Linhas</button></div><TrendingUp size={19}/></div></div>
                  {chartMode==='bars'?<div className="ft-glass-bars overflow-x-auto" role="group" aria-label="Barras do gráfico de processos">
                    {chart.map((bar,i)=>{const height=chart.every(p=>p.value===0)?0:Math.round(100*bar.value/Math.max(...chart.map(p=>p.value),1));return <button type="button" className="ft-glass-bar-unit" key={i} aria-label={bar.label+': '+bar.value+' processos'} title={bar.label+': '+bar.value+' processos'} onClick={()=>setSelectedChartBar(i)}><span className="ft-glass-bar-track">{bar.value>0&&<><span className="ft-glass-bar-value" style={{bottom:'calc('+height+'% + 5px)'}}>{bar.value}</span><span className={i===(selectedChartBar??chart.length-1)?'ft-glass-bar ft-glass-bar-active':'ft-glass-bar'} style={{height:height+'%'}}/></>}</span><span className="ft-glass-axis">{bar.label}</span></button>;})}
                  </div>:<div className="w-full px-2 pt-4" role="group" aria-label="Gráfico de linhas de novos processos">
                    <svg viewBox="0 0 720 230" className="w-full" role="img" aria-label="Quantidade de novos processos por período">
                      {[0,1,2,3].map(i=><line key={i} x1="42" x2="700" y1={28+i*52} y2={28+i*52} stroke="currentColor" opacity=".12" strokeDasharray="4 5"/>)}
                      <polyline fill="none" stroke="#579bff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" points={chart.map((p,i)=>{const x=48+i*(644/Math.max(1,chart.length-1));const max=Math.max(1,...chart.map(v=>v.value));const y=190-(p.value/max)*150;return x+','+y;}).join(' ')}/>
                      {chart.map((p,i)=>{const x=48+i*(644/Math.max(1,chart.length-1));const max=Math.max(1,...chart.map(v=>v.value));const y=190-(p.value/max)*150;return <g key={i} onClick={()=>setSelectedChartBar(i)} className="cursor-pointer">{p.value>0&&<><circle cx={x} cy={y} r="6" fill="#579bff" stroke="#fff" strokeWidth="2"/><text x={x} y={y-13} fill="currentColor" fontSize="12" fontWeight="700" textAnchor="middle">{p.value}</text></>}<text x={x} y="215" fill="currentColor" opacity=".8" fontSize="11" textAnchor="middle">{p.label}</text></g>;})}
                    </svg>
                  </div>}
                  <p className="ft-glass-foot">{chart.length?chart[selectedChartBar??chart.length-1].label+': '+chart[selectedChartBar??chart.length-1].value+' processos':'Sem dados disponíveis'} · Selecione uma barra para consultar</p>
                </section>
        
      </section></>;
  const dashboardBlock1=()=> <>      <section data-dashboard-window="review-work-average" className={section==='overviewSupplement'?'ops-card fc-review-work':'ft-theme-panel rounded-2xl border border-slate-300 p-4 shadow-sm'} aria-label="Tempo médio de revisão">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div><h2 className="font-bold flex items-center gap-2"><Clock size={18}/> Tempo médio de revisão</h2><p className="text-xs">Tempo ativo registrado na guia Revisão · usuário atual, neste navegador.</p></div>
          <button type="button" aria-expanded={showReviewDetails} onClick={()=>setShowReviewDetails(v=>!v)} className="rounded border px-3 py-1 text-xs font-semibold">{showReviewDetails?'Ocultar detalhes':'Ver processos'}</button>
        </div>
        <div className="mt-3 grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div><p className="text-xs">Média por revisão (entrada na etapa)</p><strong className="text-xl tabular-nums">{reviewWork.averageMs===null?'—':formatConferenceWorkTime(reviewWork.averageMs)}</strong></div>
          <div><p className="text-xs">Média acumulada por processo</p><strong className="text-xl tabular-nums">{reviewWork.averagePerProcessMs===null?'—':formatConferenceWorkTime(reviewWork.averagePerProcessMs)}</strong></div>
          <div><p className="text-xs">Tempo total de revisão</p><strong className="text-xl tabular-nums">{reviewWork.visits?formatConferenceWorkTime(reviewWork.totalMs):'—'}</strong></div>
          <div><p className="text-xs">Amostra</p><strong className="text-xl">{reviewWork.visits}</strong><p className="text-xs">{reviewWork.processCount} processos medidos</p></div>
        </div>
        {!reviewWork.visits&&<p className="mt-2 text-xs">Nenhum tempo de revisão registrado neste navegador.</p>}
        {showReviewDetails&&reviewWork.visits>0&&<div className="mt-3 overflow-auto max-h-80"><table className="w-full text-xs"><thead><tr><th className="p-2 text-left">Processo</th><th>Revisões registradas</th><th>Tempo acumulado</th><th>Média por revisão</th></tr></thead><tbody>{reviewWork.rows.map(row=>{const task=tasks.find(t=>t.id===row.processId);return <tr key={row.processId} className="border-t"><td className="p-2">{task&&<button type="button" className="text-left underline" onClick={()=>onOpenTask(task)}>{task.processNumber} — {task.clientName||task.taskName}</button>}</td><td className="text-center">{row.visits}</td><td className="text-center tabular-nums">{formatConferenceWorkTime(row.reviewingMs)}</td><td className="text-center tabular-nums">{formatConferenceWorkTime(row.reviewingMs/row.visits)}</td></tr>;})}</tbody></table></div>}
        <p className="mt-2 text-xs opacity-70">Inclui revisões em andamento com tempo medido e passagens anteriores; não contabiliza edição ADM nem SLA.</p>
      </section>
      <section data-dashboard-window="process-completion-average" className={section==='overviewSupplement'?'ops-card fc-review-work fc-completion-work':'ft-theme-panel rounded-2xl border border-slate-300 p-4 shadow-sm'} aria-label="Tempo médio de conclusão do processo">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div><h2 className="font-bold flex items-center gap-2"><Hourglass size={18}/> Tempo médio de conclusão do processo</h2><p className="text-xs">Tempo corrido entre cadastro e conclusão registrada · base compartilhada.</p></div>
          <button type="button" aria-expanded={showCompletionDetails} onClick={()=>setShowCompletionDetails(v=>!v)} className="rounded border px-3 py-1 text-xs font-semibold">{showCompletionDetails?'Ocultar detalhes':'Ver processos'}</button>
        </div>
        <div className="mt-3 grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div><p className="text-xs">Tempo médio de conclusão</p><strong className="text-xl tabular-nums">{formatCompletion(completionWork.averageMs)}</strong></div>
          <div><p className="text-xs">Amostra</p><strong className="text-xl tabular-nums">{completionWork.count}</strong><p className="text-xs">Processos medidos</p></div>
          <div><p className="text-xs">Menor tempo</p><strong className="text-xl tabular-nums">{formatCompletion(completionWork.minMs)}</strong></div>
          <div><p className="text-xs">Maior tempo</p><strong className="text-xl tabular-nums">{formatCompletion(completionWork.maxMs)}</strong></div>
        </div>
        {showCompletionDetails&&<div className="mt-3 overflow-auto max-h-80"><table className="w-full text-xs"><thead><tr><th className="p-2 text-left">Processo</th><th>Cadastro</th><th>Conclusão</th><th>Tempo total</th></tr></thead><tbody>{completionWork.rows.map(row=><tr key={row.task.id} className="border-t"><td className="p-2"><button type="button" className="text-left underline" onClick={()=>onOpenTask(row.task)}>{row.task.processNumber} — {row.task.clientName||row.task.taskName}</button></td><td className="text-center">{new Date(row.task.openedAt).toLocaleString('pt-BR')}</td><td className="text-center">{new Date(row.completedAt).toLocaleString('pt-BR')}</td><td className="text-center tabular-nums">{formatCompletion(row.durationMs)}</td></tr>)}</tbody></table>{!completionWork.count&&<p className="mt-2 text-xs">Nenhuma conclusão com datas válidas registrada.</p>}</div>}
        <p className="mt-2 text-xs opacity-70">Não inclui processos em andamento ou cancelados. {completionWork.unmeasured} processo(s) encerrado(s) sem datas válidas, não aferidos. Horas acumuladas (HH:MM:SS), incluindo fins de semana.</p>
      </section></>;
  const dashboardBlock2=()=> <>      <section data-dashboard-window="section-operational" aria-label="Indicadores operacionais" className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {(['heatmap','stalled','rework'] as const).map((key)=>(
          <article key={key} data-dashboard-window={'operational-'+key} className="ft-theme-panel rounded-2xl border border-slate-300 p-4 shadow-sm min-w-0">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="font-bold text-sm">{key==='heatmap'?'Mapa de calor':key==='stalled'?'Processos paralisados':'Índice de retrabalho'}</h2>

            </div>
            {key==='heatmap'&&<div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <button type="button" className="border rounded px-2 py-1" aria-label="Mês anterior" onClick={()=>{setHeatmapMonth(m=>new Date(m.getFullYear(),m.getMonth()-1,1));setHeatmapSelectedDate(null);}}>‹</button>
                <strong className="text-xs capitalize">{heatmapMonth.toLocaleDateString('pt-BR',{month:'long',year:'numeric'})}</strong>
                <button type="button" className="border rounded px-2 py-1" aria-label="Próximo mês" onClick={()=>{setHeatmapMonth(m=>new Date(m.getFullYear(),m.getMonth()+1,1));setHeatmapSelectedDate(null);}}>›</button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1 mb-3">
                <select aria-label="Filtrar categoria do mapa de calor" value={heatmapCategory} onChange={e=>setHeatmapCategory(e.target.value)} className="border rounded p-1 text-xs bg-transparent"><option value="all">Categorias</option>{Array.from(new Set(tasks.map(t=>t.category))).map(category=><option key={category} value={category}>{category}</option>)}</select>
                <select aria-label="Filtrar etapa do mapa de calor" value={heatmapStage} onChange={e=>setHeatmapStage(e.target.value)} className="border rounded p-1 text-xs bg-transparent"><option value="all">Etapas</option>{stages.map(stage=><option key={stage.id} value={stage.name}>{stage.name}</option>)}</select>
                <select aria-label="Filtrar responsável do mapa de calor" value={heatmapUser} onChange={e=>setHeatmapUser(e.target.value)} className="border rounded p-1 text-xs bg-transparent"><option value="all">Responsáveis</option>{Array.from(new Set(tasks.flatMap(t=>(t.history||[]).map(e=>e.user)))).map(user=><option key={user} value={user}>{user}</option>)}</select>
              </div>
              <div className="grid grid-cols-7 gap-1 text-center text-[10px] mb-1">{['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'].map(day=><span key={day}>{day}</span>)}</div>
              <div className="grid grid-cols-7 gap-1">{heatmapDays.map(day=><button key={day.key} type="button" disabled={!day.inMonth} onClick={()=>setHeatmapSelectedDate(day.key)} aria-label={day.date.toLocaleDateString('pt-BR')+': '+day.uniqueProcesses+' processos, '+day.events.length+' movimentações'} aria-pressed={heatmapSelectedDate===day.key} title={day.events.length+' movimentações em '+day.date.toLocaleDateString('pt-BR')} className="min-h-11 rounded p-1 text-xs flex flex-col items-center justify-center disabled:opacity-20 border aria-pressed:ring-2 aria-pressed:ring-cyan-400" style={{backgroundColor:day.events.length===0?'#e2e8f0':day.events.length<3?'#93c5fd':day.events.length<7?'#3b82f6':'#1e40af',color:day.events.length>=7?'white':'#0f172a'}}><span>{day.date.getDate()}</span>{day.events.length>0&&<strong>{day.uniqueProcesses}</strong>}</button>)}</div>
              <p className="text-xs mt-2">Total: {heatmapEvents.length} movimentações registradas. Os números no calendário indicam processos distintos.</p>
              {selectedHeatmapDay&&<div className="mt-3 border-t pt-2">
                <h3 className="text-xs font-bold mb-2">{selectedHeatmapDay.date.toLocaleDateString('pt-BR')} · {selectedHeatmapDay.uniqueProcesses} processos · {selectedHeatmapDay.events.length} movimentações</h3>
                <div className="max-h-64 overflow-y-auto space-y-2">{selectedHeatmapDay.events.length===0?<p className="text-xs">Nenhuma movimentação registrada nesta data.</p>:selectedHeatmapDay.events.map((event,i)=><button key={event.entry.id||i} type="button" onClick={()=>onOpenTask(event.task)} className="block w-full text-left rounded border p-2 text-xs hover:border-cyan-500"><strong>{event.task.processNumber} — {event.task.clientName}</strong><span className="block">{event.task.category} · {event.task.enterprise}</span><span className="block">{event.entry.previousStageName} → {event.entry.newStageName}</span><span className="block">{event.entry.user} · {event.at.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}</span></button>)}</div>
              </div>}
            </div>}
            {key==='stalled'&&<div>
              <label className="text-xs">Sem movimentação registrada (horas de expediente) por <select aria-label="Limite de paralisação" value={stalledHours} onChange={e=>setStalledHours(Number(e.target.value))} className="border rounded p-1 ml-2 bg-transparent"><option value={24}>24h</option><option value={48}>48h</option><option value={72}>72h</option></select></label>
              <p className="text-3xl font-bold mt-3">{stalledTasks.length}</p>
              <p className="text-xs mb-2">Processos sem movimentação registrada</p>
              <div className="max-h-40 overflow-y-auto space-y-1">{stalledTasks.slice(0,30).map(t=><button key={t.id} type="button" onClick={()=>onOpenTask(t)} className="block text-left text-xs underline w-full truncate">{t.processNumber} — {t.clientName}</button>)}</div>
              {stalledTasks.length>30&&<p className="text-xs">Exibindo os primeiros 30 processos.</p>}
            </div>}
            {key==='rework'&&<div>
              <p className="text-3xl font-bold">{tasks.length?(100*reworkedTasks.length/tasks.length).toLocaleString('pt-BR',{maximumFractionDigits:1}):'0,0'}%</p>
              <p className="text-xs mb-2">{reworkedTasks.length} de {tasks.length} processos encaminhados para correção</p>
              <div className="max-h-40 overflow-y-auto space-y-1">{reworkedTasks.slice(0,30).map(t=><button key={t.id} type="button" onClick={()=>onOpenTask(t)} className="block text-left text-xs underline w-full truncate">{t.processNumber} — {t.clientName}</button>)}</div>
            </div>}
          </article>
        ))}
      </section></>;
  const dashboardBlock3=()=> <>      <div style={{order:-190}} className="ft-glass-head ft-glass-head-actions" aria-label="Ferramentas do Dashboard">
<div className="ft-glass-actions">
          <div className="ft-glass-period" role="group" aria-label="Período dos gráficos">{(['week','month','year'] as const).map(p=><button key={p} type="button" aria-pressed={period===p} onClick={()=>{setPeriod(p);setSelectedChartBar(null);}}>{p==='week'?'Semana':p==='month'?'Mês':'Ano'}</button>)}</div>
          <button type="button" aria-expanded={showCardColorEditor}
            aria-controls="dashboard-card-colors-editor"
            onClick={()=>setShowCardColorEditor(open=>!open)}
            className="ft-glass-create">
            <Palette className="h-4 w-4"/> Editar cores das caixas
          </button>
          {onOpenNewTask&&<button type="button" onClick={onOpenNewTask} className="ft-glass-create"><Plus className="h-4 w-4"/> Novo processo</button>}
        </div>
      </div>
      {showCardColorEditor&&<div id="dashboard-card-colors-editor" style={{order:-180}}>
        <DashboardCardColorEditor colors={cardColors} onChange={changeCardColors}
          onClose={()=>setShowCardColorEditor(false)}/>
      </div>}
      {colorSaveError&&<p style={{order:-170}} role="alert" className="rounded-lg border border-rose-400 bg-rose-950 p-3 text-sm text-white">{colorSaveError}</p>}</>;
  const dashboardBlock4=()=> <>      <div data-dashboard-window="section-sla">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
            <Clock className="w-4 h-4 text-indigo-600" />
            Controle de SLA (48 Horas por Etapa)
          </h2>
          <span className="text-xs text-slate-500">
            48 horas de expediente · {pausedCount} pausados
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div
            onClick={() => onNavigateToFilter('sla', 'dentro_do_prazo')}
            {...cardColorProps('sla-on-time')}
          className="ft-dashboard-color-card ft-theme-panel bg-white border border-emerald-200 rounded-xl p-3.5 shadow-xs hover:border-emerald-400 hover:shadow-md transition cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs text-emerald-700 font-semibold mb-1">
              <span>No Prazo (≥12h)</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-black text-emerald-800">{dentroDoPrazo}</div>
            <div className="text-[11px] text-emerald-600 font-medium mt-1">Operando normal</div>
          </div>

          <div
            onClick={() => onNavigateToFilter('sla', 'proximo_do_vencimento')}
            {...cardColorProps('sla-near')}
          className="ft-dashboard-color-card ft-theme-panel bg-white border border-amber-200 rounded-xl p-3.5 shadow-xs hover:border-amber-400 hover:shadow-md transition cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs text-amber-700 font-semibold mb-1">
              <span>Atenção (4–12h)</span>
              <Hourglass className="w-4 h-4 text-amber-600" />
            </div>
            <div className="text-2xl font-black text-amber-800">{proximoVencimento}</div>
            <div className="text-[11px] text-amber-600 font-medium mt-1">Requer agilidade</div>
          </div>

          <div
            onClick={() => onNavigateToFilter('sla', 'vencendo')}
            {...cardColorProps('sla-due')}
          className="ft-dashboard-color-card ft-theme-panel bg-white border border-orange-200 rounded-xl p-3.5 shadow-xs hover:border-orange-400 hover:shadow-md transition cursor-pointer bg-orange-50/20"
          >
            <div className="flex items-center justify-between text-xs text-orange-700 font-bold mb-1">
              <span>Vencendo (&lt;4h)</span>
              <Flame className="w-4 h-4 text-orange-600 animate-bounce" />
            </div>
            <div className="text-2xl font-black text-orange-800">{vencendo}</div>
            <div className="text-[11px] text-orange-600 font-semibold mt-1">Ação imediata</div>
          </div>

          <div
            onClick={() => onNavigateToFilter('sla', 'prazo_vencido')}
            {...cardColorProps('sla-overdue')}
          className="ft-dashboard-color-card bg-rose-50/70 border border-rose-300 rounded-xl p-3.5 shadow-xs hover:border-rose-500 hover:shadow-md transition cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs text-rose-800 font-black mb-1">
              <span>VENCIDOS</span>
              <AlertOctagon className="w-4 h-4 text-rose-600 animate-pulse" />
            </div>
            <div className="text-2xl font-black text-rose-700">{vencidos}</div>
            <div className="text-[11px] text-rose-600 font-bold mt-1">SLA ultrapassado</div>
          </div>

          <div
            onClick={() => onNavigateToFilter('sla', 'vencidos_24h')}
            {...cardColorProps('sla-plus24')}
          className="ft-dashboard-color-card bg-rose-100/60 border border-rose-400 rounded-xl p-3.5 shadow-xs hover:border-rose-600 hover:shadow-md transition cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs text-rose-900 font-bold mb-1">
              <span>Atraso ≥ 24h</span>
              <AlertTriangle className="w-4 h-4 text-rose-700" />
            </div>
            <div className="text-2xl font-black text-rose-900">{vencidos24h}</div>
            <div className="text-[11px] text-rose-700 font-medium mt-1">Alerta crítico</div>
          </div>

          <div
            onClick={() => onNavigateToFilter('sla', 'vencidos_48h')}
            {...cardColorProps('sla-plus48')}
          className="ft-dashboard-color-card bg-red-900 text-white border border-red-700 rounded-xl p-3.5 shadow-md hover:bg-red-800 transition cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs text-red-200 font-bold mb-1">
              <span>Atraso ≥ 48h</span>
              <ShieldAlert className="w-4 h-4 text-red-300" />
            </div>
            <div className="text-2xl font-black text-white">{vencidos48h}</div>
            <div className="text-[11px] text-red-200 font-medium mt-1">Escalar gerência</div>
          </div>
        </div>
      </div></>;
  const dashboardBlock5=()=> <>      <div data-dashboard-window="section-kpis" className="ft-glass-kpis">
        {([
          {id:'kpi-total' as const,label:'Processos cadastrados',value:totalTasks,color:'#f2c46d',icon:Layers},
          {id:'kpi-active' as const,label:'Em andamento',value:activeCount,color:'#50d6af',icon:Clock},
          {id:'kpi-completed' as const,label:'Em etapa final',value:emEtapaFinalCount,color:'#579bff',icon:CheckCircle2},
          {id:'kpi-overdue' as const,label:'Ativos sem SLA em curso',value:Math.max(0,activeCount-slaCount),color:'#a78bfa',icon:AlertOctagon}
        ]).map(card=><div className="ft-glass-kpi ft-dashboard-color-card" {...cardColorProps(card.id)} key={card.label}><div className="ft-glass-kpi-label"><card.icon size={20} color={card.color}/><span>{card.label}</span></div><strong>{card.value.toLocaleString('pt-BR')}</strong><span className="ft-glass-kpi-foot">Dados atuais dos processos</span></div>)}
      </div></>;
  const dashboardBlock6=()=> <>      <div data-dashboard-window="panel-today" className="ft-glass-primary-grid">
        <section {...cardColorProps('panel-today')} className="ft-glass-card ft-glass-today ft-dashboard-color-card">
          <div className="ft-glass-title"><div><h2>Prioridades operacionais</h2><p>Vistoria, primeira parcela e ajuste manual</p></div><Clock size={19}/></div>
          {priorityTasks.length===0?<p className="ft-glass-empty">Nenhum processo com prioridade alta ou urgente.</p>:priorityTasks.slice(0,4).map(({task,priority})=><button key={task.id} type="button" onClick={()=>onOpenTask(task)} className="ft-glass-activity"><span className="ft-glass-activity-indicator"/><span><strong>{task.taskName?taskNameWithSale(task):task.processNumber}</strong><small>{task.processNumber} · {priority.level.toUpperCase()} · {priority.reason}</small></span><ArrowRight size={15}/></button>)}
        </section>
      </div></>;
  const dashboardBlock7=()=> <>      <div data-dashboard-window="section-health" className="ft-glass-secondary-grid">
        <section {...cardColorProps('panel-gauge')} className="ft-glass-card ft-glass-gauge ft-dashboard-color-card" aria-label="Indicador semicircular de SLA">
          <h2>Saúde dos prazos</h2>
          <SlaSpeedometer percent={slaCount?100*(slaCount-vencidos)/slaCount:null}/><p>{vencidos} processo(s) com SLA vencido</p>
        </section>
        <section {...cardColorProps('panel-stages')} className="ft-glass-card ft-glass-stages ft-dashboard-color-card"><h2>5 etapas com maior volume</h2><div className="ft-glass-stage-list">{stageStats.filter(s=>s.count>0).length===0?<p className="ft-glass-empty">Nenhum processo cadastrado.</p>:stageStats.filter(s=>s.count>0).sort((a,b)=>b.count-a.count).slice(0,5).map(({stage,count})=><button key={stage.id} type="button" onClick={()=>onNavigateToFilter('stage',stage.id)}><span>{stage.name}</span><span>{count}</span><span className="ft-glass-stage-bar"><i style={{width:(100*count/Math.max(1,totalTasks))+'%',backgroundColor:stage.color||'#579bff'}}/></span></button>)}</div></section>
      </div></>;
  const dashboardBlock8=()=> <>      {totalTasks === 0 && (
        <div style={{order:-160}} className="bg-gradient-to-r from-emerald-50 via-teal-50 to-indigo-50 border-2 border-emerald-300/80 rounded-2xl p-6 sm:p-8 shadow-sm">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 mb-3">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              Base Pronta para Início do Zero
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Comece a cadastrar suas informações do zero
            </h2>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              Você está com uma base limpa (0 tarefas). Você pode cadastrar manualmente seu primeiro processo com todas as informações requeridas ou vincular a uma planilha do <strong>Google Sheets</strong> para sincronização em tempo real.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              {onOpenNewTask && (
                <button
                  type="button"
                  onClick={onOpenNewTask}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-md transition active:scale-95 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Cadastrar Primeiro Processo
                </button>
              )}

              {onOpenGoogleSheets && (
                <button
                  type="button"
                  onClick={onOpenGoogleSheets}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-md transition active:scale-95 cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  Vincular / Criar Planilha no Google Sheets
                </button>
              )}

              {onRestoreMockTasks && (
                <button
                  type="button"
                  onClick={onRestoreMockTasks}
                  className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 shadow-2xs transition cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Carregar Dados de Demonstração
                </button>
              )}
            </div>
          </div>
        </div>
      )}
</>;
  const dashboardBlock9=()=> <>      {/* ALERTA DE VISTORIAS VENCIDAS (>= 30 DIAS) */}
      {expiredInspections.length > 0 && (
        <div data-dashboard-window="inspection-alert" className="bg-gradient-to-r from-red-600 via-rose-700 to-red-800 text-white rounded-2xl p-4 sm:p-5 shadow-lg border border-red-500 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-white/20 rounded-xl backdrop-blur-xs shrink-0">
              <AlertOctagon className="w-6 h-6 text-white animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-black uppercase tracking-wider bg-white text-red-800 px-2 py-0.5 rounded">
                  ATENÇÃO OPERACIONAL
                </span>
                <span className="text-xs text-red-100 font-semibold">
                  Prazo de Validade Expirado (&ge; 30 dias)
                </span>
              </div>
              <h3 className="text-base font-black mt-0.5">
                {expiredInspections.length} Processo(s) com Vistoria Vencida
              </h3>
              <p className="text-xs text-red-100 mt-0.5">
                Fotos de vistoria têm validade máxima de 30 dias. Conforme regra do sistema, nova vistoria técnica in loco deve ser realizada antes de prosseguir nos processos sujeitos à vistoria.
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigateToFilter('stage', '__vistoria_vencida')}
            className="px-4 py-2 bg-white hover:bg-red-50 text-red-800 font-black text-xs rounded-xl shadow-md transition active:scale-95 shrink-0 cursor-pointer"
          >
            Filtrar Processos Afetados
          </button>
        </div>
      )}

      {pendingInspections.length>0&&<button type="button" className="text-left rounded border p-3" onClick={()=>onNavigateToFilter('stage','__vistoria_pendente')}>{pendingInspections.length} processos com data de vistoria ausente ou inválida — conferir</button>}</>;
  const dashboardBlock10=()=> <>      <div data-dashboard-window="section-categories-status" className="ft-dashboard-indicators flex flex-col gap-6" aria-label="Grupos reorganizáveis do Dashboard">
      {/* PAINEL DE CATEGORIAS E VALORES FINANCEIROS */}
      <div data-dashboard-window="section-categories" data-dashboard-group="categories" className="ft-indicator-group border rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider flex items-center gap-2">
              <Building className="w-4 h-4" />
              Categorias Obrigatórias de Processo & Indicadores Financeiros
            </h2>
            <p className="text-xs mt-0.5">
              Classificação por Distrato Unilateral, Bilateral ou Acordo Jurídico com cálculo consolidado.
            </p>
          </div>
          <div className="flex items-center gap-2"><span className="ft-indicator-chip px-2.5 py-1 rounded-lg font-bold text-xs">3 Categorias Regulamentadas</span></div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Distrato Unilateral */}
          <div
            onClick={() => onNavigateToFilter('category', 'Distrato Unilateral')}
            {...cardColorProps('category-unilateral')}
          data-indicator-tone="amber" className="ft-indicator-card ft-dashboard-color-card p-4 rounded-xl border transition cursor-pointer group"
          >
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="ft-indicator-label font-bold flex items-center gap-1.5">
                <Camera className="w-4 h-4" />
                Distrato Unilateral
              </span>
              <span className="ft-indicator-chip text-[10px] uppercase font-bold px-1.5 py-0.5 rounded">
                Cartório & Vistoria
              </span>
            </div>
            <div className="ft-indicator-value text-2xl font-black mt-1">{unilateralCount}</div>
            <div className="text-[11px] mt-1 flex items-center justify-between">
              <span>Cancelamento Administrativo</span>
              <span className="font-bold group-hover:translate-x-1 transition">&rarr;</span>
            </div>
          </div>

          {/* Distrato Bilateral */}
          <div
            onClick={() => onNavigateToFilter('category', 'Distrato Bilateral')}
            {...cardColorProps('category-bilateral')}
          data-indicator-tone="green" className="ft-indicator-card ft-dashboard-color-card p-4 rounded-xl border transition cursor-pointer group"
          >
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="ft-indicator-label font-bold flex items-center gap-1.5">
                <FileText className="w-4 h-4" />
                Distrato Bilateral
              </span>
              <span className="ft-indicator-chip text-[10px] uppercase font-bold px-1.5 py-0.5 rounded">
                Consensual
              </span>
            </div>
            <div className="ft-indicator-value text-2xl font-black mt-1">{bilateralCount}</div>
            <div className="text-[11px] mt-1 flex items-center justify-between">
              <span>Restituição c/ Retenção</span>
              <span className="font-bold group-hover:translate-x-1 transition">&rarr;</span>
            </div>
          </div>

          {/* Acordo Jurídico */}
          <div
            onClick={() => onNavigateToFilter('category', 'Acordo Jurídico')}
            {...cardColorProps('category-legal')}
          data-indicator-tone="blue" className="ft-indicator-card ft-dashboard-color-card p-4 rounded-xl border transition cursor-pointer group"
          >
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="ft-indicator-label font-bold flex items-center gap-1.5">
                <Gavel className="w-4 h-4" />
                Acordo Jurídico
              </span>
              <span className="ft-indicator-chip text-[10px] uppercase font-bold px-1.5 py-0.5 rounded">
                Judicial
              </span>
            </div>
            <div className="ft-indicator-value text-2xl font-black mt-1">{acordoCount}</div>
            <div className="text-[11px] mt-1 flex items-center justify-between">
              <span>Parcelas & Honorários</span>
              <span className="font-bold group-hover:translate-x-1 transition">&rarr;</span>
            </div>
          </div>
        </div>

        <p className="text-xs">Valores registrados no histórico completo, não representam quitação. Rubricas podem se sobrepor e não devem ser somadas entre si.</p>
        {/* Resumo Financeiro Consolidado */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <div {...cardColorProps('finance-agreements')}
            data-indicator-tone="blue" className="ft-indicator-card ft-dashboard-color-card border p-3 rounded-xl">
            <span className="ft-indicator-label text-[10px] font-bold uppercase block">Total Acordos Judiciais</span>
            <strong className="ft-indicator-value text-sm font-mono font-extrabold">{showMoney(finance.agreements)}</strong>
            <span className="text-[10px] block mt-0.5">Valor bruto acordado</span>
          </div>
          <div {...cardColorProps('finance-refunds')}
            data-indicator-tone="green" className="ft-indicator-card ft-dashboard-color-card border p-3 rounded-xl">
            <span className="ft-indicator-label text-[10px] font-bold uppercase block">Restituição Líquida (Distratos)</span>
            <strong className="ft-indicator-value text-sm font-mono font-extrabold">{showMoney(finance.refunds)}</strong>
            <span className="text-[10px] block mt-0.5">Provisionado final calculado</span>
          </div>
          <div {...cardColorProps('finance-iptu')}
            data-indicator-tone="amber" className="ft-indicator-card ft-dashboard-color-card border p-3 rounded-xl">
            <span className="ft-indicator-label text-[10px] font-bold uppercase block">IPTU administrativo calculado</span>
            <strong className="ft-indicator-value text-sm font-mono font-extrabold">{showMoney(finance.iptu)}</strong>
            <span className="text-[10px] block mt-0.5">Sem somar retenção judicial</span>
          </div>
          {([['IPTU retido em acordos',finance.withheld],['Custas administrativas',finance.costs],['Honorários registrados',finance.lawyer],['Pagamento registrado pendente',finance.planned],['Pagamento registrado com comprovação',finance.paid]] as const).map(([label,value])=><div key={label} className="ft-indicator-card rounded-xl border p-3" data-indicator-tone={label==='Pagamento registrado pendente'?'amber':label==='Pagamento registrado com comprovação'?'green':'slate'}><span className="ft-indicator-label text-xs block">{label}</span><strong className="ft-indicator-value">{showMoney(value)}</strong><p className="text-xs">{value.samples} registros válidos</p></div>)}
        </div>
        {(finance.unverified>0||finance.invalidPayments>0)&&<p className="text-xs font-semibold">Ocorrências financeiras sem fonte confirmada: {finance.unverified} · Registros de pagamento inválidos/duplicados: {finance.invalidPayments}. Excluídos dos respectivos totais.</p>}
      </div>

      <section data-dashboard-window="section-status" data-dashboard-group="status" aria-label="Indicadores de processos" className="space-y-3"><h2 className="text-sm font-bold uppercase tracking-wider">Indicadores de processos</h2><div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
        <div
          onClick={() => onNavigateToFilter('stage', '__sem_etapa')}
          {...cardColorProps('status-total')}
          data-indicator-tone="amber" className="ft-indicator-card ft-dashboard-color-card border rounded-xl p-3.5 shadow-xs cursor-pointer transition"
        >
          <div className="ft-indicator-label text-xs font-semibold">Etapa não localizada</div>
          <div className="ft-indicator-value text-xl font-bold mt-1">{snapshot.missingStage}</div>
          <div className="text-[10px] mt-0.5">Requer conferência</div>
        </div>

        <div
          onClick={() => onNavigateToFilter('stage', '__conferencia')}
          {...cardColorProps('status-review')}
          data-indicator-tone="blue" className="ft-indicator-card ft-dashboard-color-card border rounded-xl p-3.5 shadow-xs cursor-pointer transition"
        >
          <div className="ft-indicator-label text-xs font-semibold">Em Conferência</div>
          <div className="ft-indicator-value text-xl font-bold mt-1">{emConferenciaCount}</div>
          <div className="text-[10px] mt-0.5">Análise técnica</div>
        </div>

        <div
          onClick={() => onNavigateToFilter('group', 'approvals')}
          {...cardColorProps('status-approval')}
          data-indicator-tone="purple" className="ft-indicator-card ft-dashboard-color-card border rounded-xl p-3.5 shadow-xs cursor-pointer transition"
        >
          <div className="ft-indicator-label text-xs font-semibold">Aprovação</div>
          <div className="ft-indicator-value text-xl font-bold mt-1">{emAprovacaoCount}</div>
          <div className="text-[10px] mt-0.5">Pendentes, enviados e aprovados ativos</div>
        </div>

        <div
          onClick={() => onNavigateToFilter('group', 'payments')}
          {...cardColorProps('status-awaiting-payment')}
          data-indicator-tone="teal" className="ft-indicator-card ft-dashboard-color-card border rounded-xl p-3.5 shadow-xs cursor-pointer transition"
        >
          <div className="ft-indicator-label text-xs font-semibold">Controle de Pagamento</div>
          <div className="ft-indicator-value text-xl font-bold mt-1">{aguardandoPagamentoCount}</div>
          <div className="text-[10px] mt-0.5">Na aba de pagamentos</div>
        </div>

        <div
          onClick={() => onNavigateToFilter('stage', '__pagamento_andamento')}
          {...cardColorProps('status-payment')}
          data-indicator-tone="orange" className="ft-indicator-card ft-dashboard-color-card border rounded-xl p-3.5 shadow-xs cursor-pointer transition"
        >
          <div className="ft-indicator-label text-xs font-semibold">Em Pagamento</div>
          <div className="ft-indicator-value text-xl font-bold mt-1">{pagamentoEmAndamentoCount}</div>
          <div className="text-[10px] mt-0.5">Remessa bancária</div>
        </div>

        <div data-dashboard-window="status-finalized" onClick={() => onNavigateToFilter('group', 'completed')} data-indicator-tone="green" className="ft-indicator-card border rounded-xl p-3.5 shadow-xs cursor-pointer">
          <div className="ft-indicator-label text-xs font-semibold">Finalizados</div>
          <div className="ft-indicator-value text-xl font-bold mt-1">{finalizadosCount}</div>
          <div className="text-[10px] mt-0.5">Antes da remessa ao Arquivo</div>
        </div>
        <div
          onClick={() => onNavigateToFilter('group', 'archive')}
          {...cardColorProps('status-done')}
          data-indicator-tone="slate" className="ft-indicator-card ft-dashboard-color-card border rounded-xl p-3.5 shadow-xs cursor-pointer transition"
        >
          <div className="ft-indicator-label text-xs font-semibold">Arquivo</div>
          <div className="ft-indicator-value text-xl font-bold mt-1">{snapshot.archiveCount}</div>
          <div className="text-[10px] mt-0.5">Pendentes de envio e enviados</div>
        </div>

        <div
          onClick={() => onNavigateToFilter('stage', '__cancelados')}
          {...cardColorProps('status-canceled')}
          data-indicator-tone="red" className="ft-indicator-card ft-dashboard-color-card border rounded-xl p-3.5 shadow-xs cursor-pointer transition"
        >
          <div className="ft-indicator-label text-xs font-semibold">Cancelados</div>
          <div className="ft-indicator-value text-xl font-bold mt-1">{canceladosCount}</div>
          <div className="text-[10px] mt-0.5">Encerrados</div>
        </div>
      </div></section>
      </div></>;
  const dashboardBlock11=()=> <>      <div data-dashboard-window="section-risk-volume" className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div data-dashboard-window="attention" className="ft-theme-panel lg:col-span-2 bg-white border border-slate-200 rounded-2xl shadow-xs p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-rose-600" />
                Processos que Exigem Atenção Imediata
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Processos com prazo de 48h vencido ou com menos de 4 horas para expirar.
              </p>
            </div>
            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-rose-100 text-rose-800">
              {urgentTasks.length} crítico(s)
            </span>
          </div>

          {urgentTasks.length === 0 ? (
            <div className="p-8 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-700">Tudo em dia!</p>
              <p className="text-xs text-slate-500">Nenhum processo com SLA vencido ou prestes a vencer.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {urgentTasks.map((t) => {
                const sla = calculateProcessSLA(t, stages, now);
                const currentStage = stages.find((s) => s.id === t.currentStageId);
                return (
                  <div
                    key={t.id}
                    className="py-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 hover:bg-slate-50/80 px-2 rounded-lg transition"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                          {t.processNumber}
                        </span>
                        <span className="text-xs font-bold text-slate-900">{taskNameWithSale(t)}</span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                            t.priority === 'urgente'
                              ? 'bg-red-100 text-red-800 border-red-300'
                              : 'bg-amber-100 text-amber-800 border-amber-300'
                          }`}
                        >
                          {t.priority.toUpperCase()}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span><strong>Cliente:</strong> {t.clientName}</span>
                        <span><strong>Empreendimento:</strong> {t.enterprise} ({t.quadra}/{t.lote})</span>
                        <span><strong>Responsável:</strong> {t.currentAssignee}</span>
                        <span className="text-indigo-600 font-medium">Etapa: {currentStage?.name}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                      <div className="text-right">
                        <span className={`inline-block text-xs font-bold px-2.5 py-1 rounded-md border ${sla.badgeClass}`}>
                          {sla.isOverdue ? `PRAZO VENCIDO (${sla.formattedDelay})` : sla.formattedRemaining}
                        </span>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          Iniciado em: {new Date(t.currentStageStartedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </div>
                      <button
                        onClick={() => onOpenTask(t)}
                        className="p-2 text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 rounded-lg transition cursor-pointer"
                        title="Abrir processo"
                      >
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div data-dashboard-window="volume" className="ft-theme-panel bg-white border border-slate-200 rounded-2xl shadow-xs p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-800 flex items-center gap-2 mb-1">
              <Layers className="w-5 h-5 text-indigo-600" />
              Volume por Etapa
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Distribuição quantitativa em tempo real.
            </p>

            <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
              {stageStats.map(({ stage, count }) => {
                const percent = totalTasks > 0 ? Math.round((count / totalTasks) * 100) : 0;
                return (
                  <div
                    key={stage.id}
                    onClick={() => onNavigateToFilter('stage', stage.id)}
                    className="p-2 rounded-lg hover:bg-slate-50 cursor-pointer transition"
                  >
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-semibold text-slate-700 truncate max-w-[170px]">
                        {stage.order}. {stage.name}
                      </span>
                      <span className="font-mono font-bold text-slate-900">
                        {count} <span className="text-[10px] text-slate-400 font-normal">({percent}%)</span>
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${percent}%`,
                          backgroundColor: stage.color || '#4f46e5',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div></>;
  const dashboardBlock12=()=> <>      <div data-dashboard-window="productivity" className={section==='overviewSupplement'?'ops-card fc-wide fc-productivity':'ft-theme-panel bg-white border border-slate-200 rounded-2xl shadow-xs p-5 overflow-hidden'}>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
              <Users className="w-5 h-5 text-indigo-600" />
              Acompanhamento de Produtividade por Responsável
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Quantitativo de processos atribuídos, pendências ativas, atrasos e tempo médio de conclusão.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4">Responsável</th>
                <th className="py-3 px-4">Departamento</th>
                <th className="py-3 px-4 text-center">Itens pendentes</th>
                <th className="py-3 px-4 text-center">Em Andamento</th>
                <th className="py-3 px-4 text-center">Vencidas</th>
                <th className="py-3 px-4 text-center">Finalizadas</th>
                <th className="py-3 px-4 text-center">Tempo Médio (conclusões registradas)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {responsibleStats.map((stat) => (
                <tr
                  key={stat.user.id}
                  className="hover:bg-slate-50 transition"
                >
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5">
                      <img
                        src={stat.user.avatar}
                        alt={stat.user.name}
                        className="w-7 h-7 rounded-full object-cover ring-1 ring-slate-200"
                      />
                      <div>
                        <div className="font-bold text-slate-900">{stat.user.name}</div>
                        <div className="text-[10px] text-slate-400">{stat.user.role}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-slate-600 font-medium">
                    {stat.user.department}
                  </td>
                  <td className="py-3 px-4 text-center">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full font-bold text-xs ${
                        stat.pendentes > 0 ? 'bg-amber-100 text-amber-800' : 'text-slate-400'
                      }`}
                    >
                      {stat.pendentes}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-center font-bold text-slate-700">
                    {stat.emAndamento}
                  </td>
                  <td className="py-3 px-4 text-center">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-full font-bold text-xs ${
                        clockReady&&stat.vencidas > 0
                          ? 'bg-rose-100 text-rose-800 border border-rose-300 animate-pulse'
                          : 'text-slate-400'
                      }`}
                    >
                      {clockReady?stat.vencidas:'—'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-center font-bold text-emerald-700">
                    {stat.finalizadas}
                  </td>
                  <td className="py-3 px-4 text-center text-slate-600 font-mono font-medium">
                    {stat.avgDuration}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div></>;
  if(section==='overviewSupplement')return <>{dashboardBlock1()}{dashboardBlock12()}<article data-dashboard-window="ops-stalled" className="ops-card" aria-label="Processos paralisados"><h2>Processos paralisados</h2>{clockReady?<><label className="text-xs">Sem movimentação em horas úteis <select aria-label="Limite de paralisação" value={stalledHours} onChange={e=>setStalledHours(Number(e.target.value))} className="border rounded p-1 bg-transparent"><option value={24}>24h</option><option value={48}>48h</option><option value={72}>72h</option><option value={96}>96h</option></select></label><div className="fc-line"><span>Processos sem movimentação</span><strong>{stalledTasks.length}</strong></div><div className="fc-scroll">{stalledTasks.map(t=><button key={t.id} type="button" onClick={()=>onOpenTask(t)} className="fc-risk-row"><strong>{t.processNumber}</strong><span>{t.clientName||t.taskName}</span></button>)}</div></>:<p>Expediente SLA ainda não confirmado.</p>}</article></>;
  return (
    <div ref={dashboardRootRef} className="ft-glass-dashboard ft-theme-dashboard flex flex-col gap-6 pb-12">
      <DashboardWindowLayout rootRef={dashboardRootRef} isAdmin={isDashboardAdmin} userId={currentUserId} showControls={showMoveControls}/>
      {section==='integrated'?<>
<section id="ops-section-flow" className="ops-integrated-group" aria-label="Fluxo operacional"><h2 className="ops-integrated-title">Fluxo operacional</h2>{dashboardBlock10()}{dashboardBlock11()}</section>
<section id="ops-section-deadlines" className="ops-integrated-group" aria-label="Prazos e prioridades"><h2 className="ops-integrated-title">Prazos e prioridades</h2>{dashboardBlock4()}{dashboardBlock6()}{dashboardBlock9()}</section>
<section id="ops-section-productivity" className="ops-integrated-group" aria-label="Produtividade"><h2 className="ops-integrated-title">Produtividade</h2>{dashboardBlock1()}{dashboardBlock12()}</section>
<section id="ops-section-analytics" className="ops-integrated-group" aria-label="Analytics"><h2 className="ops-integrated-title">Analytics</h2>{dashboardBlock2()}</section>
      </>:<>
      {(section==='all')&&dashboardBlock0()}
      {(section==='all'||section==='productivity')&&dashboardBlock1()}
      {(section==='all'||section==='analytics')&&dashboardBlock2()}
      {(section==='all')&&dashboardBlock3()}
      {(section==='all'||section==='deadlines')&&dashboardBlock4()}
      {(section==='all')&&dashboardBlock5()}
      {(section==='all'||section==='deadlines')&&dashboardBlock6()}
      {(section==='all')&&dashboardBlock7()}
      {(section==='all')&&dashboardBlock8()}
      {(section==='all'||section==='deadlines')&&dashboardBlock9()}
      {(section==='all'||section==='flow')&&dashboardBlock10()}
      {(section==='all'||section==='flow')&&dashboardBlock11()}
      {(section==='all'||section==='productivity')&&dashboardBlock12()}
      </>}
    </div>
  );
};
