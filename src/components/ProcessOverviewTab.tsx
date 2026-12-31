import {LiveSla} from './LiveSla';
import React from 'react';
import {ArrowUpRight,CheckCircle,Clock,FileDown,AlertTriangle,UserRoundCheck} from 'lucide-react';
import type {PendingItem,ProcessTask,Stage} from '../types';
import {formatDateTime,type SLACalculation} from '../utils/sla';
import {inspectionDeadlineApplies} from '../utils/processCompletion';
import {validateInspectionPhotoDate,formatBRL} from '../utils/processCalculations';
import {getProcessSummaryFallback,getProcessStatusPresentation} from '../utils/processCustomFieldDeduplication';
import {buildFinancialSummary} from '../utils/financialSummary';
import {canonicalDistratoAllocation} from '../utils/canonicalDistratoAllocation';
import {resolveMaintenanceFinancialAllocation} from '../utils/maintenanceAdminSynchronization';
import {WorkflowParticipantAssignments} from './WorkflowParticipantAssignments';
import {exportCompletenessPendings,EXPORT_COMPLETENESS_PENDING_PREFIX} from '../utils/exportCompletenessPendings';
import {SummaryWindowOrganizer} from './SummaryWindowOrganizer';

type Destination='distrato'|'acordo'|'admin'|'etapas'|'pendencias'|'revisao';
type Props={
 task:ProcessTask;
 userId?:string;
 stages:Stage[];
 now:Date;
 onNavigate:(destination:Destination)=>void;
 onExportFullPDF:()=>void;
 onExportCosts?:()=>void;
 isExportingPdf:boolean;
 sla:SLACalculation;
 isSlaActive:boolean;
 activePendings:PendingItem[];
 reviewPending?:boolean;
 adminPending?:boolean;
 children?:React.ReactNode;
 editAction?:React.ReactNode;
};

const show=(value:string|undefined)=>value?.trim()||'—';
const date=(value?:string)=>value?formatDateTime(value):'—';
const day=(value?:string)=>value&&/^\d{4}-\d{2}-\d{2}$/.test(value)?value.split('-').reverse().join('/'):date(value);
const money=(value?:number)=>typeof value==='number'&&Number.isFinite(value)?formatBRL(value):'—';
const panel='min-w-0 rounded-lg border border-slate-500/40 bg-slate-900/85 p-3 text-slate-100';
const heading='mb-2 text-xs font-bold text-slate-100';
const link='inline-flex items-center gap-1 rounded px-1 py-1 text-xs font-semibold text-emerald-300 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-300';
const detail='rounded-lg border border-slate-500/40 bg-slate-900/85 px-3 py-2 text-slate-100';
const field='block text-[10px] font-semibold uppercase tracking-wide text-slate-300';

export function ProcessOverviewTab({task,userId,stages,now,onNavigate,onExportFullPDF,onExportCosts,isExportingPdf,sla,isSlaActive,activePendings,reviewPending,adminPending,children,editAction}:Props){
 const [copyStatus,setCopyStatus]=React.useState('');
 React.useEffect(()=>setCopyStatus(''),[task.id]);
 const currentStage=stages.find(stage=>stage.id===task.currentStageId);
 const imported=getProcessSummaryFallback(task.customFields,task.customFieldLabels);
 const statusPresentation=getProcessStatusPresentation(currentStage?.name,imported.status);
 const inspection=task.adminCancellationData&&inspectionDeadlineApplies(task,stages)
  ?validateInspectionPhotoDate(task.adminCancellationData.inspectionPhotoDate,now):null;
 const lastMovement=task.history?.slice().sort((a,b)=>Date.parse(b.timestamp)-Date.parse(a.timestamp))[0];
 const agreement=task.agreementData;
 const firstDue=task.category==='Acordo Jurídico'
  ?agreement?.firstDueDate||agreement?.applicantInstallments?.find(row=>row.number===1)?.dueDate||agreement?.applicantInstallments?.[0]?.dueDate
  :task.adminCancellationData?.refundFirstDueDate;
 const finance=buildFinancialSummary(task);
 const canonical=canonicalDistratoAllocation(task);
 const maintenance=canonical?undefined:resolveMaintenanceFinancialAllocation(task);
 const legacy=canonical||maintenance?undefined:finance.importedFinancials;
 const d=task.distratoData;
 const admin=task.adminCancellationData;
 // Não transformar ausência em zero. O resumo usa a distribuição oficial,
 // respeitando a precedência do distrato validado, manutenção e CSV.
 const hasBase=Boolean(canonical||maintenance)||typeof admin?.refundBaseAmount==='number'||typeof d?.totalToReceive==='number'||typeof agreement?.netAmountToReceive==='number';
 const iptu=finance.allocationRows.find(row=>row.number===1)?.amount;
 const costs=finance.allocationRows.find(row=>row.number===2)?.amount;
 const financeValues=[
  {label:task.category==='Acordo Jurídico'?'Valor do acordo / base':'Valor do distrato',value:legacy?legacy.distrato:hasBase?finance.base:undefined,tone:'text-slate-100'},
  {label:'IPTU em aberto',value:legacy?(iptu&&iptu>0?iptu:undefined):canonical||maintenance||typeof d?.outstandingIptuAmount==='number'||(iptu&&iptu>0)?iptu:undefined,tone:'text-amber-200'},
  {label:'Custas',value:legacy?legacy.costs:canonical||maintenance||typeof d?.outstandingSaleCostsAmount==='number'||(costs&&costs>0)?costs:undefined,tone:'text-amber-200'},
  {label:'Retenção',value:!legacy&&(typeof d?.calculatedRetentionAmount==='number'||finance.retained>0)?finance.retained:undefined,tone:'text-slate-100'},
  {label:'Provisionado / restituição',value:legacy?(legacy.provisioned===undefined?undefined:finance.provisioned):hasBase?finance.provisioned:undefined,tone:'text-emerald-300'},
 ];
 const recordedStages=new Set((task.history||[]).map(item=>item.newStageName));
 const completedStageIds=new Set((task.timers||[]).filter(timer=>timer.status==='concluido_no_prazo'||timer.status==='concluido_com_atraso'||timer.status==='concluido_sem_afericao').map(timer=>timer.stageId));
 const stageList=[...stages].sort((a,b)=>a.order-b.order).filter(stage=>stage.id===task.currentStageId||recordedStages.has(stage.name)||(!stage.isCanceled&&!stage.isFinal));
 const stepIndex=stageList.findIndex(stage=>stage.id===task.currentStageId);
 const startIndex=Math.max(0,Math.min(Math.max(0,stageList.length-5),stepIndex-2));
 const steps=stageList.slice(startIndex,startIndex+5);
 const pendings=[...activePendings,...exportCompletenessPendings(task,stages,now)].filter((item,index,all)=>(item.status==='pendente'||item.status==='em_andamento')&&all.findIndex(p=>p.id===item.id)===index);
 const pendingField=(header:string)=>pendings.some(p=>p.id===EXPORT_COMPLETENESS_PENDING_PREFIX+encodeURIComponent(header));
 const pendingClass=(missing:boolean)=>missing?'ft-summary-pending':'';
 const pendingValue=(value:string|undefined,header:string)=>pendingField(header)?'Pendente':show(value);
 const property=[task.quadra||imported.quadra,task.lote||imported.lote].some(Boolean)
  ?[task.quadra||imported.quadra?'QD '+(task.quadra||imported.quadra):'',task.lote||imported.lote?'LT '+(task.lote||imported.lote):''].filter(Boolean).join(' · ')
  :show(imported.property);
 const dateRows=[
  ['Abertura',date(task.openedAt)],
  ['Data de cálculo / processo',day(task.processCalculationDate||task.adminCancellationData?.calculationDate)],
  ['Última movimentação',date(lastMovement?.timestamp)],
  ...(firstDue?[['Pagamento da 1ª parcela',day(firstDue)]]:task.paymentDate?[['Pagamento previsto',day(task.paymentDate)]]:[]),
  ['Previsão de conclusão',date(task.expectedEndAt)],
 ];
 const copySummary=async()=>{
  const lines=[task.category,show(task.clientName||imported.clientName),'ID: '+show(task.clientId||imported.clientId),show(task.loteamento||imported.loteamento)+' · '+property+' · '+show(task.enterprise||imported.enterprise),'Etapa: '+statusPresentation.label,...financeValues.map(item=>item.label+': '+money(item.value)),...dateRows.map(([label,value])=>label+': '+value),'Pendências ativas: '+pendings.length];
  try{await navigator.clipboard.writeText(lines.join('\n'));setCopyStatus('Resumo copiado.');}catch{setCopyStatus('Não foi possível copiar o resumo.');}
 };
 return <section aria-label="Resumo operacional do processo" className="ft-process-compact-overview ft-summary-grid text-slate-100">
  <div className={panel+' ft-summary-identity grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-[1.2fr_1fr_.8fr_auto] xl:items-center'}>
   <div className="col-span-full flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-slate-500/30 pb-1 text-xs"><span><span className={field}>Nome da tarefa</span><strong className="break-words">{show(task.taskName)}</strong></span><span><span className={field}>Identificador do processo</span><strong>{show(task.processNumber)}</strong></span></div>
   <div className="min-w-0"><span className={field}>Titular do contrato · {task.category}</span><strong className="block break-words text-sm"><span className={pendingClass(pendingField('NOME DO CLIENTE'))}>{pendingValue(task.clientName||imported.clientName,'NOME DO CLIENTE')}</span></strong><p className="text-xs text-slate-300">ID: <span className={pendingClass(pendingField('CÓD. CLIENTE'))}>{pendingValue(task.clientId||imported.clientId,'CÓD. CLIENTE')}</span>{task.clientDoc?' · CPF/CNPJ: '+task.clientDoc.replace(/\d(?=(?:\D*\d){2})/g,'*'):''}</p></div>
   <div className="min-w-0 xl:border-l xl:border-slate-500/40 xl:pl-3"><span className={field}>Imóvel</span><strong className="block break-words text-sm"><span className={pendingClass(pendingField('LOTEAMENTO'))}>{pendingValue(task.loteamento||imported.loteamento,'LOTEAMENTO')}</span></strong><p className="break-words text-xs text-slate-300"><span className={pendingClass(pendingField('IDENTIFICADOR'))}>{pendingField('IDENTIFICADOR')?property+' · Pendente':property}</span>{' · '}<span className={pendingClass(pendingField('Obra'))}>{pendingValue(task.enterprise||imported.enterprise,'Obra')}</span></p></div>
   <div className="min-w-0 xl:border-l xl:border-slate-500/40 xl:pl-3"><span className={field}>Etapa atual</span><strong className="block break-words text-sm text-sky-200"><span className={pendingClass(pendingField('STATUS DO PROCESSO'))}>{statusPresentation.label}</span></strong><p className="break-words text-xs text-slate-300">Responsável atual: {show(task.currentAssignee)}{task.department?' · '+task.department:''}</p></div>
   {editAction}
  </div>
  {statusPresentation.conflict&&<p role="alert" className="rounded-md border border-amber-500/50 bg-amber-950/80 px-3 py-2 text-xs text-amber-100"><strong>Divergência no status importado:</strong> {statusPresentation.importedStatus}. A etapa atual permanece como referência.</p>}
  {pendings.length>0&&<div role="status" className="ft-summary-pending-banner flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-500/60 px-3 py-2"><strong className="ft-summary-pending text-xs"><AlertTriangle className="mr-1 inline h-4 w-4"/>{pendings.length} pendência(s) ativa(s) — confira os dados necessários</strong><button type="button" className="ft-summary-pending rounded border border-rose-500 px-2 py-1 text-xs font-bold" onClick={()=>onNavigate('pendencias')}>Abrir pendências</button></div>}
  <SummaryWindowOrganizer key={userId||"anonymous"} userId={userId} panels={{
   cadastro:children,
   financeiro:(<section aria-label="Resumo financeiro" className={panel+' ft-summary-financial grid grid-cols-2 gap-y-3 p-2 sm:grid-cols-3 xl:grid-cols-5'}>
   {financeValues.map(item=><div key={item.label} className="min-w-0 border-l border-slate-500/35 px-3 first:border-l-0"><span className={field}>{item.label}</span><strong className={'mt-1 block break-words text-base font-bold tabular-nums '+(item.value===undefined?'ft-summary-pending':item.tone)}>{item.value===undefined?'Não informado':money(item.value)}</strong></div>)}
   {legacy&&<p className="col-span-full px-3 text-[10px] text-slate-300">Valores importados preservados; traço indica ausência de informação. <button type="button" onClick={()=>onNavigate('admin')} className={link}>Conferir origem</button></p>}
  </section>),
   andamento:(<section className={panel} aria-label="Andamento e prazos">
    <div className="flex items-center justify-between gap-2"><h3 className={heading}>Andamento e prazos</h3><button type="button" onClick={()=>onNavigate('etapas')} className={link}>Etapas <ArrowUpRight className="h-3 w-3"/></button></div>
    {steps.length>0&&<ol className="my-2 flex min-w-0 items-start gap-1" aria-label="Etapas próximas no fluxo configurado">{steps.map(stage=>{
     const active=stage.id===task.currentStageId;
     const recorded=completedStageIds.has(stage.id);
     return <li key={stage.id} className="relative min-w-0 flex-1 text-center" aria-current={active?'step':undefined}>
      <div className="flex items-center"><span className="h-px flex-1 bg-slate-600"/><span className={'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border '+(active?'border-sky-300 bg-sky-800 text-white':recorded?'border-emerald-400 bg-emerald-950 text-emerald-300':'border-slate-600 bg-slate-800 text-slate-400')}>{recorded&&!active?<CheckCircle className="h-3 w-3"/>:<span className="h-1.5 w-1.5 rounded-full bg-current"/>}</span><span className="h-px flex-1 bg-slate-600"/></div>
      <p className={'mt-1 break-words text-[10px] leading-tight '+(active?'font-bold text-sky-200':'text-slate-300')} title={stage.name}>{stage.name}</p>
     </li>;
    })}</ol>}
    <div className="mt-3 flex flex-wrap justify-between gap-1 text-xs text-slate-300"><span>Tempo na etapa: <strong>{isSlaActive?sla.formattedElapsed:'—'}</strong></span><span>Prazo restante: <strong>{isSlaActive?<LiveSla task={task} stages={stages}>{sla.formattedRemaining}</LiveSla>:'Não aplicável'}</strong></span></div>
    {isSlaActive&&<div role="progressbar" aria-label="SLA da etapa" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.max(0,Math.min(100,sla.progressPercent))} className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-700"><div className={'h-full rounded-full '+(sla.isOverdue?'bg-rose-400':'bg-emerald-400')} style={{width:Math.max(0,Math.min(100,sla.progressPercent))+'%'}}/></div>}
   </section>),
   datas:(<section className={panel} aria-label="Datas importantes"><h3 className={heading}>Datas importantes</h3><dl className="space-y-1.5">{dateRows.map(([label,value])=><div key={label} className="flex flex-wrap items-baseline justify-between gap-x-2 text-xs"><dt className="text-slate-300">{label}</dt><dd className="text-right font-semibold tabular-nums">{value}</dd></div>)}</dl></section>),
   pendencias:(<section className={panel} aria-label="Pendências e alertas">
    <div className="flex items-center justify-between gap-2"><h3 className={heading}>Pendências e alertas</h3><button type="button" onClick={()=>onNavigate('pendencias')} className={link}>Ver todas ({pendings.length}) <ArrowUpRight className="h-3 w-3"/></button></div>
    {pendings.length?<ul className="space-y-1">{pendings.slice(0,6).map(item=><li key={item.id} className="flex items-start gap-2 rounded border border-rose-500/40 bg-rose-950/35 px-2 py-1.5 text-xs ft-summary-pending"><AlertTriangle className="mt-0.5 h-3 w-3 shrink-0"/><span className="break-words">{item.description}</span></li>)}</ul>:<p className="text-xs text-slate-300">Nenhuma pendência ativa registrada.</p>}
    {pendings.length>6&&<p className="mt-1 text-[11px] text-slate-300">+ {pendings.length-6} na aba Pendências</p>}
    {inspection?.isExpired&&<button type="button" onClick={()=>onNavigate('admin')} className="mt-2 text-left text-xs font-semibold text-rose-200 underline">Vistoria vencida ({inspection.daysSincePhoto} dias desde a foto). Conferir vistoria.</button>}
   </section>),
   conferencias:(<section className={panel} aria-label="Conferências essenciais">
    <h3 className={heading}>Conferências essenciais</h3>
    <div className="space-y-1">
     {adminPending!==undefined&&<button type="button" onClick={()=>onNavigate('admin')} className="flex w-full items-center justify-between gap-2 border-b border-slate-500/30 py-1 text-left text-xs"><span>Dados administrativos</span><span className={adminPending?'ft-summary-pending':'text-emerald-300'}>{adminPending?'A verificar':'Registrados'}</span></button>}
     {reviewPending!==undefined&&<button type="button" onClick={()=>onNavigate('revisao')} className="flex w-full items-center justify-between gap-2 border-b border-slate-500/30 py-1 text-left text-xs"><span>Revisão e documentos</span><span className={reviewPending?'ft-summary-pending':'text-emerald-300'}>{reviewPending?'A verificar':'Sem alerta ativo'}</span></button>}
     {inspection&&!inspection.isExpired&&<button type="button" onClick={()=>onNavigate('admin')} className="flex w-full items-center justify-between gap-2 border-b border-slate-500/30 py-1 text-left text-xs"><span>Vistoria</span><span className="text-emerald-300">{inspection.daysRemaining} dias restantes</span></button>}
     <button type="button" onClick={()=>onNavigate(task.category==='Acordo Jurídico'?'acordo':'distrato')} className="flex w-full items-center justify-between gap-2 py-1 text-left text-xs"><span>Dados financeiros</span><span className="text-slate-300">Conferir origem <ArrowUpRight className="inline h-3 w-3"/></span></button>
    </div>
   </section>),
   observacoes:(task.description?.trim()||task.notes?.trim()||lastMovement?.reason)?(<section className={detail} aria-label="Descrição e instruções / observações"><h3 className="text-xs font-semibold">Descrição e instruções / observações</h3><div className="mt-2 space-y-2 text-xs leading-relaxed"><p className="whitespace-pre-wrap">{task.description}</p>{task.notes&&<p className="whitespace-pre-wrap">{task.notes}</p>}{lastMovement?.reason&&<p className="whitespace-pre-wrap">Última movimentação: {lastMovement.reason}</p>}</div></section>):null,
   equipe:(<section className={detail} aria-label="Responsáveis por função e equipe"><h3 className="text-xs font-semibold"><UserRoundCheck className="mr-1 inline h-4 w-4"/>Responsáveis por função e equipe</h3><div className="mt-2"><WorkflowParticipantAssignments task={task}/></div></section>),
  }}/>
  <footer className="ft-summary-actions flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-500/40 bg-slate-950 px-3 py-2 text-xs text-slate-300">
   <span><Clock className="mr-1 inline h-3 w-3"/>{copyStatus||'Resumo do processo'}</span>
   <div className="flex flex-wrap items-center gap-2"><span role="status" className="sr-only">{copyStatus}</span><button type="button" onClick={()=>void copySummary()} className="rounded border border-slate-500 px-2 py-1.5 font-semibold text-slate-100">Copiar resumo</button>{onExportCosts&&<button type="button" onClick={onExportCosts} className="rounded border border-slate-500 px-2 py-1.5 font-semibold text-slate-100">Baixa de custas</button>}<button type="button" disabled={isExportingPdf} onClick={onExportFullPDF} className="inline-flex items-center gap-1 rounded border border-emerald-400 bg-emerald-800 px-3 py-1.5 font-semibold text-white disabled:opacity-50"><FileDown className="h-3.5 w-3.5"/>{isExportingPdf?'Gerando PDF…':'Gerar relatório'}</button></div>
  </footer>
 </section>;
}
