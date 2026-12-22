import {COMMISSION_SALE_CANCELLATION_OBSERVATION} from './commissionSaleCancellationObservation';
import {isOutOfScopeClientBlockPending} from '../services/clientBlocks';
import {atFinancialProgramming,isFinancialProgrammingStage} from './exportStagePolicy';
import {isArchiveFinanceStage} from './archiveStageCatalog';
import {effectiveApprovalTime} from './approvalEffectiveTime';
import {approvalNavigationBucket} from './approvalNavigation';
import {confirmedFinalizationComment} from './capysFinalizationComment';
import {officialCommentDestination} from './judicialReviewChecklist';
import {isPaymentSchedulingStage} from './paymentStageHandoff';
import {processPaymentSources,paymentSourceRegistration} from './processPaymentSources';
import {hasRegisteredPaymentData} from './paymentEntries';
import {addWorkingMs} from './slaWorkSchedule';
import {synchronizeApprovalForwardingPending,visibleApprovalForwardingPending,APPROVAL_FORWARDING_PENDING_ID} from './approvalForwardingPending';
import {appendStageTransitionComment} from './stageTransitionComment';
import {missingUnilateralFinancialRequirements,synchronizeUnilateralFinancialPendings,FINANCIAL_PENDING_PREFIX,isFormalFinalStage} from './unilateralFinancialFinalization';
import type {ProcessTask,Stage,PendingItem,User} from '../types';
import {isStageAfterApproval,isTaskCanceled,isTaskApproved,isTaskSlaExempt,SLA_MS} from './sla';
import {missingProcessFolderPath,requiresProcessFolderPath,synchronizeFolderPathPending,PROCESS_FOLDER_PATH_PENDING_ID} from './processFolderPathPending';
import {isRoutedTo,hasActualArchiveRecord} from './myPendingTasks';

export const JUDICIAL_PAYMENT_CATEGORY_ID='post-approval:judicial-payment-category-0829';
export const JUDICIAL_PAYMENT_CATEGORY='DEVOLUÇOES VENDAS-PGTO CLIENTE 0829';
export const JUDICIAL_PAYMENT_CATEGORY_LABEL='Conferir a categoria do processo de pagamento já lançado: '+JUDICIAL_PAYMENT_CATEGORY+'; inserir novo comentário com o Comentário Oficial do Processo.';
export function ensureJudicialPaymentCategoryPending(task:ProcessTask,at:string):ProcessTask{
 if(task.category!=='Acordo Jurídico'||task.isArchived||hasActualArchiveRecord(task))return task;
 const old=(task.pendings||[]).find(p=>p.id===JUDICIAL_PAYMENT_CATEGORY_ID);
 if(old)return task;
 return {...task,pendings:[...(task.pendings||[]),{id:JUDICIAL_PAYMENT_CATEGORY_ID,description:JUDICIAL_PAYMENT_CATEGORY_LABEL,assignee:task.currentAssignee||'A definir',createdAt:at,deadline:'',status:'pendente',stageId:task.currentStageId}]};
}
export const STATUS52_ID='post-approval:collection-status-52';
export const CAPYS_ID='post-approval:capys-responsible-comment';
export const STATUS52_LABEL='Incluir Status de Cobrança — Cód. 52 — SPE CANCELADA UNILATERAL';
export const CAPYS_LABEL='Confirmar comentário no CAPYS direcionado à pessoa responsável';
export const finalCommentDestinationLabel=(task:Pick<ProcessTask,'category'>)=>task.category==='Acordo Jurídico'?'Registrar comentário de cancelamento na venda, na categoria Cancelamento':`Confirmar comentário no ${officialCommentDestination(task.category)} direcionado à pessoa responsável`;
const norm=(v:string)=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
export const isStatus52=(p:PendingItem)=>p.id===STATUS52_ID||(/\b52\b/.test(p.description||'')&&norm(p.description||'').includes('SPE CANCELADA UNILATERAL'));
const done=(p:PendingItem)=>p.status==='concluida'&&Boolean(p.completedAt&&Number.isFinite(Date.parse(p.completedAt)));
export const status52Done=(t:ProcessTask)=>(t.pendings||[]).some(p=>isStatus52(p)&&done(p));
export const capysDone=(t:ProcessTask)=>confirmedFinalizationComment(t);
export function missingArchiveRequirements(task:ProcessTask){
 return [...missingUnilateralFinancialRequirements(task),...paymentSchedulingRequirements(task).filter(r=>!r.done).map(r=>r.label),!status52Done(task)?STATUS52_LABEL:'',!capysDone(task)?finalCommentDestinationLabel(task):'',missingProcessFolderPath(task)?'Informar o caminho da pasta / diretório do processo':''].filter(Boolean);
}
export function assertArchiveRequirements(task:ProcessTask){
 const missing=missingArchiveRequirements(task);
 if(missing.length)throw Error('Arquivo bloqueado: '+missing.join('; '));
}
export function afterApproval(task:ProcessTask,stages:readonly Stage[]){
 return !isTaskCanceled(task.currentStageId,[...stages])&&(isStageAfterApproval(task.currentStageId,[...stages])||isTaskApproved(task,[...stages])||Boolean(task.approvalEffectiveRegistration?.approvedAt));
}
export function requiresArchiveRecall(task:ProcessTask,stages:readonly Stage[]){
 const stage=stages.find(s=>s.id===task.currentStageId);
 return !isTaskCanceled(task.currentStageId,[...stages])&&!/^(?:processo )?cancelad[oa]s?$/i.test(stage?.name.trim()||'')&&hasActualArchiveRecord(task)&&missingArchiveRequirements(task).length>0;
}
export const COMMISSION_SALE_PENDING_ID='post-approval:commission-sale-cancellation';
/** Vale para aprovações registradas a partir desta data: o histórico já aprovado não recebe pendência retroativa. */
export const COMMISSION_SALE_PENDING_SINCE='2026-12-22T00:00:00-03:00';
/** Aprovação efetiva: registro manual de data/hora ou, na ausência dele, a última decisão "aprovado". */
function approvalRegisteredAt(task:ProcessTask):string{
 const manual=task.approvalEffectiveRegistration;
 if(manual)return manual.registeredAt||manual.approvedAt;
 const latest=(task.approvals||[]).reduce<ProcessTask['approvals'][number]|undefined>((best,item)=>!best||(Date.parse(item.decidedAt)||0)>(Date.parse(best.decidedAt)||0)?item:best,undefined);
 return latest?.decision==='aprovado'?latest.decidedAt:'';
}
/** Uma única pendência por processo. Existindo em qualquer situação (inclusive concluída), não é recriada. */
export function ensureCommissionSalePending(task:ProcessTask,at:string):ProcessTask{
 if((task.pendings||[]).some(p=>p.id===COMMISSION_SALE_PENDING_ID))return task;
 if(!(Date.parse(approvalRegisteredAt(task))>=Date.parse(COMMISSION_SALE_PENDING_SINCE)))return task;
 return {...task,pendings:[...(task.pendings||[]),{id:COMMISSION_SALE_PENDING_ID,description:COMMISSION_SALE_CANCELLATION_OBSERVATION,assignee:task.currentAssignee||'A definir',createdAt:at,deadline:'',status:'pendente',stageId:task.currentStageId}]};
}
export function ensurePostApprovalPendings(task:ProcessTask,at:string):ProcessTask{
 let next=ensureCommissionSalePending(ensureJudicialPaymentCategoryPending(task,at),at);
 const add=(id:string,description:string,match:(p:PendingItem)=>boolean,complete:boolean)=>{
  if(complete)return;
  const old=(next.pendings||[]).find(match);
  if(old&&['pendente','em_andamento'].includes(old.status))return;
  const entry:PendingItem={...old,id:old?.id||id,description,assignee:next.currentAssignee||'A definir',createdAt:old?.createdAt||at,deadline:old?.deadline||'',status:'pendente',stageId:next.currentStageId,completedAt:undefined};
  next={...next,pendings:[...(next.pendings||[]).filter(p=>p.id!==entry.id),entry]};
 };
 add(STATUS52_ID,STATUS52_LABEL,isStatus52,status52Done(next));
 add(CAPYS_ID,finalCommentDestinationLabel(next),p=>p.id===CAPYS_ID,capysDone(next));
 if(next.category==='Acordo Jurídico'&&(next.pendings||[]).some(p=>p.id===CAPYS_ID&&!done(p)&&p.description!==finalCommentDestinationLabel(next)))next={...next,pendings:next.pendings.map(p=>p.id===CAPYS_ID&&!done(p)?{...p,description:finalCommentDestinationLabel(next)}:p)};
 // Materialize the existing canonical path pending even when already fulfilled.
 if(requiresProcessFolderPath(next)&&!(next.pendings||[]).some(p=>p.id===PROCESS_FOLDER_PATH_PENDING_ID)){
  next={...next,pendings:[...(next.pendings||[]),{id:PROCESS_FOLDER_PATH_PENDING_ID,description:'Informar o caminho da pasta / diretório do processo',assignee:next.currentAssignee||'A definir',createdAt:at,deadline:'',status:'pendente',stageId:next.currentStageId}]};
 }
 return synchronizeUnilateralFinancialPendings(synchronizeFolderPathPending(next,at),at);
}
export function explicitlyInArchive(task:ProcessTask,stages:readonly Stage[]){
 const stage=stages.find(s=>s.id===task.currentStageId);
 return Boolean(hasActualArchiveRecord(task)||isArchiveStage(stage));
}
export function finalizedStage(stages:readonly Stage[]){
 return stages.find(s=>s.sidebarGroups?.includes('completed')&&!s.sidebarGroups.includes('archive')&&!s.isCanceled&&!s.isApprovalStage)||
 stages.find(s=>s.sidebarGroup==='completed'&&!s.sidebarGroups?.includes('archive')&&!s.isCanceled&&!s.isApprovalStage)||
 stages.find(s=>s.isFinal&&!s.isCanceled&&!s.isApprovalStage&&!s.sidebarGroups?.includes('archive')&&s.sidebarGroup!=='archive');
}
/** A associação a uma guia é visual; não torna Finalizados uma remessa. */
export const isArchiveStage=(stage:Stage|undefined)=>Boolean(isArchiveFinanceStage(stage)||stage&&/^(?:arquivo(?: geral)?|arquivado[s]?|encaminhad[oa]s? (?:ao|para o) arquivo(?: geral)?)$/i.test(stage.name.trim()));
export const isPaymentCompletionStage=(stage:Stage|undefined)=>Boolean(stage&&/^(?:pagamento realizado|pagamento conclu[ií]do|pagamento confirmado|pagamento efetuado|pagamento liquidado)$/i.test(stage.name.trim()));
export type StageReviewMode='pre'|'correction'|'approval'|'operational'|'payment'|'settlement'|'final'|'inactive';
export function stageReviewMode(task:ProcessTask,stages:readonly Stage[]):StageReviewMode{
 const stage=stages.find(s=>s.id===task.currentStageId);
 if(!stage||isTaskCanceled(task.currentStageId,[...stages])||/^(?:processo )?cancelad[oa]s?$/i.test(stage.name.trim()))return 'inactive';
 if(hasActualArchiveRecord(task))return missingArchiveRequirements(task).length?'final':'inactive';
 if(isArchiveStage(stage))return 'final';
 // A função da etapa tem precedência sobre grupos de navegação compartilhados.
 if(isPaymentCompletionStage(stage)||/(?:pagamento em andamento|em pagamento|execu[cç][aã]o do pagamento)/i.test(stage.name))return 'settlement';
 if(isFinancialProgrammingStage(stage)||isPaymentSchedulingStage(stage))return 'payment';
 if(isFormalFinalStage(stage))return 'final';
 if(afterApproval(task,stages))return 'operational';
 if(stage.isApprovalStage||/aprova[çc][aã]o/i.test(stage.name))return 'approval';
 if(/corre[çc][aã]o|corrig|reprovad/i.test(stage.name))return 'correction';
 if(stage.isInitial||/confer[eê]ncia|revis[aã]o|an[aá]lise|triagem|cadastro/i.test(stage.name))return 'pre';
 return 'operational';
}
export const PAYMENT_SCHEDULING_PENDING_PREFIX='post-approval:payment-data:';
export function paymentSchedulingRequirements(task:ProcessTask){
 let rows:ReturnType<typeof processPaymentSources>;
 try{rows=processPaymentSources(task);}catch{return [{id:PAYMENT_SCHEDULING_PENDING_PREFIX+'source',label:'Conferir lançamentos e valores de origem do pagamento',done:false,amountCents:0}];}
 const entries=(task.paymentEntries||[]).filter(p=>p.status!=='cancelado');
 const valid=hasRegisteredPaymentData;
 const result=rows.map(row=>{
  const {done}=paymentSourceRegistration(row,task.paymentEntries||[]);
  return {id:PAYMENT_SCHEDULING_PENDING_PREFIX+row.id,label:'Informar data e número do processo de pagamento — '+row.purpose+' ('+row.parcel+')',done,amountCents:row.amountCents};
 });
 for(const p of entries.filter(p=>!p.sourceId||!rows.some(row=>row.id===p.sourceId))){
  result.push({id:PAYMENT_SCHEDULING_PENDING_PREFIX+'entry:'+p.id,label:'Completar dados de pagamento — '+(p.purpose||'Pagamento'),done:valid(p),amountCents:p.amountCents});
 }
 const a=task.agreementData;
 if(task.category==='Acordo Jurídico'&&a){
  for(const [prefix,total] of [['applicant',a.netAmountToReceive],['lawyer',a.lawyerFeesAmount]] as const)if(typeof total==='number'&&total>0&&!rows.some(row=>row.id.startsWith(prefix+':')))result.push({id:PAYMENT_SCHEDULING_PENDING_PREFIX+prefix,label:'Definir parcelas e vencimentos — '+(prefix==='applicant'?'Restituição do requerente':'Honorários'),done:false,amountCents:Math.round(total*100)});
 }
 return result;
}
/** A consulta cadastral pertence à conferência anterior à aprovação.
 * Não confundir dispensa operacional com liberação real no Sistema S. */
export function isClientBlockPending(item:PendingItem):boolean{
 if(item.id.startsWith('review-pending:block:')||item.id==='review-pending:consultation:client-blocks')return true;
 // Reconhecer registros legados/manuais de bloqueios cadastrais, não controles financeiros.
 if(/^(?:post-approval:|tax-control:|approval-forwarding:|export-completeness:)/.test(item.id))return false;
 const label=norm(item.description||'').trim();
 if(/\b(?:PAGAMENTO|FINANCEIR[OA]|CUSTAS?|IPTU|RESTITUICAO|ARQUIVO|SLA)\b/.test(label))return false;
 return /^(?:REVISAO\s*[-—:]\s*)?BLOQUEIOS?(?:\s*[:—-]\s*CODIGO\b|\s*$)/.test(label)||
  /\bBLOQUEIOS?\b/.test(label)&&/\b(?:CADASTRA(?:L|IS)|CLIENTE|SISTEMA S|SPE|SPC|CARTA (?:DE )?COBRANCA|CESSAO|NEGOCIACOES)\b/.test(label);
}
export function hasEffectiveApprovalForClientBlocks(task:ProcessTask,stages:readonly Stage[],now:Date):boolean{
 const catalog=[...stages],approval=effectiveApprovalTime(task,catalog,now);
 if(!approval)return false;
 // Reprovação posterior invalida uma aprovação de rodada anterior.
 const laterRejection=(task.approvals||[]).some(item=>item.decision!=='aprovado'&&Number.isFinite(Date.parse(item.decidedAt))&&Date.parse(item.decidedAt)>=Date.parse(approval.at)&&Date.parse(item.decidedAt)<=now.getTime());
 if(laterRejection)return false;
 return isStageAfterApproval(task.currentStageId,catalog)||approvalNavigationBucket(task,catalog,now)==='approved';
}

/** Requisitos da etapa atual. Uma exigência anterior não resolvida só aparece
 * na etapa seguinte quando ainda constitui um bloqueio real para concluí-la.
 * As confirmações anteriores não são repetidas como checklist. */
export function stageReviewPendings(task:ProcessTask,stages:readonly Stage[],at=new Date().toISOString()):PendingItem[]{
 const mode=stageReviewMode(task,stages);
 const prepared=mode==='inactive'?task:mode==='payment'||mode==='settlement'||mode==='final'?ensurePostApprovalPendings(task,at):afterApproval(task,stages)?ensureJudicialPaymentCategoryPending(task,at):task;
 const base=prepared.pendings||[];
 const active=(p:PendingItem)=>p.status==='pendente'||p.status==='em_andamento';
 const isOldReview=(p:PendingItem)=>p.id.startsWith('review-pending:');
 const isFinalOnly=(p:PendingItem)=>isStatus52(p)||p.id===CAPYS_ID||p.id===PROCESS_FOLDER_PATH_PENDING_ID;
 const scoped=base.filter(p=>!p.id.startsWith(PAYMENT_SCHEDULING_PENDING_PREFIX)&&p.id!==APPROVAL_FORWARDING_PENDING_ID).map(p=>{
  if(!active(p))return p;
  if(isOutOfScopeClientBlockPending(task,p.id))return {...p,status:'cancelada' as const};
  if(isClientBlockPending(p)&&hasEffectiveApprovalForClientBlocks(task,stages,new Date(at)))return {...p,status:'cancelada' as const};
  if(p.id===JUDICIAL_PAYMENT_CATEGORY_ID&&(task.category!=='Acordo Jurídico'||!afterApproval(task,stages)||mode==='inactive'))return {...p,status:'cancelada' as const};
  const finalOnly=isFinalOnly(p);
  const financial=p.id.startsWith(FINANCIAL_PENDING_PREFIX);
  // Keep the existing folder requirement before approval (not the final checklist).
  const pathBeforeApproval=p.id===PROCESS_FOLDER_PATH_PENDING_ID&&(mode==='pre'||mode==='correction');
  if((isOldReview(p)&&mode!=='pre'&&mode!=='correction')||(finalOnly&&mode!=='final'&&!pathBeforeApproval)||(financial&&mode!=='final'&&mode!=='settlement'))return {...p,status:'cancelada' as const};
  return p;
 });
 if(mode==='approval'){
  const forwarding=visibleApprovalForwardingPending(task,stages,at);
  if(forwarding)scoped.push(forwarding);
 }
 if(mode!=='inactive'&&atFinancialProgramming(task,stages))for(const r of paymentSchedulingRequirements(task)){
  // In later stages, only unresolved payment metadata may still block movement.
  if(r.done&&mode!=='payment')continue;
  const prior=base.find(p=>p.id===r.id);
  scoped.push({...prior,id:r.id,description:r.label,status:r.done?'concluida':'pendente',completedAt:r.done?prior?.completedAt||at:undefined,assignee:prior?.assignee||task.currentAssignee||'A definir',createdAt:prior?.createdAt||at,deadline:prior?.deadline||'',stageId:task.currentStageId,stageName:stages.find(s=>s.id===task.currentStageId)?.name||'Pagamento'});
 }
 return scoped;
}

const canceledStage=(stage:Stage,stages:readonly Stage[])=>isTaskCanceled(stage.id,[...stages])||/^(?:processo )?cancelad[oa]s?$/i.test(stage.name.trim());
const financialGate=(stage:Stage)=>isFormalFinalStage(stage)||isPaymentCompletionStage(stage);
export function stageRecallBlocks(task:ProcessTask,stage:Stage):string[]{
 if(isArchiveStage(stage))return missingArchiveRequirements(task);
 return financialGate(stage)?[...missingUnilateralFinancialRequirements(task),...paymentSchedulingRequirements(task).filter(r=>!r.done).map(r=>r.label)]:[];
}
/** Include older automatic recalls still stuck in an incompatible stage. A later
 * deliberate administrator movement must not be undone by this migration. */
export function needsStageRecall(task:ProcessTask,stages:readonly Stage[]):boolean{
 const current=stages.find(s=>s.id===task.currentStageId);
 if(isTaskCanceled(task.currentStageId,[...stages])||(current&&canceledStage(current,stages)))return false;
 if(requiresArchiveRecall(task,stages))return true;
 if(isArchiveStage(current)&&missingArchiveRequirements(task).length>0)return true;
 const last=(task.history||[]).reduce<ProcessTask['history'][number]|undefined>((a,b)=>!a||Date.parse(b.timestamp)>Date.parse(a.timestamp)?b:a,undefined);
 return Boolean(current&&last?.id.startsWith('post-approval-return:')&&last.newStageName===current.name&&stageRecallBlocks(task,current).length);
}
export function planStageRecall(task:ProcessTask,stages:readonly Stage[]){
 const current=stages.find(s=>s.id===task.currentStageId);
 if(!current)throw Error('Etapa atual não cadastrada: regularize o catálogo antes de recuar.');
 const ordered=[...stages].filter(s=>Number.isFinite(s.order)&&!canceledStage(s,stages)).sort((a,b)=>b.order-a.order);
 // A remessa pode existir fora de uma etapa Arquivo: nesse caso a etapa real
 // é a primeira candidata, sem inventar uma etapa intermediária.
 const virtualArchive=hasActualArchiveRecord(task)&&!isArchiveStage(current);
 const candidates=ordered.filter(s=>s.order<current.order||(virtualArchive&&s.id===current.id));
 const rejected:{stage:string;reasons:string[]}[]=[];
 for(const stage of candidates){
  const reasons=isArchiveStage(stage)?['Nova remessa ao Arquivo exige confirmação explícita.']:stageRecallBlocks(task,stage);
  if(reasons.length){rejected.push({stage:stage.name,reasons});continue;}
  return {target:stage,rejected,source:virtualArchive?'Arquivo (remessa registrada na etapa '+current.name+')':current.name};
 }
 throw Error('Nenhuma etapa anterior compatível encontrada. Confira a configuração das etapas.');
}
/** Transactional recall: never creates proof, waives a pending item or invents
 * an approval. Only the final destination starts a timer. */
export function regularizePostApproval(task:ProcessTask,stages:readonly Stage[],actor:Pick<User,'name'>,at:string,recallPreviouslyBlocked=false):ProcessTask{
 const recall=needsStageRecall(task,stages)||recallPreviouslyBlocked&&hasActualArchiveRecord(task);
 if(!afterApproval(task,stages)&&!recall)return task;
 let next=ensurePostApprovalPendings(task,at);
 if(!recall)return next;
 if((task.remittances||[]).some(r=>Date.parse(r.sentAt)>=Date.parse(at)))throw Error('Remessa simultânea ou futura: confira o processo.');
 const {target,rejected,source}=planStageRecall(next,stages);
 const missing=missingArchiveRequirements(task);
 const reason='RECUO AUTOMÁTICO — '+source+' → '+target.name+' | Motivo: '+(missing.join('; ')||'Remessa anterior irregular; novo encaminhamento obrigatório.')+(rejected.length?' | Etapas descartadas: '+rejected.map(r=>r.stage+' ('+r.reasons.join('; ')+')').join(' → '):'')+' | Pendências e pagamentos preservados.';
 const id='post-approval-return:'+task.id+':'+at;
 const system={id:'system-stage-recall',name:'Sistema FLOWTASK',role:'Sistema'};
 const before=stages.find(s=>s.id===task.currentStageId);
 const beforeSla=!isTaskSlaExempt(task,[...stages]);
 const pastCompletion=task.completionRegistration;
 next={...next,isArchived:false,archivedAt:undefined,archivedBy:undefined,archiveDestination:undefined,archiveNotes:undefined,completionRegistration:undefined,currentStageId:target.id,currentStageStartedAt:at,currentStageDeadlineAt:'',slaPause:undefined,
  pendings:(next.pendings||[]).map(p=>(isStatus52(p)||p.id===CAPYS_ID||p.id===PROCESS_FOLDER_PATH_PENDING_ID||p.id.startsWith(FINANCIAL_PENDING_PREFIX))&&!done(p)?{...p,stageId:target.id,stageName:target.name}:p),
  timers:(task.timers||[]).map(t=>t.status==='em_andamento'?{...t,status:'concluido_sem_afericao' as const,endedAt:at,endedBy:system.name,elapsedMs:Math.max(0,Date.parse(at)-(Date.parse(t.startedAt)||Date.parse(at))),reason}:t),
  history:[{id,timestamp:at,user:system.name,previousStageName:before?.name||task.currentStageId,newStageName:target.name,reason,comment:reason},...(task.history||[])],
  comments:appendStageTransitionComment(task,id,target.name,system,at,reason),
  auditLogs:[{id:'audit-'+id,taskId:task.id,processNumber:task.processNumber,timestamp:at,user:system.name,action:'Recuo automático por requisitos pendentes',previousValue:source,newValue:target.name,details:JSON.stringify({reason,executedBy:actor.name,archivedAt:task.archivedAt,archivedBy:task.archivedBy,archiveDestination:task.archiveDestination,archiveNotes:task.archiveNotes,completionRegistration:pastCompletion,priorHadSla:beforeSla})},...(task.auditLogs||[])]};
 next=synchronizeApprovalForwardingPending(next,stages,at,task);
 if(!isTaskSlaExempt(next,[...stages]))next={...next,currentStageDeadlineAt:addWorkingMs(at,SLA_MS).toISOString()};
 if(!isFormalFinalStage(target))next={...next,timers:[...(next.timers||[]),{id:id+':timer',stageId:target.id,stageName:target.name,startedAt:at,deadlineAt:next.currentStageDeadlineAt,status:'em_andamento',elapsedMs:0,previousStageName:before?.name}]};
 return next;
}
