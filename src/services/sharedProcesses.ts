import {ensureCollectionStatus52,requiresCollectionStatus52,collectionStatus52Done,collectionStatus52ReturnStage} from '../utils/collectionStatus52';
import {isProcessInNavigationGroup} from '../utils/processNavigationCounts';
import {approvalTimeComments} from '../utils/approvalTimeComment';
import {validateEffectiveApprovalTime} from '../utils/approvalEffectiveTime';
import {standardTaskName} from '../utils/processIdentity';
import {appendAnalysisStartComment} from '../utils/conferenceWorkClock';
import {synchronizeDistratoToAdministrative,distratoCostsSync} from '../utils/canonicalDistratoAllocation';
import {appendStageTransitionComment} from '../utils/stageTransitionComment';
import {createProcessesWithIdentity} from './processIdentity';
import {appendProcessRemittance,validateRemittance} from '../utils/processRemittance';
import {authorizeProcessAction,canEditProcess} from './accessPolicy';
import {mergeDeletedProcessComments} from '../utils/deleteProcessComment';
import {reconcileProcessFields,reconcileProcessComments,reconcileProcessWorkflowEntries,reconcileProcessPendings} from '../utils/processFieldReconciliation';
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
export function watchSharedProcesses(next:(tasks:ProcessTask[])=>void,fail:(error:Error)=>void){
 // Um snapshot apenas do cache pode estar incompleto/desatualizado após F5.
 // Não tratá-lo como confirmação da etapa ou de uma lista vazia.
 return onSnapshot(processes,{includeMetadataChanges:true},snapshot=>{
  if(snapshot.metadata.fromCache)return;
  next(snapshot.docs.flatMap(d=>{
   const data=d.data();
   return data.task && typeof data.task.id==='string'?[data.task as ProcessTask]:[];
  }));
 },fail);
}
export async function saveSharedProcess(task:ProcessTask, existing=false, actor=task.currentAssignee||'Cadastro',baseline?:ProcessTask,options:{recoverBeforeStageChange?:boolean;expectedCorrectionName?:string}={}){
 const payload={task:clean(task),updatedAt:new Date().toISOString()};
 if(existing){
  // A stale editor cannot erase a remittance committed by another session.
  return await runTransaction(accessDb,async tx=>{
   const ref=doc(processes,task.id),snapshot=await tx.get(ref);
   if(!snapshot.exists())throw new Error('O processo foi excluído em outra sessão.');
   const current=snapshot.data().task as ProcessTask;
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
    .filter(row=>{if(seenAudits.has(row.id))return false;seenAudits.add(row.id);return true;});
   const mergedTask={...reconciled,...workflowEntries,...preserveCompletion,
    ...(stageChanged&&reconciled.adminCancellationData?{adminCancellationData:{...reconciled.adminCancellationData,conferenceData:current.adminCancellationData?.conferenceData}}:{}),
    ...(pendingEntries!==undefined?{pendings:pendingEntries}:{}),
    taskName:savedTaskName,processNumber:current.processNumber,
    standardProcessNumber:current.standardProcessNumber,workflowParticipants:current.workflowParticipants,
    ...(serverRemittances.length?{remittances:serverRemittances}:{}),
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
   const result=clean(synchronizeFolderPathPending(stageChanged||reviewSaved
     ?preserveSavedReviewPendingStateOnStageChange(financialTask):financialTask));
   tx.update(ref,{...payload,task:result});
   return result;
  });
 }else{
  return (await createProcessesWithIdentity([synchronizeFolderPathPending(task)],actor,true))[0];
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
  const updated=clean({... (needsDecision?ensureCollectionStatus52(approved,at):approved),
   comments:approvalTimeComments(approved,actor,'effective',before?.approvedAt,approvedAt,at,'comment-approval-effective-'+auditId),
   approvalEffectiveRegistration:approvedAt?{approvedAt,registeredAt:at,registeredBy:actor.name,registeredById:actor.id}:undefined,
   auditLogs:[{id:auditId,taskId:task.id,processNumber:task.processNumber,timestamp:at,user:actor.name,action:approvedAt?'Data e hora da aprovação efetiva registradas':'Data e hora da aprovação efetiva removidas',previousValue:before?.approvedAt||'Não informado',newValue:approvedAt||'Não informado',details:needsDecision?'Aprovação e mudança de etapa registradas na mesma operação.':'Atualização do registro da aprovação efetiva.'},...(approved.auditLogs||[])]});
  tx.update(ref,{task:updated,updatedAt:at});
  return updated;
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
export async function forwardSharedProcesses(ids:string[],destination:RemittanceDestination,notes:string,actor:AccountProfile,batchId:string,stages?:Stage[]):Promise<ProcessTask[]>{
 validateRemittance(ids,destination,notes);
 if(!canEditProcess(actor))throw Error('Sem permissão para encaminhar processos.');
 if(!batchId)throw Error('Identificador de remessa inválido.');
 const sentAt=new Date().toISOString();
 return runTransaction(accessDb,async tx=>{
  const snapshots=await Promise.all(ids.map(id=>tx.get(doc(processes,id))));
  const updated=snapshots.map(snap=>{
   if(!snap.exists()||!snap.data().task)throw Error('Um dos processos foi excluído. Atualize a lista antes de encaminhar.');
   const task=snap.data().task as ProcessTask;
   if(['Arquivo Geral','Arquivo & Financeiro'].includes(destination)&&(!stages||requiresCollectionStatus52(task,stages))&&!collectionStatus52Done(task))throw Error('Conclua a pendência Status de Cobrança Cód. 52 antes de encaminhar ao Arquivo.');
   const entry:ProcessRemittance={id:batchId+'-'+task.id,batchId,destination,notes:notes.trim(),sentAt,sentById:actor.id,sentBy:actor.name};
   const remitted=appendProcessRemittance(task,entry);
   // A remessa ao Arquivo é um evento real, distinto da simples mudança
   // de etapa; o comentário acompanha a mesma transação no Firestore.
   if(remitted===task||!['Arquivo Geral','Arquivo & Financeiro'].includes(destination))return remitted;
   return {...remitted,comments:appendStageTransitionComment(
    remitted,'remittance-'+entry.id,'Arquivo',
    {id:actor.id,name:actor.name,role:actor.role||'Operador'},sentAt,
   )};
  });
  for(let i=0;i<updated.length;i++)tx.update(snapshots[i].ref,{task:clean(updated[i]),updatedAt:sentAt});
  return updated;
 });
}

/** Transição em lote, com leitura e gravação transacional individual por processo.
 * Não substitui registros financeiros nem elimina histórico de movimentações.
 */
export async function advanceSharedProcesses(ids:string[],destination:Stage,stages:Stage[],actor:User,reason:string){
 if(!reason.trim())throw Error('Informe o motivo da mudança de etapa.');
 if(!stages.some(stage=>stage.id===destination.id))throw Error('Etapa de destino inválida.');
 const results:{id:string;number:string;ok:boolean;message:string}[]=[];
 for(const id of [...new Set(ids)]){
  try{
   const number=await runTransaction(accessDb,async tx=>{
    const ref=doc(processes,id);
    const snapshot=await tx.get(ref);
    if(!snapshot.exists())throw Error('Processo não encontrado.');
    const task=snapshot.data().task as ProcessTask;
    if(task.currentStageId===destination.id)throw Error('O processo já está nesta etapa.');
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
    const change={id:crypto.randomUUID(),timestamp:nowIso,user:actor.name,previousStageName:source.name,newStageName:destination.name,reason,previousTimerDurationMs:elapsed,completedOnTime:priorHadSla?!overdue:undefined,previousDeadline:priorHadSla?task.currentStageDeadlineAt:undefined,newDeadline:nextHasSla?deadline:undefined};
    const audit={id:crypto.randomUUID(),taskId:task.id,processNumber:task.processNumber,timestamp:nowIso,user:actor.name,action:'Mudança de Etapa',previousValue:source.name,newValue:destination.name,details:reason};
    const updated:ProcessTask={...task,currentStageId:destination.id,currentStageStartedAt:nowIso,currentStageDeadlineAt:deadline,isOverdueEver:task.isOverdueEver||overdue,timers,history:[change,...task.history],auditLogs:[audit,...task.auditLogs],comments:appendStageTransitionComment(task,change.id,destination.name,actor,nowIso)};
    if(isProcessInNavigationGroup(updated,stages,'archive')&&requiresCollectionStatus52(updated,stages)&&!collectionStatus52Done(updated))throw Error('Conclua a pendência Status de Cobrança Cód. 52 antes de avançar ao Arquivo.');
    const withApprovalPending=synchronizeApprovalForwardingPending(requiresCollectionStatus52(updated,stages)?ensureCollectionStatus52(updated,nowIso):updated,stages,nowIso,task);
    tx.update(ref,{task:clean(preserveSavedReviewPendingStateOnStageChange(withApprovalPending)),updatedAt:nowIso});
    return task.processNumber;
   });
   results.push({id,number,ok:true,message:'Etapa alterada'});
  }catch(error){results.push({id,number:id,ok:false,message:error instanceof Error?error.message:String(error)});}
 }
 return results;
}

/** Regularização explícita, transacional e repetível; não apaga remessas ou aprovações. */
export async function regularizeCollectionStatus52(stages:Stage[],actor:User){
 if(actor.role!=='Administrador')throw Error('Somente administradores podem regularizar a base.');
 const target=collectionStatus52ReturnStage(stages);
 const snapshot=await getDocsFromServer(processes);
 const results:{id:string;ok:boolean;message:string}[]=[];
 for(const entry of snapshot.docs){
  const candidate=entry.data().task as ProcessTask;
  if(!candidate||!requiresCollectionStatus52(candidate,stages)||collectionStatus52Done(candidate))continue;
  try{
   const message=await runTransaction(accessDb,async tx=>{
    const snap=await tx.get(entry.ref);
    if(!snap.exists())return 'Ignorado: excluído.';
    const task=snap.data().task as ProcessTask;
    if(!requiresCollectionStatus52(task,stages)||collectionStatus52Done(task))return 'Ignorado: já regularizado ou fora do escopo.';
    const at=new Date().toISOString();
    const archive=isProcessInNavigationGroup(task,stages,'archive');
    let next=ensureCollectionStatus52(task,at);
    if(archive){
     if(!target)throw Error('Não existe etapa operacional pós-aprovação configurada para retorno.');
     const latest=Math.max(0,...(task.remittances||[]).map(row=>Date.parse(row.sentAt)||0));
     if(latest>=Date.parse(at))throw Error('Remessa simultânea ou data futura; confira antes de retornar.');
     const reason='Retorno do Arquivo para regularizar Status de Cobrança Cód. 52';
     const id=crypto.randomUUID();
     const source=stages.find(s=>s.id===task.currentStageId)?.name||task.currentStageId;
     next={...next,isArchived:false,archivedAt:undefined,archivedBy:undefined,archiveDestination:undefined,archiveNotes:undefined,completionRegistration:undefined,currentStageId:target.id,currentStageStartedAt:at,currentStageDeadlineAt:'',slaPause:undefined,
      timers:[...(task.timers||[]).map(t=>t.status==='em_andamento'?{...t,status:'concluido_sem_afericao' as const,endedAt:at,endedBy:actor.name,elapsedMs:Math.max(0,Date.parse(at)-(Date.parse(t.startedAt)||Date.parse(at))),reason}:t),{id:'timer-'+id,stageId:target.id,stageName:target.name,startedAt:at,deadlineAt:'',status:'em_andamento',elapsedMs:0,previousStageName:source}],
      history:[{id,timestamp:at,user:actor.name,previousStageName:source,newStageName:target.name,reason},...(task.history||[])],
      auditLogs:[{id:'audit-'+id,taskId:task.id,processNumber:task.processNumber,timestamp:at,user:actor.name,action:reason,previousValue:source,newValue:target.name,details:JSON.stringify({isArchived:task.isArchived,archivedAt:task.archivedAt,archivedBy:task.archivedBy,archiveDestination:task.archiveDestination,archiveNotes:task.archiveNotes,completionRegistration:task.completionRegistration})},...(task.auditLogs||[])]};
    }
    if(next===task)return 'Pendência já aberta.';
    tx.update(entry.ref,{task:clean(next),updatedAt:at});
    return archive?'Retornado do Arquivo.':'Pendência incluída.';
   });
   results.push({id:entry.id,ok:true,message});
  }catch(e){results.push({id:entry.id,ok:false,message:e instanceof Error?e.message:String(e)});}
 }
 return results;
}
