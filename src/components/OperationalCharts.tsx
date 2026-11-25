import React,{useState} from 'react';
import type {buildReportOperationalMetrics} from '../utils/reportOperationalMetrics';
import {formatReportElapsed} from '../utils/reportOperationalMetrics';

type Metrics=ReturnType<typeof buildReportOperationalMetrics>;
const COLORS={cyan:'#22d3ee',violet:'#a78bfa',green:'#34d399',amber:'#fbbf24',rose:'#fb7185',blue:'#60a5fa',muted:'#64748b'};
const priorityColors:Record<string,string>={urgente:COLORS.rose,alta:COLORS.amber,normal:COLORS.blue,baixa:COLORS.green};
type ChartMode='volume'|'tempo';
export function OperationalCharts({metrics,onOpenTask}: {metrics:Metrics;onOpenTask?:(task:Metrics['priorityProcessRows'][number]['task'])=>void}){
 const [mode,setMode]=useState<ChartMode>('volume');
 const [selectedPriority,setSelectedPriority]=useState<string|null>(null);
 const stages=(mode==='volume'?metrics.activeStageRows:metrics.stageRows)
  .filter(row=>mode==='volume'?row.current>0:'averageMs' in row&&row.averageMs!==null).slice(0,8);
 const largest=Math.max(1,...stages.map(row=>mode==='volume'?row.current:row.averageMs||0));
 const priorities=metrics.priorityRows.filter(([,count])=>count>0);
 const priorityTotal=priorities.reduce((sum,[,count])=>sum+count,0);
 const selectedLevel=priorities.some(([name])=>name===selectedPriority)
  ?selectedPriority:priorities[0]?.[0]||null;
 const selectedProcesses=metrics.priorityProcessRows.filter(row=>row.priority===selectedLevel);
 const cyclePriority=()=>{
  if(!priorities.length)return;
  const index=priorities.findIndex(([value])=>value===selectedLevel);
  setSelectedPriority(priorities[(index+1)%priorities.length][0]);
 };
 let cumulative=0;
 const stops=priorities.map(([priority,count])=>{
  const start=cumulative;
  cumulative+=count/Math.max(1,priorityTotal)*100;
  return `${priorityColors[priority]||COLORS.violet} ${start.toFixed(3)}% ${cumulative.toFixed(3)}%`;
 });
 const pass=metrics.withinSla;
 const delayed=Math.max(0,metrics.measuredSla-pass);
 return <section aria-label="Gráficos de controle operacional" className="space-y-4">
  <div className="flex flex-wrap items-start justify-between gap-3">
   <div>
    <h3 className="text-base font-extrabold text-slate-950">Gráficos de Controle</h3>
    <p className="text-xs text-slate-700">Distribuições e tempos reais dos processos no período selecionado.</p>
   </div>
   <div className="flex gap-1 rounded-xl border border-slate-300 bg-slate-100 p-1" role="group" aria-label="Métrica do gráfico de etapas">
    <button type="button" aria-pressed={mode==='volume'} onClick={()=>setMode('volume')}
     className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${mode==='volume'?'bg-indigo-700 text-white':'text-slate-800 hover:bg-white'}`}>Volume</button>
    <button type="button" aria-pressed={mode==='tempo'} onClick={()=>setMode('tempo')}
     className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${mode==='tempo'?'bg-indigo-700 text-white':'text-slate-800 hover:bg-white'}`}>Tempo médio</button>
   </div>
  </div>
  <div className="grid gap-4 xl:grid-cols-2">
   <div className="min-w-0 rounded-xl border border-cyan-300 bg-slate-950 p-4 text-white shadow-lg">
    <h4 className="text-sm font-extrabold text-white">Etapas · {mode==='volume'?'processos atuais':'tempo médio de passagens'}</h4>
    <p className="mb-4 mt-1 text-[11px] text-slate-300">{mode==='tempo'?'Somente etapas encerradas com início e fim válidos':'Somente processos em andamento · sem finalizados, concluídos ou arquivados'}</p>
    <div className="space-y-3" role="img" aria-label={mode==='volume'?'Gráfico de barras de processos por etapa':'Gráfico de barras de tempo médio por etapa'}>
     {stages.map(row=>{
      const value=mode==='volume'?row.current:row.averageMs||0;
      const width=value/largest*100;
      return <div key={row.id} className="space-y-1" title={`${row.name}: ${mode==='volume'?row.current+' processos':formatReportElapsed(row.averageMs)}`}>
       <div className="flex items-center justify-between gap-3 text-xs"><span className="min-w-0 break-words font-semibold text-slate-100">{row.name}</span>
        <span className="shrink-0 font-mono font-bold text-cyan-200">{mode==='volume'?row.current:formatReportElapsed(row.averageMs)}</span></div>
       <div className="h-3 overflow-hidden rounded-full bg-slate-700">
        <div className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-indigo-400 transition-[width] duration-300" style={{width:`${width}%`}}/>
       </div>
      </div>;
     })}
     {!stages.length&&<p className="rounded-lg border border-slate-600 px-3 py-6 text-center text-sm text-slate-300">Sem registros para este gráfico.</p>}
    </div>
   </div>
   <div className="min-w-0 self-start rounded-xl border border-indigo-300 bg-slate-950 p-4 text-white shadow-lg">
    <h4 className="text-sm font-extrabold text-white">Distribuição por prioridade</h4>
    <p className="mt-1 text-[11px] text-slate-300">Somente etapas anteriores à aprovação · classificação automática atualizada pelos prazos. Clique em uma prioridade para ver os processos.</p>
    <div className="mt-3 grid grid-cols-1 items-center gap-3 sm:grid-cols-[auto_minmax(0,1fr)]">
     <button type="button" onClick={cyclePriority} disabled={!priorityTotal}
      aria-label={priorityTotal?`Alternar prioridade no gráfico de rosca com ${priorityTotal} processos por prioridade`:'Gráfico de rosca sem registros'}
      title="Clique para alternar entre prioridades"
      className="mx-auto flex h-32 w-32 shrink-0 items-center justify-center rounded-full transition hover:brightness-110 disabled:cursor-default disabled:hover:brightness-100"
      style={{background:priorityTotal?`conic-gradient(${stops.join(',')})`:'conic-gradient(#475569 0% 100%)'}}>
      <span role="img" aria-label={priorityTotal?`Gráfico de rosca com ${priorityTotal} processos por prioridade`:'Gráfico de rosca sem registros'}
       className="flex h-[90px] w-[90px] flex-col items-center justify-center rounded-full bg-slate-950 text-white">
       <strong className="text-2xl font-extrabold">{priorityTotal}</strong>
       <span className="text-[10px] text-slate-300">pré-aprovação</span>
      </span>
     </button>
     <div className="grid min-w-0 grid-cols-1 gap-1.5">
      {priorities.map(([priority,count])=><button key={priority} type="button"
       data-priority-level={priority} aria-pressed={priority===selectedLevel} onClick={()=>setSelectedPriority(priority)}
       className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left text-xs transition ${priority===selectedLevel?'border-indigo-300 bg-indigo-900/80':'border-slate-700 bg-slate-900 hover:border-indigo-400 hover:bg-slate-800'}`}>
       <span className="flex items-center gap-2 font-semibold text-slate-100"><span className="h-3 w-3 shrink-0 rounded-sm" style={{backgroundColor:priorityColors[priority]||COLORS.violet}}/>{priority.toLocaleUpperCase('pt-BR')}</span>
       <strong className="shrink-0 font-mono text-white">{count} · {Math.round(count/priorityTotal*100)}%</strong>
      </button>)}
      {!priorityTotal&&<p className="text-xs text-slate-300">Nenhum processo em etapa anterior à aprovação no período.</p>}
     </div>
    </div>
    {selectedLevel&&<div className="mt-3 rounded-lg border border-slate-700 bg-slate-900/70 p-2.5">
     <div className="mb-2 flex items-center justify-between gap-2">
      <h5 className="text-xs font-extrabold text-white">{selectedLevel.toLocaleUpperCase('pt-BR')} · {selectedProcesses.length} processo(s)</h5>
      <span className="text-[10px] text-slate-300">Clique para abrir</span>
     </div>
     <div className="max-h-52 space-y-1 overflow-y-auto pr-1" aria-label={`Processos com prioridade ${selectedLevel}`}>
      {selectedProcesses.map(({task,stageName,reason})=><button key={task.id} type="button"
        onClick={()=>onOpenTask?.(task)} disabled={!onOpenTask}
        title={reason}
        className="flex w-full items-start justify-between gap-3 rounded-md border border-slate-700 bg-slate-950 p-2 text-left text-xs transition hover:border-cyan-400 hover:bg-slate-800 disabled:cursor-default">
        <span className="min-w-0">
         <strong className="block truncate text-cyan-200">{task.processNumber}</strong>
         <span className="block truncate text-slate-100">{task.clientName||task.taskName||'Cliente não informado'}</span>
         <span className="block truncate text-[10px] text-slate-400">{stageName} · {task.currentAssignee||'Sem responsável'}</span>
        </span>
        <span aria-hidden="true" className="shrink-0 text-cyan-300">›</span>
       </button>)}
     </div>
    </div>}
   </div>
   <div className="rounded-xl border border-emerald-300 bg-slate-950 p-4 text-white xl:col-span-2">
    <h4 className="text-sm font-extrabold text-white">Cumprimento de SLA nas passagens aferidas</h4>
    <p className="mt-1 text-[11px] text-slate-300">Somente etapas com SLA aplicável e encerramento aferido; etapas pausadas/sem aferição não são consideradas atraso.</p>
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs font-semibold">
     <span className="text-emerald-300">Dentro do prazo: {pass}</span>
     <span className="text-rose-300">Com atraso: {delayed}</span>
    </div>
    {metrics.measuredSla>0?<div role="img" aria-label={`SLA: ${pass} passagens dentro do prazo e ${delayed} com atraso`}
      className="mt-2 flex h-5 overflow-hidden rounded-full bg-slate-700">
     <div className="bg-emerald-400 transition-[width] duration-300" style={{width:`${pass/metrics.measuredSla*100}%`}}/>
     <div className="bg-rose-400 transition-[width] duration-300" style={{width:`${delayed/metrics.measuredSla*100}%`}}/>
    </div>:<p className="mt-3 rounded-lg border border-slate-600 p-3 text-xs text-slate-300">Sem passagens com aferição de SLA.</p>}
   </div>
  </div>
  <p className="text-xs text-slate-700">Cores: <strong className="text-emerald-700">verde</strong> = dentro do prazo; <strong className="text-rose-700">coral</strong> = atraso/urgência; <strong className="text-amber-800">âmbar</strong> = atenção; <strong className="text-cyan-800">ciano</strong> = volume/atividade; <strong className="text-indigo-800">índigo</strong> = análise. Rótulos e números acompanham as cores para acessibilidade.</p>
 </section>;
}
