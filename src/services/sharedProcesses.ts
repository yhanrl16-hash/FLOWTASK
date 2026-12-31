import {processSnapshotIndex} from '../utils/processSnapshotIndex';
import {captureConfirmedProcessDocuments,type ConfirmedProcessDocument,type ConfirmedProcessBackup} from '../utils/driveProcessBackup';
import {assertFinanceDispatch} from '../utils/financeDispatch';
import {applyFinanceQueueAction,financeDispatchExpectation,type FinanceDispatchExpectation,type FinanceQueueAction} from '../utils/financeDispatchActions';
import {validateStageWithAdministrativeException,recordAdministrativeException} from '../utils/adminStageOverride';
import {applyProcessAssigneeRule,type ProcessAssigneeRules} from '../utils/processAssigneeRouting';
import {isTaskCanceled} from '../utils/sla';
import {synchronizeAdminPaymentRecords} from '../utils/adminPaymentSynchronization';
import {assertProcessPaymentBudget} from '../utils/paymentBudget';
import {assertUnilateralFinancialRequirements,isFormalFinalStage} from '../utils/unilateralFinancialFinalization';
import {afterApproval,ensurePostApprovalPendings,assertArchiveRequirements,explicitlyInArchive,regularizePostApproval,missingArchiveRequirements,requiresArchiveRecall,needsStageRecall,isArchiveStage} from '../utils/postApprovalRequirements';
import {approvalTimeComments} from '../utils/approvalTimeComment';
import {validateEffectiveApprovalTime} from '../utils/approvalEffectiveTime';
import {standardTaskName} from '../utils/processIdentity';
import {withMissingProcessExportKey} from '../utils/processExportKey';
import {appendAnalysisStartComment} from '../utils/conferenceWorkClock';
import {synchronizeDistratoToAdministrative,distratoCostsSync} from '../utils/canonicalDistratoAllocation';
import {buildFinalHandoffComment,isFinalCommentStage} from '../utils/finalHandoffComment';
import {appendStageTransitionComment,stageTransitionSuggestion} from '../utils/stageTransitionComment';
import {createProcessesWithIdentity} from './processIdentity';
import {reverseArchiveDispatch,archiveDispatchExpectation,type ArchiveDispatchExpectation} from '../utils/archiveDispatchReversal';
import {archiveNavigationBucket} from '../utils/archiveNavigation';
import {appendProcessRemittance,validateRemittance,validateRemittanceDay,validateRemittanceDateTime,currentRemittanceDay} from '../utils/processRemittance';
import {authorizeProcessAction,canEditProcess} from './accessPolicy';
import {mergeDeletedProcessComments} from '../utils/deleteProcessComment';
import {flowTaxSources,stableComposition} from '../utils/flowTaxComposition';
import {reconcileProcessFields,reconcileProcessComments,reconcileProcessWorkflowEntries,reconcileProcessPendings,paymentEntriesEqual} from '../utils/processFieldReconciliation';
import {validateImportedCommentSelection,type ImportedCommentAmount} from '../utils/importedCommentAmounts';
import {synchronizeTaxControlDebtPending} from '../utils/taxControlDebtPending';
import {synchronizeFolderPathPending} from '../utils/processFolderPathPending';
import {preserveSavedReviewPendingStateOnStageChange,preserveTerminalReviewPendingStatusesOnStageChange} from '../utils/reviewPendings';
import {isAwaitingApprovalForwarding,missingApprovalForwardingDateTime,synchronizeApprovalForwardingPending} from '../utils/approvalForwardingPending';
import type {AccountProfile} from './accessPolicy';
import type {ProcessRemittance,RemittanceDestination} from '../types';
import {collection,deleteDoc,doc,getDocs,getDocsFromServer,onSnapshot,writeBatch,runTransaction} from 'firebase/firestore';
import {accessDb} from './accountAccess';
import type {ProcessTask,Stage,User} from '../types';
import {calculateProcessSLA,SLA_MS,isTaskSlaExempt,isStageAfterApproval,isTaskClosed} from '../utils/sla';

const processes=collection(accessDb,'flowtaskProcesses');
const clean=(task:ProcessTask):ProcessTask=>JSON.parse(JSON.stringify(task));
export function watchSharedProcesses(next:(tasks:ProcessTask[])=>void,fail:(error:Error)=>void,onConfirmed?:(tasks:ProcessTask[]|null)=>void,onBackupSnapshot?:(source:ConfirmedProcessBackup|null)=>void){
 // Um snapshot apenas do cache pode estar incompleto/desatualizado após F5.
 // Não tratá-lo como confirmação da etapa ou de uma lista vazia.
 let index=processSnapshotIndex();
 let last:ReturnType<typeof index>|undefined;
 let confirmed=false;
 const copies=new WeakMap<object,ConfirmedProcessDocument>();
 return onSnapshot(processes,{includeMetadataChanges:true},snapshot=>{
  if(snapshot.metadata.fromCache){
   // docChanges is relative to the previous event, including skipped cache events.
   index=processSnapshotIndex();last=undefined;confirmed=false;
   onConfirmed?.(null);onBackupSnapshot?.(null);return;
  }
  const rows=index(snapshot);
  const changed=rows!==last;
  if(!changed&&confirmed===!snapshot.metadata.hasPendingWrites)return;
  last=rows;
  confirmed=!snapshot.metadata.hasPendingWrites;
  if(onBackupSnapshot){
   try{onBackupSnapshot(snapshot.metadata.hasPendingWrites?null:captureConfirmedProcessDocuments(rows,undefined,copies));}
   catch{onBackupSnapshot(null);}
  }
  const tasks=rows.map(row=>row.data().task as ProcessTask|undefined);
  const valid=confirmed&&tasks.every((task,i)=>task?.id===rows[i].id);
  onConfirmed?.(valid?tasks as ProcessTask[]:null);
  if(changed)next(tasks.filter((task):task is ProcessTask=>!!task&&typeof task.id==='string'));
 },error=>{onConfirmed?.(null);onBackupSnapshot?.(null);fail(error);});
}
export async function saveSharedProcess(task:ProcessTask, existing=false, actor=task.currentAssignee||'Cadastro',baseline?:ProcessTask,options:{flowTaxExpectedSignature?:string;requireUnchangedPaymentEntries?:boolean;commentOnlySelection?:{rows:readonly ImportedCommentAmount[];amountCents:number};recoverBeforeStageChange?:boolean;expectedCorrectionName?:string;stages?:Stage[];validateNewRegistration?:(existing:ProcessTask[])=>void;preserveNewIdentity?:boolean;stageException?:{actor:AccountProfile;reason:string}}={}){
 const payload={task:clean(task),updatedAt:new Date().toISOString()};
 if(existing){
  // A stale editor cannot erase a remittance committed by another session.
  return await runTransaction(accessDb,async tx=>{
   const ref=doc(processes,task.id),snapshot=await tx.get(ref);
   if(!snapshot.exists())throw new Error('O processo foi excluído em outra sessão.');
   const current=snapshot.data().task as ProcessTask;
   if(options.flowTaxExpectedSignature!==undefined&&(flowTaxSources(current).signature!==options.flowTaxExpectedSignature||stableComposition(current.flowTaxComposition)!==stableComposition(baseline?.flowTaxComposition)))throw Error('A composição ou os valores de origem mudaram em outra sessão. Confira o processo antes de importar.');
   // A transferência dos dados do gerador deve validar a mesma lista usada
   // para identificar duplicidade e calcular o excedente, inclusive se reutilizou
   // um pagamento sem precisar alterar seus campos.
   if(options.requireUnchangedPaymentEntries&&(!baseline||!paymentEntriesEqual(current.paymentEntries||[],baseline.paymentEntries||[])))
    throw Error('Os pagamentos mudaram em outra sessão. Atualize o processo e confira antes de salvar.');
   // Textos de lançamentos/subtotais não alteram pagamentos. Revalidar apenas
   // as fontes efetivamente selecionadas contra o documento da transação.
   if(options.commentOnlySelection)validateImportedCommentSelection(current,options.commentOnlySelection.rows,options.commentOnlySelection.amountCents);
   // Uma mudança de etapa exige a etapa de origem que o usuário realmente viu.
   // Nunca substituir movimentação de outra sessão nem seu histórico/timers.
   if(baseline&&task.currentStageId!==baseline.currentStageId&&current.currentStageId!==baseline.currentStageId)
    throw new Error('A etapa mudou em outra sessão. Nenhuma movimentação foi gravada. Reabra o processo e confira a etapa atual.');
   const serverRemittances=current.remittances||[];
   const preserveCompletion=current.completionRegistration&&payload.task.completionRegistration?.registeredAt!==current.completionRegistration.registeredAt?{completionRegistration:current.completionRegistration,currentStageId:current.currentStageId,currentStageStartedAt:current.currentStageStartedAt,currentStageDeadlineAt:current.currentStageDeadlineAt,timers:current.timers,history:current.history}:{};
   // Cada sessão aplica SOMENTE os campos que editou a partir do snapshot lido.
   // Valores financeiros atualizados por outro dispositivo nunca são substituídos
   // por uma cópia antiga de Simulação, Distrato, Revisão ou Cancelamento ADM.
   // Eventos operacionais não podem entrar na conciliação como arrays
   // atômicos: uma transferência/comentário de outra sessão não deve bloquear
   // um avanço legítimo nem desaparecer no snapshot que o usuário editou.
   // A origem da etapa já foi conferida transacionalmente acima.
   // A mudança de etapa acrescenta um único novo evento; eventos anteriores
   // são somente leitura e devem manter a versão confirmada no Firestore.
   // Uma sincronização CSV simultânea não pode bloquear o avanço legítimo.
   const stageChanged=Boolean(baseline&&payload.task.currentStageId!==baseline.currentStageId);
   // A recuperação de uma edição pendente antes do avanço de etapa não pode
   // regravar o evento INICIAL do CSV com cópia obsoleta. Aplicar a exceção
   // somente a esse ID e somente a processos de importação confirmados nos
   // três snapshots. Nenhum outro histórico/timer ganha essa exceção.
   const importedCsvHistoryId=options.recoverBeforeStageChange&&!stageChanged&&baseline&&
     baseline.id===current.id&&baseline.id.startsWith('csv-adm-')&&
     baseline.csvImport?.source==='administrative-csv'&&
     payload.task.csvImport?.source==='administrative-csv'&&
     current.csvImport?.source==='administrative-csv'
     ?baseline.id+'-history':undefined;
   // Na recuperação de uma edição comum, a etapa deve continuar a mesma.
   // Histórico existente não é um campo editável: manter o evento do servidor.
   const preserveExistingHistoryOnRecovery=Boolean(options.recoverBeforeStageChange&&!stageChanged&&baseline&&baseline.id===current.id&&baseline.currentStageId===current.currentStageId);
   const workflowEntries=baseline?{
    history:reconcileProcessWorkflowEntries(
     baseline.history||[],payload.task.history||[],current.history||[],'history',
     {preserveExistingHistoryOnStageChange:stageChanged,preserveImportedCsvHistoryId:importedCsvHistoryId,preserveExistingHistoryOnRecovery},
    ),
    timers:reconcileProcessWorkflowEntries(baseline.timers||[],payload.task.timers||[],current.timers||[],'timers'),
   }:null;
   const editingPayload=baseline?{
    ...payload.task,history:baseline.history,timers:baseline.timers,
    // Uma transição de etapa não é edição de Revisão. Excluir o checklist
    // da diferença local e manter a versão canônica dentro da transação.
    ...(stageChanged?{adminCancellationData:payload.task.adminCancellationData||baseline.adminCancellationData?{
      ...payload.task.adminCancellationData,
      conferenceData:baseline.adminCancellationData?.conferenceData,
    } as ProcessTask['adminCancellationData']:undefined}:{}),
   }:payload.task;
   const reconciled=baseline?reconcileProcessFields(baseline,editingPayload,current):payload.task;
   const rename=options.expectedCorrectionName!==undefined;
   if(rename&&current.taskName!==options.expectedCorrectionName)throw Error('O nome da tarefa mudou em outra sessão. Recarregue o cadastro.');
   const savedTaskName=rename?standardTaskName(reconciled):current.taskName;
   if(rename&&(!savedTaskName||savedTaskName.length>500||savedTaskName!==payload.task.taskName))
    throw Error('O nome calculado mudou ou é inválido. Confira os dados cadastrais e tente novamente.');
   // Não tratar toda a lista de pendências como um só campo. Preservar inclusões,
   // conclusões e edições independentes confirmadas por outras sessões.
   const reconciledPendings=baseline?reconcileProcessPendings(
    baseline.pendings||[],payload.task.pendings||[],current.pendings||[]
   ):payload.task.pendings;
   // A mudança de etapa não é uma ação de reabertura: se uma sessão antiga
   // trouxe status pendente, a conclusão/dispensa do Firestore prevalece.
   // A conciliação por ID continua responsável por novos registros, exclusões
   // intencionais e conflitos reais entre edições simultâneas.
   const pendingEntries=stageChanged
    ?preserveTerminalReviewPendingStatusesOnStageChange(current.pendings||[],reconciledPendings||[])
    :reconciledPendings;
   const deletedCommentIds=[...new Set([...(current.deletedCommentIds||[]),...(payload.task.deletedCommentIds||[])])];
   const incomingComments=baseline
    ?{...payload.task,comments:reconcileProcessComments(
      baseline.comments||[],payload.task.comments||[],current.comments||[],deletedCommentIds,
     ),deletedCommentIds}
    :payload.task;
   const commentUpdates=baseline
    ?mergeDeletedProcessComments(current,incomingComments)
    :mergeDeletedProcessComments(current,payload.task);
   // Comentários e auditorias são eventos históricos: anexar os novos por ID
   // sem descartar os inseridos por outras sessões enquanto o editor estava aberto.
   const seenAudits=new Set<string>();
   const auditLogs=[...(payload.task.auditLogs||[]),...(current.auditLogs||[])]
    .filter(row=>{if(row.action==='Demanda encaminhada'&&deletedCommentIds.includes('stage-auto-remittance-'+row.id))return false;if(seenAudits.has(row.id))return false;seenAudits.add(row.id);return true;});
   const mergedTask={...reconciled,...workflowEntries,...preserveCompletion,
    ...(stageChanged&&reconciled.adminCancellationData?{adminCancellationData:{...reconciled.adminCancellationData,conferenceData:current.adminCancellationData?.conferenceData}}:{}),
    ...(pendingEntries!==undefined?{pendings:pendingEntries}:{}),
    taskName:savedTaskName,processNumber:current.processNumber,
    standardProcessNumber:current.standardProcessNumber,workflowParticipants:current.workflowParticipants,
    ...(current.remittances!==undefined||payload.task.remittances!==undefined?{remittances:serverRemittances}:{}),
    archiveReturnPendingStageId:current.archiveReturnPendingStageId,
    financeQueueRequest:current.financeQueueRequest,
    ...commentUpdates,auditLogs} as ProcessTask;
   // A movimentação só revalida pendências já salvas; não reabre o checklist.
   // Depois da conciliação por campo, validar novamente a distribuição.
   // Uma gravação financeira pode ter reunido valores de duas sessões.
   // Não recalcular por movimentação, comentário ou revisão isolada.
   const financialChanged=Boolean(baseline&&!stageChanged&&(
    JSON.stringify(baseline.distratoData)!==JSON.stringify(payload.task.distratoData)||
    distratoCostsSync(baseline,baseline.distratoData).calculated!==distratoCostsSync(payload.task,payload.task.distratoData).calculated||
    baseline.adminCancellationData?.refundBaseAmount!==payload.task.adminCancellationData?.refundBaseAmount||
    baseline.adminCancellationData?.provisionedRefundAmount!==payload.task.adminCancellationData?.provisionedRefundAmount
   ));
   const financialTask=financialChanged&&mergedTask.distratoData
    ?synchronizeDistratoToAdministrative(mergedTask,mergedTask.distratoData):mergedTask;
   const reviewSaved=!stageChanged&&mergedTask.comments.some(comment=>comment.id.startsWith('review-saved-')&&
     !(current.comments||[]).some(saved=>saved.id===comment.id));
   const paymentSynced=synchronizeAdminPaymentRecords(current,financialTask,payload.updatedAt,actor);
   if(!paymentEntriesEqual(current.paymentEntries||[],paymentSynced.paymentEntries||[])||financialChanged||JSON.stringify(current.agreementData)!==JSON.stringify(paymentSynced.agreementData)||JSON.stringify(current.paymentAllocations)!==JSON.stringify(paymentSynced.paymentAllocations)||JSON.stringify(current.adminCancellationData)!==JSON.stringify(paymentSynced.adminCancellationData))assertProcessPaymentBudget(current,paymentSynced);
   const normalized=synchronizeFolderPathPending(stageChanged||reviewSaved
     ?preserveSavedReviewPendingStateOnStageChange(paymentSynced):paymentSynced);
   let result=clean(synchronizeTaxControlDebtPending(options.stages&&afterApproval(normalized,options.stages)?ensurePostApprovalPendings(normalized,payload.updatedAt):normalized,payload.updatedAt,options.stages));
   const destination=options.stages?.find(s=>s.id===result.currentStageId);
   if(result.completionRegistration&&result.completionRegistration.registeredAt!==current.completionRegistration?.registeredAt)assertUnilateralFinancialRequirements(result);
   if(destination&&result.currentStageId!==current.currentStageId){
    if(isTaskCanceled(destination.id,options.stages)&&!result.history?.[0]?.reason?.trim())throw Error('Informe a justificativa obrigatória do cancelamento.');
    const missing=validateStageWithAdministrativeException(result,destination,options.stageException?.actor,options.stageException?.reason||'');
    if(missing.length&&options.stageException)result=clean(recordAdministrativeException(result,options.stageException.actor,options.stageException.reason,missing,payload.updatedAt));
   }
   if((result.isArchived&&!current.isArchived)||(options.stages&&stageChanged&&explicitlyInArchive(result,options.stages)&&!explicitlyInArchive(current,options.stages)))assertArchiveRequirements(result);
   // If an already-remitted record loses an obligatory confirmation, persist the recall.
   const previouslyBlocked=Boolean(options.stages&&requiresArchiveRecall(current,options.stages));
   const validated=options.stages&&(previouslyBlocked||needsStageRecall(result,options.stages))?clean(regularizePostApproval(result,options.stages,{name:actor},payload.updatedAt,previouslyBlocked)):result;
   const keyed=clean(withMissingProcessExportKey(validated,actor,payload.updatedAt));
   tx.update(ref,{...payload,task:keyed});
   return keyed;
  });
 }else{
  const prepared=synchronizeTaxControlDebtPending(options.stages&&afterApproval(task,options.stages)?ensurePostApprovalPendings(task,payload.updatedAt):synchronizeFolderPathPending(task),payload.updatedAt,options.stages);
  if(options.stages&&isFormalFinalStage(options.stages.find(s=>s.id===prepared.currentStageId))||prepared.completionRegistration)assertUnilateralFinancialRequirements(prepared);
  if(prepared.isArchived||options.stages&&explicitlyInArchive(prepared,options.stages))assertArchiveRequirements(prepared);
  return (await createProcessesWithIdentity([prepared],actor,!options.preserveNewIdentity,options.validateNewRegistration))[0];
 }
}
/** Grava somente o registro factual e auditoria; não realiza uma decisão. */
export async function recordSharedEffectiveApproval(expected:ProcessTask,approvedAt:string|undefined,actor:AccountProfile|null,stages:Stage[],approve?:(latest:ProcessTask,at:string)=>ProcessTask):Promise<ProcessTask>{
 if(!actor||!canEditProcess(actor)||!authorizeProcessAction(actor,'decide_approval'))throw Error('Sem permissão para registrar a aprovação efetiva.');
 const stamp=new Date(),at=stamp.toISOString(),auditId=crypto.randomUUID();
 return runTransaction(accessDb,async tx=>{
  const ref=doc(processes,expected.id),snap=await tx.get(ref);
  if(!snap.exists())throw Error('Processo não encontrado.');
  const task=snap.data().task as ProcessTask;
  const before=task.approvalEffectiveRegistration,seen=expected.approvalEffectiveRegistration;
  if(task.currentStageId!==expected.currentStageId||task.currentStageStartedAt!==expected.currentStageStartedAt||task.approvalForwardedAt!==expected.approvalForwardedAt||before?.approvedAt!==seen?.approvedAt||before?.registeredAt!==seen?.registeredAt)throw Error('O processo ou registro de aprovação mudou em outra sessão. Reabra e confira.');
  if(approvedAt!==undefined){const error=validateEffectiveApprovalTime(task,approvedAt,stamp);if(error)throw Error(error);}
  const needsDecision=approvedAt!==undefined&&isAwaitingApprovalForwarding(task,stages);
  if(needsDecision&&missingApprovalForwardingDateTime(task,stages))throw Error('Registre a data e hora do encaminhamento antes de aprovar.');
  if(needsDecision&&!approve)throw Error('Fluxo de aprovação indisponível.');
  if(!needsDecision&&before?.approvedAt===approvedAt)return task;
  const approved=needsDecision&&approve?approve(task,approvedAt!):task;
  const updated=clean({...approved,
   comments:approvalTimeComments(approved,actor,'effective',before?.approvedAt,approvedAt,at,'comment-approval-effective-'+auditId),
   approvalEffectiveRegistration:approvedAt?{approvedAt,registeredAt:at,registeredBy:actor.name,registeredById:actor.id}:undefined,
   auditLogs:[{id:auditId,taskId:task.id,processNumber:task.processNumber,timestamp:at,user:actor.name,action:approvedAt?'Data e hora da aprovação efetiva registradas':'Data e hora da aprovação efetiva removidas',previousValue:before?.approvedAt||'Não informado',newValue:approvedAt||'Não informado',details:needsDecision?'Aprovação e mudança de etapa registradas na mesma operação.':'Atualização do registro da aprovação efetiva.'},...(approved.auditLogs||[])]});
  if(needsDecision&&updated.currentStageId!==task.currentStageId&&isFormalFinalStage(stages.find(s=>s.id===updated.currentStageId)))assertUnilateralFinancialRequirements(updated);
  if(needsDecision&&explicitlyInArchive(updated,stages)&&!explicitlyInArchive(task,stages))assertArchiveRequirements(updated);
  const validated=afterApproval(updated,stages)?clean(ensurePostApprovalPendings(updated,at)):updated;
  tx.update(ref,{task:validated,updatedAt:at});
  return validated;
 });
}
/** Registra uma vez o início real da análise, mesmo com duas sessões abertas. */
export async function recordSharedAnalysisStart(
 expected:Pick<ProcessTask,'id'|'currentStageId'|'currentStageStartedAt'>,
 startedAt:string,actor:AccountProfile|null,
):Promise<void>{
 if(!actor||!canEditProcess(actor))throw Error('Sem permissão para registrar a análise.');
 const ref=doc(processes,expected.id);
 await runTransaction(accessDb,async tx=>{
  const snapshot=await tx.get(ref);
  if(!snapshot.exists())throw Error('O processo foi excluído.');
  const task=snapshot.data().task as ProcessTask;
  if(task.currentStageId!==expected.currentStageId||task.currentStageStartedAt!==expected.currentStageStartedAt)
   throw Error('A etapa do processo mudou. Atualize a consulta.');
  const updated=appendAnalysisStartComment(task,startedAt,actor.name);
  if(updated!==task)tx.update(ref,{'task.comments':updated.comments,updatedAt:new Date().toISOString()});
 });
}

export async function deleteSharedProcess(id:string,archive?:{user:string;timestamp:string;excludeDemo:boolean}){
 const ref=doc(processes,id);
 if(!archive||archive.excludeDemo){await deleteDoc(ref);return;}
 await runTransaction(accessDb,async tx=>{
  const current=await tx.get(ref);
  if(!current.exists())throw new Error('O processo já não existe na base oficial.');
  const task=current.data().task as ProcessTask;
  const archiveRef=doc(collection(accessDb,'flowtaskDeletedProcesses'));
  tx.set(archiveRef,{task:clean(task),deletedBy:archive.user,deletedAt:archive.timestamp});
  tx.delete(ref);
 });
}
export async function migrateLocalProcesses(tasks:ProcessTask[]){
 const snapshot=await getDocs(processes);
 const ids=new Set(snapshot.docs.map(d=>d.id));
 const unique=Array.from(new Map(tasks.filter(t=>t.id).map(t=>[t.id,t])).values());
 const missing=unique.filter(t=>!ids.has(t.id));
 for(let i=0;i<missing.length;i+=100)await createProcessesWithIdentity(missing.slice(i,i+100),'Importação de processos locais');
 return {added:missing.length,skipped:unique.length-missing.length};
}

/** Deletes the shared process collection in batches. A failed batch leaves the
 * remaining records intact and throws so the UI never reports false success. */
export async function clearSharedProcesses(archive?:{user:string;excludeDemoIds:Set<string>}){
 let removed=0;
 for(let pass=0;pass<5;pass++){
 const snapshot=await getDocsFromServer(processes);
 if(snapshot.empty)return removed;
 for(let i=0;i<snapshot.docs.length;i+=300){
  const batch=writeBatch(accessDb);
  for(const entry of snapshot.docs.slice(i,i+150)){
   const task=entry.data().task as ProcessTask|undefined;
   if(archive&&task&&!archive.excludeDemoIds.has(task.id))batch.set(doc(collection(accessDb,'flowtaskDeletedProcesses')),{task:clean(task),deletedBy:archive.user,deletedAt:new Date().toISOString()});
   batch.delete(entry.ref);
  }
  await batch.commit();
  removed+=Math.min(150,snapshot.docs.length-i);
 }
 }
 const remaining=await getDocsFromServer(processes);
 if(!remaining.empty)throw new Error(`A limpeza não foi concluída: ${remaining.size} documentos ainda existem no Firestore.`);
 return removed;
}

/** Releitura transacional: não sobrescreve edição concorrente nem recria processo excluído. */
export async function forwardSharedProcesses(ids:string[],destination:RemittanceDestination,notes:string,actor:AccountProfile,batchId:string,stages:Stage[]=[],effectiveDeliveryLocal?:string):Promise<ProcessTask[]>{
 validateRemittance(ids,destination,notes);
 if(!canEditProcess(actor))throw Error('Sem permissão para encaminhar processos.');
 if(!batchId)throw Error('Identificador de remessa inválido.');
 const sentAt=new Date().toISOString();
 const archiveDestination=['Arquivo Geral','Arquivo & Financeiro'].includes(destination);
 const effectiveSentAt=archiveDestination||effectiveDeliveryLocal?validateRemittanceDateTime(effectiveDeliveryLocal||'',new Date(sentAt)):undefined;
 const effectiveSentDate=effectiveSentAt?currentRemittanceDay(new Date(effectiveSentAt)):undefined;
 return runTransaction(accessDb,async tx=>{
  const snapshots=await Promise.all(ids.map(id=>tx.get(doc(processes,id))));
  const updated=snapshots.map(snap=>{
   if(!snap.exists()||!snap.data().task)throw Error('Um dos processos foi excluído. Atualize a lista antes de encaminhar.');
   const task=snap.data().task as ProcessTask;
   if(destination==='Depto Financeiro'||destination==='Arquivo & Financeiro')assertFinanceDispatch(task,stages,batchId,archiveDestination);
   if(['Arquivo Geral','Arquivo & Financeiro'].includes(destination)){
    if(isTaskCanceled(task.currentStageId,stages)||/^(?:processo )?cancelad[oa]s?$/i.test(stages.find(s=>s.id===task.currentStageId)?.name.trim()||''))throw Error('Processo cancelado não pode ser encaminhado ao Arquivo.');
    assertArchiveRequirements(task);
    const previous=(task.remittances||[]).find(row=>row.batchId===batchId);
    if(previous&&previous.effectiveSentAt!==effectiveSentAt)throw Error('Esta remessa já foi registrada com outra data/hora. Confira o histórico.');
   }
   const entry:ProcessRemittance={id:batchId+'-'+task.id,batchId,destination,notes:notes.trim(),sentAt,...(effectiveSentAt?{effectiveSentAt,effectiveSentDate}:{}),sentById:actor.id,sentBy:actor.name};
   const remitted=appendProcessRemittance(task,entry);
   // A remessa ao Arquivo é um evento real, distinto da simples mudança
   // de etapa; o comentário acompanha a mesma transação no Firestore.
   if(remitted===task)return remitted;
   return {...remitted,comments:appendStageTransitionComment(
    remitted,'remittance-'+entry.id,destination==='Depto Financeiro'?'Pagamento':'Arquivo',
    {id:actor.id,name:actor.name,role:actor.role||'Operador'},sentAt,destination==='Depto Financeiro'?buildFinalHandoffComment(remitted,'pagamento'):undefined,
   )};
  });
  for(let i=0;i<updated.length;i++)tx.update(snapshots[i].ref,{task:clean(updated[i]),updatedAt:sentAt});
  return updated;
 });
}

/** Estorno explícito da remessa: mantém os demais dados e rejeita uma nova entrega concorrente. */
export async function reverseSharedArchiveDispatches(expected:ArchiveDispatchExpectation[],actor:AccountProfile,stages:Stage[]):Promise<ProcessTask[]>{
 if(!canEditProcess(actor))throw Error('Sem permissão para retornar processos a pendente de envio.');
 if(!expected.length||expected.length>50||new Set(expected.map(row=>row.id)).size!==expected.length)throw Error('Selecione de 1 a 50 processos distintos.');
 const at=new Date().toISOString();
 return runTransaction(accessDb,async tx=>{
  const snapshots=await Promise.all(expected.map(row=>tx.get(doc(processes,row.id))));
  const updated=snapshots.map((snap,index)=>{
   if(!snap.exists()||!snap.data().task)throw Error('Processo não encontrado. Atualize a lista.');
   const task=snap.data().task as ProcessTask;
   if(archiveNavigationBucket(task,stages)!=='sent'||JSON.stringify(archiveDispatchExpectation(task))!==JSON.stringify(expected[index]))throw Error('O envio mudou em outra sessão. Atualize a lista antes de retornar.');
   return reverseArchiveDispatch(task,actor,at);
  });
  for(let i=0;i<updated.length;i++)tx.update(snapshots[i].ref,{task:clean(updated[i]),updatedAt:at});
  return updated;
 });
}

/** Cópia lógica ou retorno financeiro: reler toda a seleção antes de escrever. */
export async function changeSharedFinanceQueue(expected:FinanceDispatchExpectation[],kind:FinanceQueueAction,actor:AccountProfile,stages:Stage[]):Promise<ProcessTask[]>{
 if(!canEditProcess(actor))throw Error('Sem permissão para alterar encaminhamentos financeiros.');
 if(!expected.length||expected.length>50||new Set(expected.map(row=>row.id)).size!==expected.length)throw Error('Selecione de 1 a 50 processos distintos.');
 const at=new Date().toISOString();
 return runTransaction(accessDb,async tx=>{
  const snapshots=await Promise.all(expected.map(row=>tx.get(doc(processes,row.id))));
  const updated=snapshots.map((snap,index)=>{
   if(!snap.exists()||!snap.data().task)throw Error('Processo não encontrado. Atualize a lista.');
   const task=snap.data().task as ProcessTask;
   if(JSON.stringify(financeDispatchExpectation(task))!==JSON.stringify(expected[index]))throw Error('O encaminhamento mudou em outra sessão. Atualize a lista.');
   return applyFinanceQueueAction(task,stages,actor,at,kind);
  });
  for(let i=0;i<updated.length;i++)tx.update(snapshots[i].ref,{task:clean(updated[i]),updatedAt:at});
  return updated;
 });
}

/** Transição em lote, com leitura e gravação transacional individual por processo.
 * Não substitui registros financeiros nem elimina histórico de movimentações.
 */
export async function advanceSharedProcesses(ids:string[],destination:Stage,stages:Stage[],actor:AccountProfile,reason:string,rules:ProcessAssigneeRules={},users:Pick<AccountProfile,'id'|'name'|'department'|'active'>[]=[],archiveEffectiveDate?:string,expectedStageId?:string){
 if(!authorizeProcessAction(actor,'approve'))throw Error('Sem permissão para alterar etapas.');
 if(!reason.trim())throw Error(isTaskCanceled(destination.id,stages)?'Informe a justificativa obrigatória do cancelamento.':'Informe o motivo da mudança de etapa.');
 if(!stages.some(stage=>stage.id===destination.id))throw Error('Etapa de destino inválida.');
 if(archiveEffectiveDate!==undefined&&isArchiveStage(destination))validateRemittanceDay(archiveEffectiveDate);
 const results:{id:string;number:string;ok:boolean;message:string}[]=[];
 for(const id of [...new Set(ids)]){
  try{
   const number=await runTransaction(accessDb,async tx=>{
    const ref=doc(processes,id);
    const snapshot=await tx.get(ref);
    if(!snapshot.exists())throw Error('Processo não encontrado.');
    const task=snapshot.data().task as ProcessTask;
    if(expectedStageId!==undefined&&task.currentStageId!==expectedStageId)throw Error('Etapa alterada desde a prévia.');
    if(task.currentStageId===destination.id)return {number:task.processNumber,unchanged:true,exception:false};
    if(task.completionRegistration?.registeredAt)throw Error('Processo concluído: não é permitido reabrir em lote.');
    const source=stages.find(s=>s.id===task.currentStageId);
    if(!source)throw Error('Etapa atual não cadastrada.');
    const now=new Date(),nowIso=now.toISOString();
    const deadline=new Date(now.getTime()+SLA_MS).toISOString();
    const elapsed=isAwaitingApprovalForwarding(task,stages)?calculateProcessSLA(task,stages,now).elapsedMs:
     Math.max(0,now.getTime()-new Date(task.currentStageStartedAt).getTime());
    const priorHadSla=!isTaskSlaExempt(task,stages);
    const nextHasSla=!isStageAfterApproval(destination.id,stages)&&!isTaskClosed(destination.id,stages);
    const overdue=priorHadSla&&elapsed>SLA_MS;
    const timers=task.timers.map(t=>t.status==='em_andamento'?{...t,status:!priorHadSla?'concluido_sem_afericao' as const:overdue?'concluido_com_atraso' as const:'concluido_no_prazo' as const,endedAt:nowIso,endedBy:actor.name,elapsedMs:elapsed,reason}:t);
    timers.push({id:crypto.randomUUID(),stageId:destination.id,stageName:destination.name,startedAt:nowIso,deadlineAt:deadline,status:'em_andamento',elapsedMs:0,previousStageName:source.name});
    const change={id:crypto.randomUUID(),timestamp:nowIso,user:actor.name,previousStageName:source.name,newStageName:destination.name,reason,...(archiveEffectiveDate?{archiveEffectiveDate}:{}),previousTimerDurationMs:elapsed,completedOnTime:priorHadSla?!overdue:undefined,previousDeadline:priorHadSla?task.currentStageDeadlineAt:undefined,newDeadline:nextHasSla?deadline:undefined};
    const audit={id:crypto.randomUUID(),taskId:task.id,processNumber:task.processNumber,timestamp:nowIso,user:actor.name,action:'Mudança de Etapa',previousValue:source.name,newValue:destination.name,details:reason};
    const updated:ProcessTask={...task,currentStageId:destination.id,currentStageStartedAt:nowIso,currentStageDeadlineAt:deadline,isOverdueEver:task.isOverdueEver||overdue,timers,history:[change,...task.history],auditLogs:[audit,...task.auditLogs],comments:appendStageTransitionComment(task,change.id,destination.name,actor,nowIso,isTaskCanceled(destination.id,stages)?`${stageTransitionSuggestion(destination,task)}\n\nJUSTIFICATIVA DO CANCELAMENTO: ${reason.trim()}`:isFinalCommentStage(destination)?stageTransitionSuggestion(destination,task):undefined)};
    const assigned=applyProcessAssigneeRule(updated,rules,users,nowIso,destination);
    const withApprovalPending=synchronizeApprovalForwardingPending(assigned,stages,nowIso,task);
    const missing=validateStageWithAdministrativeException(withApprovalPending,destination,actor,reason);
    if(explicitlyInArchive(updated,stages)&&!explicitlyInArchive(task,stages))assertArchiveRequirements(updated);
    const prepared=afterApproval(withApprovalPending,stages)?ensurePostApprovalPendings(preserveSavedReviewPendingStateOnStageChange(withApprovalPending),nowIso):preserveSavedReviewPendingStateOnStageChange(withApprovalPending);
    tx.update(ref,{task:clean(recordAdministrativeException(prepared,actor,reason,missing,nowIso)),updatedAt:nowIso});
    return {number:task.processNumber,unchanged:false,exception:missing.length>0};
   });
   results.push({id,number:number.number,ok:true,message:number.unchanged?'Já estava nesta etapa':number.exception?'Etapa alterada com justificativa administrativa; pendências mantidas':'Etapa alterada'});
  }catch(error){results.push({id,number:id,ok:false,message:error instanceof Error?error.message:String(error)});}
 }
 return results;
}

/** Administrative migration rereads each document, preserving concurrent updates and historic remittances. */
export async function regularizeSharedPostApproval(stages:Stage[],actor:AccountProfile,onlyRecall=false){
 if(!actor.active||actor.role!=='Administrador')throw Error('Somente administradores ativos podem regularizar a base.');
 const snapshot=await getDocsFromServer(processes);
 const results:{id:string;message:string;ok:boolean}[]=[];
 for(const entry of snapshot.docs){
  const candidate=entry.data().task as ProcessTask;
  if(!candidate||(onlyRecall?!needsStageRecall(candidate,stages):!afterApproval(candidate,stages)&&!needsStageRecall(candidate,stages)))continue;
  try{const message=await runTransaction(accessDb,async tx=>{
   const snap=await tx.get(entry.ref);if(!snap.exists())return 'Ignorado: excluído.';
   const task=snap.data().task as ProcessTask;
   if(onlyRecall&&!needsStageRecall(task,stages))return 'Sem alterações.';
   const recalled=needsStageRecall(task,stages);
   const at=new Date().toISOString();const next=regularizePostApproval(task,stages,actor,at);
   if(JSON.stringify(next)===JSON.stringify(task))return 'Sem alterações.';
   tx.update(entry.ref,{task:clean(next),updatedAt:at});
   return recalled?'Recuo registrado: '+(stages.find(s=>s.id===next.currentStageId)?.name||next.currentStageId):'Pendências sincronizadas.';
  });results.push({id:entry.id,message,ok:true});}catch(error){results.push({id:entry.id,message:error instanceof Error?error.message:String(error),ok:false});}
 }
 return results;
}
