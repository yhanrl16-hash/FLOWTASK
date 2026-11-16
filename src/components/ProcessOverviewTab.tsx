import React from 'react';
import {AlertTriangle,ArrowUpRight,Calculator,Camera,FileDown,FileText,History,UserRoundCheck} from 'lucide-react';
import type {ProcessTask,Stage} from '../types';
import {formatDateTime} from '../utils/sla';
import {inspectionDeadlineApplies} from '../utils/processCompletion';
import {validateInspectionPhotoDate} from '../utils/processCalculations';
import {getProcessSummaryFallback,normalizeProcessFieldLabel} from '../utils/processCustomFieldDeduplication';
import {WorkflowParticipantAssignments} from './WorkflowParticipantAssignments';

type Destination='distrato'|'acordo'|'admin'|'etapas';
type Props={
 task:ProcessTask;
 stages:Stage[];
 now:Date;
 onNavigate:(destination:Destination)=>void;
 onExportFullPDF:()=>void;
 onExportCosts?:()=>void;
 isExportingPdf:boolean;
};

const show=(value:string|undefined)=>value?.trim()||'Não informado';
export function ProcessOverviewTab({task,stages,now,onNavigate,onExportFullPDF,onExportCosts,isExportingPdf}:Props){
 const currentStage=stages.find(stage=>stage.id===task.currentStageId);
 const importedStatus=getProcessSummaryFallback(task.customFields,task.customFieldLabels).status;
 const statusConflict=Boolean(currentStage?.name&&importedStatus&&normalizeProcessFieldLabel(currentStage.name)!==normalizeProcessFieldLabel(importedStatus));
 const inspection=task.adminCancellationData&&inspectionDeadlineApplies(task,stages)
  ?validateInspectionPhotoDate(task.adminCancellationData.inspectionPhotoDate,now):null;
 const lastMovement=task.history?.slice().sort((a,b)=>Date.parse(b.timestamp)-Date.parse(a.timestamp))[0];
 const tiles=[
  {label:'Etapa atual',value:currentStage?.name||importedStatus||'Não informada',style:'border-sky-300 bg-sky-50 text-sky-950'},
  {label:'Prioridade',value:task.priority,style:task.priority==='urgente'
    ?'border-rose-400 bg-rose-100 text-rose-950':task.priority==='alta'
    ?'border-orange-300 bg-orange-50 text-orange-950':task.priority==='normal'
    ?'border-amber-300 bg-amber-50 text-amber-950':'border-emerald-300 bg-emerald-50 text-emerald-950'},
  {label:'Responsável atual',value:show(task.currentAssignee),style:'border-indigo-300 bg-indigo-50 text-indigo-950'},
  {label:'Abertura',value:task.openedAt?formatDateTime(task.openedAt):'Não informada',style:'border-slate-300 bg-slate-100 text-slate-950'},
  {label:'Previsão de conclusão',value:task.expectedEndAt?formatDateTime(task.expectedEndAt):'Não informada',style:'border-violet-300 bg-violet-50 text-violet-950'},
  {label:'Departamento',value:show(task.department),style:'border-teal-300 bg-teal-50 text-teal-950'}
 ];
 return <section aria-label="Resumo operacional do processo" className="space-y-4">
  <div className="rounded-xl border border-indigo-300/50 bg-gradient-to-r from-slate-950 to-indigo-950 p-4 text-white">
   <h3 className="text-base font-bold">Visão geral do processo</h3>
   <p className="mt-1 text-xs text-indigo-100">Identificação do cliente e do imóvel, acompanhamento, prazos, pendências e encaminhamentos reunidos nesta aba.</p>
  </div>
  {statusConflict&&<div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950"><strong>Divergência no status importado.</strong> A etapa atual do FLOWTASK é <strong>{currentStage?.name}</strong>, enquanto o dado importado informa <strong>{importedStatus}</strong>. A etapa do processo permanece como referência operacional.</div>}
  <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
   {tiles.map(tile=><div key={tile.label} className={'rounded-xl border p-3 shadow-sm '+tile.style}>
    <span className="block text-[11px] font-bold uppercase tracking-wide opacity-80">{tile.label}</span>
    <strong className="mt-1 block break-words text-sm">{tile.value}</strong>
   </div>)}
  </div>
  {inspection&&<div role="alert" className={'flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-xs '+(inspection.isExpired?'border-rose-400 bg-rose-50 text-rose-950':'border-emerald-300 bg-emerald-50 text-emerald-950')}>
   <span className="flex items-center gap-2 font-semibold"><AlertTriangle className="h-4 w-4 shrink-0"/>{inspection.isExpired
    ?'Vistoria vencida: '+inspection.daysSincePhoto+' dias desde a foto. Exige nova conferência.'
    :'Vistoria dentro do prazo: '+inspection.daysRemaining+' dias restantes.'}</span>
   <button type="button" onClick={()=>onNavigate('admin')} className="font-bold underline underline-offset-2">Conferir vistoria <ArrowUpRight className="inline h-3 w-3"/></button>
  </div>}
  <div className="grid gap-3 md:grid-cols-2">
   <section className="rounded-xl border border-slate-200 bg-white p-4">
    <h4 className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-900"><FileText className="h-4 w-4 text-indigo-700"/> Descrição e instruções</h4>
    <p className="whitespace-pre-wrap text-xs leading-5 text-slate-800">{show(task.description)}</p>
    {task.notes?.trim()&&<div className="mt-3 border-t border-slate-200 pt-3"><strong className="text-xs text-slate-700">Observações operacionais</strong><p className="mt-1 whitespace-pre-wrap text-xs text-slate-700">{task.notes}</p></div>}
   </section>
   <section className="rounded-xl border border-slate-200 bg-white p-4">
    <h4 className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-900"><History className="h-4 w-4 text-indigo-700"/> Última movimentação</h4>
    {lastMovement?<div className="space-y-1 text-xs text-slate-700">
     <p className="font-semibold text-slate-900">{lastMovement.newStageName||'Movimentação registrada'}</p>
     <p>{formatDateTime(lastMovement.timestamp)} · {lastMovement.user||'Responsável não informado'}</p>
     {lastMovement.reason&&<p className="line-clamp-2 whitespace-pre-wrap">{lastMovement.reason}</p>}
    </div>:<p className="text-xs text-slate-500">Nenhuma movimentação registrada.</p>}
    <button type="button" onClick={()=>onNavigate('etapas')} className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-indigo-700 underline">Abrir etapas, timers e histórico <ArrowUpRight className="h-3 w-3"/></button>
   </section>
  </div>
  <details className="rounded-xl border border-slate-200 bg-white p-3">
   <summary className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-800"><UserRoundCheck className="h-4 w-4 text-indigo-700"/> Responsáveis por função e equipe</summary>
   <div className="mt-3"><WorkflowParticipantAssignments task={task}/></div>
  </details>
  <section className="space-y-2 rounded-xl border border-indigo-200 bg-white p-4" aria-label="Atalhos para as abas especializadas">
   <h4 className="text-sm font-bold text-slate-900">Acessar detalhes</h4>
   <div className="flex flex-wrap gap-2">
    <button type="button" onClick={()=>onNavigate(task.category==='Acordo Jurídico'?'acordo':'distrato')} className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 px-3 py-2 text-xs font-bold text-indigo-800"><Calculator className="h-4 w-4"/> {task.category==='Acordo Jurídico'?'Acordo jurídico':'Distrato'}</button>
    {(task.category!=='Acordo Jurídico'||task.adminCancellationData)&&<button type="button" onClick={()=>onNavigate('admin')} className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 px-3 py-2 text-xs font-bold text-indigo-800"><Camera className="h-4 w-4"/> Cancelamento ADM</button>}
   </div>
   <div className="flex flex-wrap gap-2 border-t border-slate-200 pt-3">
    <button type="button" disabled={isExportingPdf} onClick={onExportFullPDF} className="inline-flex items-center gap-1 rounded-lg bg-indigo-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"><FileDown className="h-4 w-4"/>{isExportingPdf?'Gerando PDF…':'Baixar relatório completo'}</button>
    {onExportCosts&&<button type="button" onClick={onExportCosts} className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 px-3 py-2 text-xs font-bold text-emerald-800"><FileDown className="h-4 w-4"/> Formulário de baixa de custas</button>}
   </div>
  </section>
 </section>;
}
