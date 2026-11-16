import {taskNameWithSale} from '../utils/processIdentity';
import {inspectionDeadlineApplies} from '../utils/processCompletion';
import React, {useEffect,useState} from 'react';
import {loadDashboardGroupOrder,saveDashboardGroupOrder,moveDashboardGroup as reorderDashboardGroup,type DashboardGroupId} from '../utils/dashboardGroupOrder';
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
import { isTaskSlaExempt, calculateProcessSLA, formatDuration, isTaskCompletedOrFinal, isTaskCanceled } from '../utils/sla';
import {getProcessesInNavigationGroup,getUnifiedArchiveProcesses} from '../utils/processNavigationCounts';
import { Plus, FileSpreadsheet, RotateCcw } from 'lucide-react';
import {
  validateInspectionPhotoDate,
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
}) => {
  const [dashboardGroupOrder,setDashboardGroupOrder]=useState<DashboardGroupId[]>(()=>loadDashboardGroupOrder(currentUserId));
  const [loadedDashboardUser,setLoadedDashboardUser]=useState(currentUserId);
  useEffect(()=>{if(loadedDashboardUser!==currentUserId){setDashboardGroupOrder(loadDashboardGroupOrder(currentUserId));setLoadedDashboardUser(currentUserId);}},[currentUserId,loadedDashboardUser]);
  useEffect(()=>{if(loadedDashboardUser===currentUserId)saveDashboardGroupOrder(currentUserId,dashboardGroupOrder);},[currentUserId,loadedDashboardUser,dashboardGroupOrder]);
  const moveDashboardGroup=(group:DashboardGroupId,direction:-1|1)=>{if(!isDashboardAdmin)return;setDashboardGroupOrder(current=>reorderDashboardGroup(current,group,direction));};
  const [panelOrder,setPanelOrder]=useState<string[]>(['chart','operational','toolbar','sla','kpis','today','health','status','categories']);
  const [draggedPanel,setDraggedPanel]=useState<string|null>(null);
  const [panelLocks,setPanelLocks]=useState<Record<string,boolean>>({});
  const panelProps=(id:string)=>({
    'data-movable-panel':id,
    draggable:Boolean(isDashboardAdmin&&showMoveControls&&!panelLocks[id]),
    style:{order:panelOrder.indexOf(id)<0?99:panelOrder.indexOf(id)},
    onDragStart:(event:React.DragEvent<HTMLElement>)=>{
      if(!isDashboardAdmin||!showMoveControls||panelLocks[id]){event.preventDefault();return;}
      setDraggedPanel(id);event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',id);
    },
    onDragOver:(event:React.DragEvent<HTMLElement>)=>{if(isDashboardAdmin&&showMoveControls&&!panelLocks[id])event.preventDefault();},
    onDrop:(event:React.DragEvent<HTMLElement>)=>{
      event.preventDefault();
      const source=event.dataTransfer.getData('text/plain')||draggedPanel;
      if(!isDashboardAdmin||!showMoveControls||!source||source===id||panelLocks[source]||panelLocks[id])return;
      setPanelOrder(old=>{const next=[...old];const from=next.indexOf(source),to=next.indexOf(id);if(from<0||to<0)return old;next.splice(from,1);next.splice(to,0,source);return next;});
      setDraggedPanel(null);
    },
    onDragEnd:()=>setDraggedPanel(null),
  });
  const panelControl=(id:string,label:string)=>isDashboardAdmin&&showMoveControls?<div className="flex items-center justify-between rounded-lg border border-cyan-400/50 bg-slate-900/90 text-white p-2 mb-2 text-xs" draggable={false}><span className="cursor-grab select-none">⠿ Arraste para mover: {label}</span><button type="button" aria-label={panelLocks[id]?'Desbloquear '+label:'Bloquear '+label} onClick={()=>setPanelLocks(old=>({...old,[id]:!old[id]}))}>{panelLocks[id]?'🔒':'🔓'}</button></div>:null;
  const [showMoveControls,setShowMoveControls]=useState(false);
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
    return color?{
      'data-customized':'true' as const,
      style:{
        '--ft-dashboard-card-bg':color,
        '--ft-dashboard-card-text':bestCardTextColor(color),
      } as React.CSSProperties
    }:{};
  };
  const chart = React.useMemo(()=>{
    const count=period==='week'?7:period==='month'?8:12;
    const stepDays=period==='week'?1:period==='month'?4:30;
    const start=new Date(now.getFullYear(),now.getMonth(),now.getDate());
    const values=Array.from({length:count},(_,i)=>{
      const end=new Date(start.getFullYear(),start.getMonth(),start.getDate()-(count-1-i)*stepDays+1);
      const begin=new Date(end.getFullYear(),end.getMonth(),end.getDate()-stepDays);
      const total=tasks.filter(task=>{const dt=new Date(task.openedAt);return Number.isFinite(dt.getTime())&&dt>=begin&&dt<end;}).length;
      return {label:period==='week'?begin.toLocaleDateString('pt-BR',{weekday:'short'}):period==='year'?begin.toLocaleDateString('pt-BR',{month:'short'}):begin.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'}),value:total};
    });
    return values;
  },[tasks,now.getFullYear(),now.getMonth(),now.getDate(),period]);
  const [stalledHours,setStalledHours]=useState(48);
  const [heatmapMonth,setHeatmapMonth]=useState(()=>new Date(now.getFullYear(),now.getMonth(),1));
  const [heatmapSelectedDate,setHeatmapSelectedDate]=useState<string|null>(null);
  const [heatmapCategory,setHeatmapCategory]=useState('all');
  const [heatmapStage,setHeatmapStage]=useState('all');
  const [heatmapUser,setHeatmapUser]=useState('all');
  const [operationalLocks,setOperationalLocks]=useState<Record<string,boolean>>({});
  const [operationalOrder,setOperationalOrder]=useState<string[]>(['heatmap','stalled','rework']);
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
  const stalledTasks=React.useMemo(()=>tasks.filter(t=>{
    if(isTaskCompletedOrFinal(t.currentStageId,stages)||isTaskCanceled(t.currentStageId,stages))return false;
    const dates=[t.currentStageStartedAt,...(t.history||[]).map(h=>h.timestamp)].map(d=>new Date(d).getTime()).filter(Number.isFinite);
    return dates.length>0&&now.getTime()-Math.max(...dates)>=stalledHours*3600000;
  }),[tasks,stages,now.getTime(),stalledHours]);
  const reworkedTasks=React.useMemo(()=>tasks.filter(t=>{
    const sequence=(t.history||[]).map(h=>h.newStageName);
    return sequence.some((name,i)=>i>0&&sequence.slice(0,i).includes(name));
  }),[tasks]);
  const toggleOperationalLock=(key:string)=>{if(!isDashboardAdmin)return;setOperationalLocks(old=>({...old,[key]:!old[key]}));};
  const moveOperational=(key:string,direction:-1|1)=>{if(!isDashboardAdmin)return;setOperationalOrder(old=>{
    const next=[...old],i=next.indexOf(key),j=i+direction;
    if(i<0||j<0||j>=next.length||operationalLocks[key]||operationalLocks[next[j]])return old;
    [next[i],next[j]]=[next[j],next[i]];return next;
  });};
  const activeCount=tasks.filter(t=>!isTaskSlaExempt(t,stages)).length;
  const [selectedChartBar,setSelectedChartBar]=useState<number|null>(null);
  const [chartMode,setChartMode]=useState<'bars'|'line'>('bars');
  const totalTasks = tasks.length;
  const emConferenciaCount = tasks.filter((t) => t.currentStageId === 'stage-2').length;
  // Os KPIs de grupos contam os mesmos processos das abas laterais e listas,
  // inclusive etapas personalizadas ou associadas a mais de uma aba.
  const emAprovacaoCount = getProcessesInNavigationGroup(tasks,stages,'approvals').length;
  const aguardandoPagamentoCount = getProcessesInNavigationGroup(tasks,stages,'payments').length;
  const pagamentoEmAndamentoCount = tasks.filter((t) => t.currentStageId === 'stage-9').length;
  const finalizadosCount = getProcessesInNavigationGroup(tasks,stages,'completed').length;
  // Participar da aba Finalizados não equivale necessariamente a estar concluído.
  const emEtapaFinalCount=tasks.filter(t=>isTaskCompletedOrFinal(t.currentStageId,stages)).length;
  const canceladosCount = tasks.filter((t) => isTaskCanceled(t.currentStageId, stages)).length;

  let dentroDoPrazo = 0;
  let proximoVencimento = 0;
  let vencendo = 0;
  let vencidos = 0;
  let vencidos24h = 0;
  let vencidos48h = 0;

  tasks.forEach((t) => {
    const isCompleted = isTaskSlaExempt(t, stages);
    if (isCompleted) return;

    const sla = calculateProcessSLA(t, stages, now);
    if (sla.isOverdue) {
      vencidos++;
      if (sla.delayMs >= 24 * 60 * 60 * 1000) vencidos24h++;
      if (sla.delayMs >= 48 * 60 * 60 * 1000) vencidos48h++;
    } else if (sla.remainingMs < 4 * 60 * 60 * 1000) {
      vencendo++;
    } else if (sla.remainingMs < 12 * 60 * 60 * 1000) {
      proximoVencimento++;
    } else {
      dentroDoPrazo++;
    }
  });

  const responsibleStats = users.map((user) => {
    const userTasks = tasks.filter(
      (t) => t.currentAssignee.toLowerCase() === user.name.toLowerCase()
    );

    let pendentesCount = 0;
    let emAndamentoCount = 0;
    let vencidasCount = 0;
    let finalizadasCount = 0;
    let totalCompletedDurationMs = 0;
    let completedItemsCount = 0;

    userTasks.forEach((t) => {
      const isCompleted = isTaskCompletedOrFinal(t.currentStageId, stages);
      const isCanceled = isTaskCanceled(t.currentStageId, stages);
      const slaActive = !isTaskSlaExempt(t,stages);
      const sla = calculateProcessSLA(t, stages, now);

      if (isCompleted) {
        finalizadasCount++;
        if(!t.completionRegistration){
        const dur = Math.max(0, new Date(t.currentStageStartedAt).getTime() - new Date(t.openedAt).getTime());
        totalCompletedDurationMs += dur;
        completedItemsCount++;
        }
      } else if (!isCanceled) {
        // Após a aprovação o processo continua em andamento, porém sem SLA.
        emAndamentoCount++;
        pendentesCount += t.pendings.filter((p) => p.status === 'pendente' || p.status === 'em_andamento').length;
        if (slaActive && sla.isOverdue) vencidasCount++;
      }
    });

    const avgDuration =
      completedItemsCount > 0 ? formatDuration(totalCompletedDurationMs / completedItemsCount) : 'Não aferido';

    return {
      user,
      total: userTasks.length,
      pendentes: pendentesCount,
      emAndamento: emAndamentoCount,
      vencidas: vencidasCount,
      finalizadas: finalizadasCount,
      avgDuration,
    };
  });

  const urgentTasks = tasks
    .filter((t) => {
      const isCompleted = isTaskSlaExempt(t, stages);
      if (isCompleted) return false;
      const sla = calculateProcessSLA(t, stages, now);
      return sla.isOverdue || sla.remainingMs < 4 * 60 * 60 * 1000;
    })
    .sort((a, b) => {
      const slaA = calculateProcessSLA(a, stages, now);
      const slaB = calculateProcessSLA(b, stages, now);
      return slaA.remainingMs - slaB.remainingMs;
    });

  const stageStats = stages.map((s) => ({
    stage: s,
    count: tasks.filter((t) => t.currentStageId === s.id).length,
  }));

  // Categorias Obrigatórias (Distrato Unilateral, Distrato Bilateral, Acordo Jurídico)
  const unilateralCount = tasks.filter((t) => t.category === 'Distrato Unilateral').length;
  const bilateralCount = tasks.filter((t) => t.category === 'Distrato Bilateral').length;
  const acordoCount = tasks.filter((t) => t.category === 'Acordo Jurídico').length;

  // Vistorias com mais de 30 dias (Vencidas)
  const expiredInspections = tasks.filter((t) => {
    if (!inspectionDeadlineApplies(t,stages)||!t.adminCancellationData?.inspectionPhotoDate) return false;
    const v = validateInspectionPhotoDate(t.adminCancellationData.inspectionPhotoDate, now);
    return v.isExpired;
  });

  // Totais Financeiros dos Acordos e Distratos
  const totalValorAcordos = tasks.reduce((acc, t) => acc + (t.agreementData?.agreementAmount || 0), 0);
  const totalRestituicaoDistrato = tasks.reduce((acc, t) => acc + (t.distratoData?.totalToReceive || 0), 0);
  const totalIptuRetido = tasks.reduce(
    (acc, t) =>
      acc +
      (t.agreementData?.iptuWithheldAmount || 0) +
      (t.adminCancellationData?.iptuPendingAmount || 0),
    0
  );

  return (
    <div className="ft-glass-dashboard ft-theme-dashboard flex flex-col gap-6 pb-12">
      <section {...panelProps("chart")} className="ft-glass-welcome-chart" aria-label="Evolução de novos processos">{panelControl("chart","Novos processos")}
                <section {...cardColorProps('panel-chart')} className="ft-glass-card ft-glass-productivity ft-dashboard-color-card" aria-label="Gráfico de processos cadastrados">
                  <div className="ft-glass-title"><div><h2>Novos processos</h2><p>Distribuição por período de cadastro</p></div><div className="flex items-center gap-2"><div className="ft-glass-period" role="group" aria-label="Tipo de gráfico"><button type="button" aria-pressed={chartMode==='bars'} onClick={()=>setChartMode('bars')}>Barras</button><button type="button" aria-pressed={chartMode==='line'} onClick={()=>setChartMode('line')}>Linhas</button></div><TrendingUp size={19}/></div></div>
                  {chartMode==='bars'?<div className="ft-glass-bars" role="group" aria-label="Barras do gráfico de processos">
                    {chart.map((bar,i)=>{const height=chart.every(p=>p.value===0)?0:Math.round(100*bar.value/Math.max(...chart.map(p=>p.value),1));return <button type="button" className="ft-glass-bar-unit" key={i} aria-label={bar.label+': '+bar.value+' processos'} title={bar.label+': '+bar.value+' processos'} onClick={()=>setSelectedChartBar(i)}><span className="ft-glass-bar-track"><span className="ft-glass-bar-value" style={{bottom:'calc('+height+'% + 5px)'}}>{bar.value}</span><span className={i===(selectedChartBar??chart.length-1)?'ft-glass-bar ft-glass-bar-active':'ft-glass-bar'} style={{height:height+'%'}}/></span><span className="ft-glass-axis">{bar.label}</span></button>;})}
                  </div>:<div className="w-full px-2 pt-4" role="group" aria-label="Gráfico de linhas de novos processos">
                    <svg viewBox="0 0 720 230" className="w-full" role="img" aria-label="Quantidade de novos processos por período">
                      {[0,1,2,3].map(i=><line key={i} x1="42" x2="700" y1={28+i*52} y2={28+i*52} stroke="currentColor" opacity=".12" strokeDasharray="4 5"/>)}
                      <polyline fill="none" stroke="#579bff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" points={chart.map((p,i)=>{const x=48+i*(644/Math.max(1,chart.length-1));const max=Math.max(1,...chart.map(v=>v.value));const y=190-(p.value/max)*150;return x+','+y;}).join(' ')}/>
                      {chart.map((p,i)=>{const x=48+i*(644/Math.max(1,chart.length-1));const max=Math.max(1,...chart.map(v=>v.value));const y=190-(p.value/max)*150;return <g key={i} onClick={()=>setSelectedChartBar(i)} className="cursor-pointer"><circle cx={x} cy={y} r="6" fill="#579bff" stroke="#fff" strokeWidth="2"/><text x={x} y={y-13} fill="currentColor" fontSize="12" fontWeight="700" textAnchor="middle">{p.value}</text><text x={x} y="215" fill="currentColor" opacity=".8" fontSize="11" textAnchor="middle">{p.label}</text></g>;})}
                    </svg>
                  </div>}
                  <p className="ft-glass-foot">{chart.length?chart[selectedChartBar??chart.length-1].label+': '+chart[selectedChartBar??chart.length-1].value+' processos':'Sem dados disponíveis'} · Selecione uma barra para consultar</p>
                </section>
        
      </section>
      <section {...panelProps("operational")} aria-label="Indicadores operacionais" className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {operationalOrder.map((key)=>(
          <article key={key} style={{order:operationalOrder.indexOf(key)}} className="ft-theme-panel rounded-2xl border border-slate-300 p-4 shadow-sm min-w-0">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="font-bold text-sm">{key==='heatmap'?'Mapa de calor':key==='stalled'?'Processos paralisados':'Índice de retrabalho'}</h2>
              <div className="flex gap-1">
                {showMoveControls&&<button type="button" aria-label={'Mover '+key+' para cima'} disabled={!isDashboardAdmin||Boolean(operationalLocks[key])||operationalOrder.indexOf(key)===0} onClick={()=>moveOperational(key,-1)} className="border rounded px-2 disabled:opacity-30">↑</button>
                <button type="button" aria-label={'Mover '+key+' para baixo'} disabled={!isDashboardAdmin||Boolean(operationalLocks[key])||operationalOrder.indexOf(key)===operationalOrder.length-1} onClick={()=>moveOperational(key,1)} className="border rounded px-2 disabled:opacity-30">↓</button>
                <button type="button" aria-label={operationalLocks[key]?'Desbloquear painel':'Bloquear painel'} aria-pressed={Boolean(operationalLocks[key])} disabled={!isDashboardAdmin} onClick={()=>toggleOperationalLock(key)} className="border rounded px-2">{operationalLocks[key]?'🔒':'🔓'}</button>
              </div>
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
                <select aria-label="Filtrar responsável do mapa de calor" value={heatmapUser} onChange={e=>setHeatmapUser(e.target.value)} className="border rounded p-1 text-xs bg-transparent"><option value="all">Responsáveis</option>{Array.from(new Set(heatmapEvents.map(e=>e.entry.user))).map(user=><option key={user} value={user}>{user}</option>)}</select>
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
              <label className="text-xs">Sem movimentação por <select aria-label="Limite de paralisação" value={stalledHours} onChange={e=>setStalledHours(Number(e.target.value))} className="border rounded p-1 ml-2 bg-transparent"><option value={24}>24h</option><option value={48}>48h</option><option value={72}>72h</option></select></label>
              <p className="text-3xl font-bold mt-3">{stalledTasks.length}</p>
              <p className="text-xs mb-2">Processos sem movimentação registrada</p>
              <div className="max-h-40 overflow-y-auto space-y-1">{stalledTasks.slice(0,30).map(t=><button key={t.id} type="button" onClick={()=>onOpenTask(t)} className="block text-left text-xs underline w-full truncate">{t.processNumber} — {t.clientName}</button>)}</div>
              {stalledTasks.length>30&&<p className="text-xs">Exibindo os primeiros 30 processos.</p>}
            </div>}
            {key==='rework'&&<div>
              <p className="text-3xl font-bold">{tasks.length?(100*reworkedTasks.length/tasks.length).toFixed(1):'0,0'}%</p>
              <p className="text-xs mb-2">{reworkedTasks.length} de {tasks.length} processos com retorno a uma etapa anterior registrada</p>
              <div className="max-h-40 overflow-y-auto space-y-1">{reworkedTasks.slice(0,30).map(t=><button key={t.id} type="button" onClick={()=>onOpenTask(t)} className="block text-left text-xs underline w-full truncate">{t.processNumber} — {t.clientName}</button>)}</div>
            </div>}
          </article>
        ))}
      </section>
      <div {...panelProps("toolbar")} className="ft-glass-head ft-glass-head-actions" aria-label="Ferramentas do Dashboard">
        {isDashboardAdmin&&<label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer rounded-lg border px-3 py-2"><input type="checkbox" checked={showMoveControls} onChange={e=>setShowMoveControls(e.target.checked)}/> Exibir ícones de movimentação</label>}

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
      {showCardColorEditor&&<div id="dashboard-card-colors-editor">
        <DashboardCardColorEditor colors={cardColors} onChange={changeCardColors}
          onClose={()=>setShowCardColorEditor(false)}/>
      </div>}
      {colorSaveError&&<p role="alert" className="rounded-lg border border-rose-400 bg-rose-950 p-3 text-sm text-white">{colorSaveError}</p>}
      <div {...panelProps("sla")}>{panelControl("sla","Controle de SLA")}
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
            <Clock className="w-4 h-4 text-indigo-600" />
            Controle de SLA (48 Horas por Etapa)
          </h2>
          <span className="text-xs text-slate-500">
            Contagem regressiva ininterrupta
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div
            onClick={() => onNavigateToFilter('sla', 'dentro_do_prazo')}
            {...cardColorProps('sla-on-time')}
          className="ft-dashboard-color-card ft-theme-panel bg-white border border-emerald-200 rounded-xl p-3.5 shadow-xs hover:border-emerald-400 hover:shadow-md transition cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs text-emerald-700 font-semibold mb-1">
              <span>No Prazo (&gt;12h)</span>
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
              <span>Atenção (&lt;12h)</span>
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
              <span>Atraso &gt; 24h</span>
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
              <span>Atraso &gt; 48h</span>
              <ShieldAlert className="w-4 h-4 text-red-300" />
            </div>
            <div className="text-2xl font-black text-white">{vencidos48h}</div>
            <div className="text-[11px] text-red-200 font-medium mt-1">Escalar gerência</div>
          </div>
        </div>
      </div>

      <div {...panelProps("kpis")} className="ft-glass-kpis">{panelControl("kpis","Indicadores gerais")}
        {([
          {id:'kpi-total' as const,label:'Processos cadastrados',value:totalTasks,color:'#f2c46d',icon:Layers},
          {id:'kpi-active' as const,label:'Em andamento',value:activeCount,color:'#50d6af',icon:Clock},
          {id:'kpi-completed' as const,label:'Na aba Finalizados',value:finalizadosCount,color:'#579bff',icon:CheckCircle2},
          {id:'kpi-overdue' as const,label:'SLA vencido',value:vencidos,color:'#a78bfa',icon:AlertOctagon}
        ]).map(card=><div className="ft-glass-kpi ft-dashboard-color-card" {...cardColorProps(card.id)} key={card.label}><div className="ft-glass-kpi-label"><card.icon size={20} color={card.color}/><span>{card.label}</span></div><strong>{card.value.toLocaleString('pt-BR')}</strong><span className="ft-glass-kpi-foot">Dados atuais dos processos</span></div>)}
      </div>
      <div {...panelProps("today")} className="ft-glass-primary-grid">{panelControl("today","Prioridades de hoje")}
        <section {...cardColorProps('panel-today')} className="ft-glass-card ft-glass-today ft-dashboard-color-card">
          <div className="ft-glass-title"><div><h2>Prioridades de hoje</h2><p>SLA das tarefas ativas</p></div><Clock size={19}/></div>
          {urgentTasks.length===0?<p className="ft-glass-empty">Nenhum processo urgente no momento.</p>:urgentTasks.slice(0,4).map(task=><button key={task.id} type="button" onClick={()=>onOpenTask(task)} className="ft-glass-activity"><span className="ft-glass-activity-indicator"/><span><strong>{task.taskName?taskNameWithSale(task):task.processNumber}</strong><small>{task.processNumber} · {calculateProcessSLA(task,stages,now).isOverdue?'Vencido':'Prazo próximo'}</small></span><ArrowRight size={15}/></button>)}
        </section>
      </div>
      <div {...panelProps("health")} className="ft-glass-secondary-grid">{panelControl("health","Saúde dos prazos e distribuição por etapa")}
        <section {...cardColorProps('panel-gauge')} className="ft-glass-card ft-glass-gauge ft-dashboard-color-card" aria-label="Indicador semicircular de SLA">
          <h2>Saúde dos prazos</h2>
          <svg viewBox="0 0 240 145" role="img" aria-label={Math.round(100*(activeCount-vencidos)/Math.max(1,activeCount))+'% dos processos ativos dentro do SLA'}>
            <path d="M30 125 A90 90 0 0 1 210 125" fill="none" stroke="#ffffff23" strokeWidth="22" strokeLinecap="round"/>
            <path d="M30 125 A90 90 0 0 1 210 125" fill="none" stroke="#50d6af" strokeWidth="22" strokeLinecap="round" pathLength="100" strokeDasharray={Math.max(0,Math.min(100,Math.round(100*(activeCount-vencidos)/Math.max(1,activeCount))))+' 100'}/>
            <text x="120" y="103" textAnchor="middle" fill="#f8fafc" fontSize="34" fontWeight="700">{activeCount>0?Math.round(100*(activeCount-vencidos)/activeCount):0}%</text>
            <text x="120" y="124" textAnchor="middle" fill="#a7abb7" fontSize="12">no prazo</text>
          </svg><p>{vencidos} processo(s) com SLA vencido</p>
        </section>
        <section {...cardColorProps('panel-stages')} className="ft-glass-card ft-glass-stages ft-dashboard-color-card"><h2>Distribuição por etapa</h2><div className="ft-glass-stage-list">{stageStats.filter(s=>s.count>0).length===0?<p className="ft-glass-empty">Nenhum processo cadastrado.</p>:stageStats.filter(s=>s.count>0).sort((a,b)=>b.count-a.count).slice(0,5).map(({stage,count})=><button key={stage.id} type="button" onClick={()=>onNavigateToFilter('stage',stage.id)}><span>{stage.name}</span><span>{count}</span><span className="ft-glass-stage-bar"><i style={{width:(100*count/Math.max(1,totalTasks))+'%',backgroundColor:stage.color||'#579bff'}}/></span></button>)}</div></section>
      </div>
      {totalTasks === 0 && (
        <div className="bg-gradient-to-r from-emerald-50 via-teal-50 to-indigo-50 border-2 border-emerald-300/80 rounded-2xl p-6 sm:p-8 shadow-sm">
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

      {/* ALERTA DE VISTORIAS VENCIDAS (>= 30 DIAS) */}
      {expiredInspections.length > 0 && (
        <div className="bg-gradient-to-r from-red-600 via-rose-700 to-red-800 text-white rounded-2xl p-4 sm:p-5 shadow-lg border border-red-500 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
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
                Fotos de vistoria têm validade máxima de 30 dias. Conforme regra do sistema, nova vistoria técnica in loco deve ser realizada antes de prosseguir com distrato unilateral/bilateral.
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigateToFilter('category', 'Distrato Unilateral')}
            className="px-4 py-2 bg-white hover:bg-red-50 text-red-800 font-black text-xs rounded-xl shadow-md transition active:scale-95 shrink-0 cursor-pointer"
          >
            Filtrar Processos Afetados
          </button>
        </div>
      )}

      <div className="flex flex-col gap-6" aria-label="Grupos reorganizáveis do Dashboard">
      {/* PAINEL DE CATEGORIAS E VALORES FINANCEIROS */}
      <div {...panelProps("categories")} data-dashboard-group="categories" className="ft-theme-panel bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
              <Building className="w-4 h-4 text-indigo-600" />
              Categorias Obrigatórias de Processo & Indicadores Financeiros
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Classificação por Distrato Unilateral, Bilateral ou Acordo Jurídico com cálculo consolidado.
            </p>
          </div>
          <div className="flex items-center gap-2"><span className="text-xs text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-1 rounded-lg font-bold">3 Categorias Regulamentadas</span><div className="flex gap-1"><button type="button" aria-label="Mover categorias e valores para cima" disabled={!isDashboardAdmin||dashboardGroupOrder.indexOf('categories')===0} onClick={()=>moveDashboardGroup('categories',-1)} className="rounded-md border px-2 py-1 text-xs">↑</button><button type="button" aria-label="Mover categorias e valores para baixo" disabled={!isDashboardAdmin||dashboardGroupOrder.indexOf('categories')===dashboardGroupOrder.length-1} onClick={()=>moveDashboardGroup('categories',1)} className="rounded-md border px-2 py-1 text-xs">↓</button></div></div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Distrato Unilateral */}
          <div
            onClick={() => onNavigateToFilter('category', 'Distrato Unilateral')}
            {...cardColorProps('category-unilateral')}
          className="ft-dashboard-color-card p-4 rounded-xl border border-amber-200 bg-gradient-to-br from-amber-50/70 to-orange-50/40 hover:border-amber-400 hover:shadow-md transition cursor-pointer group"
          >
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-bold text-amber-800 flex items-center gap-1.5">
                <Camera className="w-4 h-4 text-amber-600" />
                Distrato Unilateral
              </span>
              <span className="text-[10px] uppercase font-bold px-1.5 py-0.2 rounded bg-amber-200 text-amber-900">
                Cartório & Vistoria
              </span>
            </div>
            <div className="text-2xl font-black text-amber-900 mt-1">{unilateralCount}</div>
            <div className="text-[11px] text-amber-700 mt-1 flex items-center justify-between">
              <span>Cancelamento Administrativo</span>
              <span className="font-bold group-hover:translate-x-1 transition">&rarr;</span>
            </div>
          </div>

          {/* Distrato Bilateral */}
          <div
            onClick={() => onNavigateToFilter('category', 'Distrato Bilateral')}
            {...cardColorProps('category-bilateral')}
          className="ft-dashboard-color-card p-4 rounded-xl border border-emerald-200 bg-gradient-to-br from-emerald-50/70 to-teal-50/40 hover:border-emerald-400 hover:shadow-md transition cursor-pointer group"
          >
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-bold text-emerald-800 flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-emerald-600" />
                Distrato Bilateral
              </span>
              <span className="text-[10px] uppercase font-bold px-1.5 py-0.2 rounded bg-emerald-200 text-emerald-900">
                Consensual
              </span>
            </div>
            <div className="text-2xl font-black text-emerald-900 mt-1">{bilateralCount}</div>
            <div className="text-[11px] text-emerald-700 mt-1 flex items-center justify-between">
              <span>Restituição c/ Retenção</span>
              <span className="font-bold group-hover:translate-x-1 transition">&rarr;</span>
            </div>
          </div>

          {/* Acordo Jurídico */}
          <div
            onClick={() => onNavigateToFilter('category', 'Acordo Jurídico')}
            {...cardColorProps('category-legal')}
          className="ft-dashboard-color-card p-4 rounded-xl border border-blue-200 bg-gradient-to-br from-blue-50/70 to-indigo-50/40 hover:border-blue-400 hover:shadow-md transition cursor-pointer group"
          >
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-bold text-blue-800 flex items-center gap-1.5">
                <Gavel className="w-4 h-4 text-blue-600" />
                Acordo Jurídico
              </span>
              <span className="text-[10px] uppercase font-bold px-1.5 py-0.2 rounded bg-blue-200 text-blue-900">
                Judicial
              </span>
            </div>
            <div className="text-2xl font-black text-blue-900 mt-1">{acordoCount}</div>
            <div className="text-[11px] text-blue-700 mt-1 flex items-center justify-between">
              <span>Parcelas & Honorários</span>
              <span className="font-bold group-hover:translate-x-1 transition">&rarr;</span>
            </div>
          </div>
        </div>

        {/* Resumo Financeiro Consolidado */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <div {...cardColorProps('finance-agreements')}
            className="ft-dashboard-color-card bg-slate-50 border border-slate-200 p-3 rounded-xl">
            <span className="text-[10px] font-bold uppercase text-slate-500 block">Total Acordos Judiciais</span>
            <strong className="text-sm font-mono text-blue-800 font-extrabold">{formatBRL(totalValorAcordos)}</strong>
            <span className="text-[10px] text-slate-400 block mt-0.5">Valor bruto acordado</span>
          </div>
          <div {...cardColorProps('finance-refunds')}
            className="ft-dashboard-color-card bg-slate-50 border border-slate-200 p-3 rounded-xl">
            <span className="text-[10px] font-bold uppercase text-slate-500 block">Restituição Líquida (Distratos)</span>
            <strong className="text-sm font-mono text-emerald-800 font-extrabold">{formatBRL(totalRestituicaoDistrato)}</strong>
            <span className="text-[10px] text-slate-400 block mt-0.5">Total a restituir pós-retenção</span>
          </div>
          <div {...cardColorProps('finance-iptu')}
            className="ft-dashboard-color-card bg-slate-50 border border-slate-200 p-3 rounded-xl">
            <span className="text-[10px] font-bold uppercase text-slate-500 block">IPTU Retido / Proporcional</span>
            <strong className="text-sm font-mono text-amber-800 font-extrabold">{formatBRL(totalIptuRetido)}</strong>
            <span className="text-[10px] text-slate-400 block mt-0.5">Retenções e IPTU proporcional</span>
          </div>
        </div>
      </div>

      <section {...panelProps("status")} data-dashboard-group="status" aria-label="Indicadores de processos" className="space-y-3"><div className="flex items-center justify-between"><h2 className="text-sm font-bold uppercase tracking-wider text-slate-800">Indicadores de processos</h2><div className="flex gap-1"><button type="button" aria-label="Mover indicadores de processos para cima" disabled={!isDashboardAdmin||dashboardGroupOrder.indexOf('status')===0} onClick={()=>moveDashboardGroup('status',-1)} className="rounded-md border px-2 py-1 text-xs">↑</button><button type="button" aria-label="Mover indicadores de processos para baixo" disabled={!isDashboardAdmin||dashboardGroupOrder.indexOf('status')===dashboardGroupOrder.length-1} onClick={()=>moveDashboardGroup('status',1)} className="rounded-md border px-2 py-1 text-xs">↓</button></div></div><div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
        <div
          onClick={() => onNavigateToFilter('all', '')}
          {...cardColorProps('status-total')}
          className="ft-dashboard-color-card ft-theme-panel bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs cursor-pointer hover:border-indigo-400 transition"
        >
          <div className="text-xs text-slate-500 font-medium">Total Geral</div>
          <div className="text-xl font-bold text-slate-800 mt-1">{totalTasks}</div>
          <div className="text-[10px] text-slate-400 mt-0.5">Processos cadastrados</div>
        </div>

        <div
          onClick={() => onNavigateToFilter('stage', 'stage-2')}
          {...cardColorProps('status-review')}
          className="ft-dashboard-color-card ft-theme-panel bg-white border border-blue-200 rounded-xl p-3.5 shadow-xs cursor-pointer hover:border-blue-400 transition"
        >
          <div className="text-xs text-blue-700 font-medium">Em Conferência</div>
          <div className="text-xl font-bold text-blue-800 mt-1">{emConferenciaCount}</div>
          <div className="text-[10px] text-blue-600/70 mt-0.5">Análise técnica</div>
        </div>

        <div
          onClick={() => onNavigateToFilter('group', 'approvals')}
          {...cardColorProps('status-approval')}
          className="ft-dashboard-color-card ft-theme-panel bg-white border border-purple-200 rounded-xl p-3.5 shadow-xs cursor-pointer hover:border-purple-400 transition"
        >
          <div className="text-xs text-purple-700 font-medium">Em Aprovação</div>
          <div className="text-xl font-bold text-purple-800 mt-1">{emAprovacaoCount}</div>
          <div className="text-[10px] text-purple-600/70 mt-0.5">Aguardando parecer</div>
        </div>

        <div
          onClick={() => onNavigateToFilter('group', 'payments')}
          {...cardColorProps('status-awaiting-payment')}
          className="ft-dashboard-color-card ft-theme-panel bg-white border border-sky-200 rounded-xl p-3.5 shadow-xs cursor-pointer hover:border-sky-400 transition"
        >
          <div className="text-xs text-sky-700 font-medium">Controle de Pagamento</div>
          <div className="text-xl font-bold text-sky-800 mt-1">{aguardandoPagamentoCount}</div>
          <div className="text-[10px] text-sky-600/70 mt-0.5">Na aba de pagamentos</div>
        </div>

        <div
          onClick={() => onNavigateToFilter('stage', 'stage-9')}
          {...cardColorProps('status-payment')}
          className="ft-dashboard-color-card ft-theme-panel bg-white border border-sky-300 rounded-xl p-3.5 shadow-xs cursor-pointer hover:border-sky-500 transition"
        >
          <div className="text-xs text-sky-800 font-medium">Em Pagamento</div>
          <div className="text-xl font-bold text-sky-900 mt-1">{pagamentoEmAndamentoCount}</div>
          <div className="text-[10px] text-sky-600 mt-0.5">Remessa bancária</div>
        </div>

        <div
          onClick={() => onNavigateToFilter('group', 'archive')}
          {...cardColorProps('status-done')}
          className="ft-dashboard-color-card ft-theme-panel bg-white border border-emerald-200 rounded-xl p-3.5 shadow-xs cursor-pointer hover:border-emerald-400 transition"
        >
          <div className="text-xs text-emerald-700 font-medium">Arquivo</div>
          <div className="text-xl font-bold text-emerald-800 mt-1">{getUnifiedArchiveProcesses(tasks,stages).length}</div>
          <div className="text-[10px] text-emerald-600/70 mt-0.5">{'Concluídos efetivos: '+emEtapaFinalCount}</div>
        </div>

        <div
          onClick={() => onNavigateToFilter('stage', 'stage-12')}
          {...cardColorProps('status-canceled')}
          className="ft-dashboard-color-card ft-theme-panel bg-white border border-slate-300 rounded-xl p-3.5 shadow-xs cursor-pointer hover:border-slate-400 transition"
        >
          <div className="text-xs text-slate-600 font-medium">Cancelados</div>
          <div className="text-xl font-bold text-slate-700 mt-1">{canceladosCount}</div>
          <div className="text-[10px] text-slate-500 mt-0.5">Encerrados</div>
        </div>
      </div></section>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="ft-theme-panel lg:col-span-2 bg-white border border-slate-200 rounded-2xl shadow-xs p-5">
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

        <div className="ft-theme-panel bg-white border border-slate-200 rounded-2xl shadow-xs p-5 flex flex-col justify-between">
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
      </div>

      <div className="ft-theme-panel bg-white border border-slate-200 rounded-2xl shadow-xs p-5 overflow-hidden">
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
                <th className="py-3 px-4 text-center">Pendentes</th>
                <th className="py-3 px-4 text-center">Em Andamento</th>
                <th className="py-3 px-4 text-center">Vencidas</th>
                <th className="py-3 px-4 text-center">Finalizadas</th>
                <th className="py-3 px-4 text-center">Tempo Médio</th>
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
                        stat.vencidas > 0
                          ? 'bg-rose-100 text-rose-800 border border-rose-300 animate-pulse'
                          : 'text-slate-400'
                      }`}
                    >
                      {stat.vencidas}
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
      </div>
    </div>
  );
};
