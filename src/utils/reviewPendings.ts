import { conferenceBlocksForProcess,isOutOfScopeClientBlockPending } from '../services/clientBlocks';
import {synchronizeTaxControlDebtPending} from './taxControlDebtPending';
import {judicialReviewRuleApplies,isObsoleteJudicialReviewPending,reviewClientBlocksApply} from './judicialReviewChecklist';
import {stageReviewPendings} from './postApprovalRequirements';
import {inspectionDeadlineApplies} from './processCompletion';
import {bilateralReviewRuleApplies} from './bilateralReviewChecklist';
import type {AdminClientBlockItem,AdminConferenceData,PendingItem,ProcessTask,Stage} from '../types';
import {ARAGUAINA_NOTICE_RULE_ID,isAraguainaReviewProcess,RETIRED_OPEN_INSTALLMENTS_RULE_ID} from './reviewDocumentChecks';
import {synchronizeFolderPathPending} from './processFolderPathPending';
import {IMPROVEMENT_APPRAISAL_DOCUMENT_ID,IMPROVEMENT_AUTHORIZATION_DOCUMENT_ID,INSPECTION_PHOTO_REQUIREMENT_ID,RETIRED_DISTRATO_CHECKLIST_ID,reviewDocumentApplies,visibleConferenceDocuments,ADMIN_AR_DOCUMENT_ID,ADMIN_COST_FORM_DOCUMENT_ID} from './reviewInspectionEvidence';

/** Os IDs estáveis mantêm cada exigência de revisão ligada a uma só pendência. */
const pendingId=(kind:'doc'|'rule'|'block'|'consultation',id:string)=>
  'review-pending:'+kind+':'+encodeURIComponent(id);

type Requirement={id:string;description:string;done:boolean;waived:boolean;notes?:string};

/** Conferir o código é uma obrigação de revisão, não uma declaração de baixa.
 * O checkbox explicitamente marcado encerra a conferência; somente um bloqueio
 * identificado como ativo mantém uma pendência de regularização. */
export function isReviewBlockChecked(block:AdminClientBlockItem):boolean{
 return Boolean(block.checked&&block.status!=='bloqueado');
}

/** Todas as obrigações registradas na revisão, inclusive bloqueios e consulta. */
export function getReviewRequirements(
  task:Pick<ProcessTask,'category'|'adminCancellationData'>&Partial<Pick<ProcessTask,'documents'|'enterprise'|'loteamento'|'distratoData'>>, 
  conference:AdminConferenceData,
):Requirement[]{
  const resolved=new Set(conference.resolvedPendingIds||[]);
 const reopened=new Set(conference.reopenedPendingIds||[]);
 const isDone=(id:string,checked:boolean)=>!reopened.has(id)&&(checked||resolved.has(id));
  // A notificação (doc-10) é conferida pelo documento, não depende do
  // retorno do cartório ou de data/status de certidão no cadastro ADM.
  const toDocumentRequirement=(doc:NonNullable<AdminConferenceData['documents']>[number]):Requirement=>({
    id:pendingId('doc',doc.id),
    description:'Revisão — Documento: '+doc.name,
    done:doc.id==='doc-14'
      ?!doc.notApplicable&&isDone(pendingId('doc',doc.id),doc.checked)
      :isDone(pendingId('doc',doc.id),Boolean(doc.checked&&!doc.notApplicable)),
    waived:doc.id==='doc-14'?false:Boolean(doc.notApplicable),
    notes:doc.notes,
  });
  const documents=visibleConferenceDocuments(conference.documents||[],task.category);
  return [
    ...documents.filter(doc=>doc.id!=='doc-13'&&reviewDocumentApplies(task,doc.id)).map(toDocumentRequirement),
    ...(conference.rules||[])
      .filter(rule=>judicialReviewRuleApplies(rule,task.category)&&bilateralReviewRuleApplies(rule,task.category,conference.documents||[])&&rule.id!==RETIRED_OPEN_INSTALLMENTS_RULE_ID&&(rule.id!==ARAGUAINA_NOTICE_RULE_ID||isAraguainaReviewProcess(task))&&(task.category!=='Distrato Bilateral'||rule.ruleCategory!=='vistoria'))
      .map(rule=>({
        id:pendingId('rule',rule.id),
        description:'Revisão — Conferência: '+rule.title,
        done:isDone(pendingId('rule',rule.id),Boolean(rule.checked)),
        waived:Boolean(rule.notApplicable),
        notes:rule.notes,
      })),
    ...(reviewClientBlocksApply(task.category)?[{id:pendingId('consultation','client-blocks'),
      description:'Revisão — Realizar a consulta cadastral de bloqueios do cliente',
      done:isDone(pendingId('consultation','client-blocks'),Boolean(conference.hasClientBlockChecked)),
      waived:false},
    ...conferenceBlocksForProcess(task,conference.clientBlocks||[]).map(block=>({
      id:pendingId('block',block.code),
      description:'Revisão — Bloqueio: '+block.label,
      // Não exigir baixa fictícia para encerrar o item marcado.
      // Bloqueio explicitamente ativo continua pendente de regularização.
      done:isDone(pendingId('block',block.code),isReviewBlockChecked(block)),
      waived:Boolean(block.notApplicable),
      notes:block.notes,
    }))]:[]),
    // CAPYS encerra a conferência também na sequência de Pendências.
    // Preservar doc-13 mantém todos os IDs e as conclusões anteriores.
    ...documents.filter(doc=>doc.id==='doc-13').map(toDocumentRequirement),
  ];
}

/** Resolvida na aba Pendências: atualiza a própria Revisão sem simular comprovantes,
 * retorno cartorário ou baixa de bloqueios. A identificação é vinculada ao processo. */
export function resolveReviewPendingInConference(
  conference:AdminConferenceData,pendingIdValue:string
):AdminConferenceData{
  const known=[
    ...(conference.documents||[]).filter(doc=>doc.id!==RETIRED_DISTRATO_CHECKLIST_ID).map(doc=>pendingId('doc',doc.id)), 
    ...(conference.rules||[]).filter(rule=>rule.id!==RETIRED_OPEN_INSTALLMENTS_RULE_ID).map(rule=>pendingId('rule',rule.id)),
    ...(conference.clientBlocks||[]).map(block=>pendingId('block',block.code)),
    pendingId('consultation','client-blocks'),
  ];
  if(!known.includes(pendingIdValue))throw new Error('Pendência de revisão não encontrada. Atualize o processo.');
  return {
    ...conference,
    ...(pendingIdValue===INSPECTION_PHOTO_REQUIREMENT_ID?{documents:(conference.documents||[]).map(doc=>doc.id==='doc-14'?{...doc,checked:true,notApplicable:false}:doc)}:{}),
    resolvedPendingIds:[...new Set([...(conference.resolvedPendingIds||[]),pendingIdValue])],
    reopenedPendingIds:(conference.reopenedPendingIds||[]).filter(id=>id!==pendingIdValue),
  };
}

/** Não recria pendências concluídas, não duplica e retira dispensadas da lista ativa. */
export function synchronizeReviewPendings(
  task:ProcessTask,conference:AdminConferenceData,
  now=new Date().toISOString()
):PendingItem[]{
  const existing=task.pendings||[];
  const saved=new Map(existing.map(item=>[item.id,item]));
  const reopened=new Set(conference.reopenedPendingIds||[]);
  const idSet=new Set<string>();
  const mapped:PendingItem[]=[];
  const deadline=task.currentStageDeadlineAt&&Number.isFinite(Date.parse(task.currentStageDeadlineAt))
    ?task.currentStageDeadlineAt
    :new Date(Date.parse(now)+48*60*60*1000).toISOString();
  for(const requirement of getReviewRequirements(task,conference)){
    idSet.add(requirement.id);
    const prior=saved.get(requirement.id);
    if(!prior&&(requirement.done||requirement.waived))continue;
    const status=requirement.waived?'cancelada':requirement.done?'concluida':
      requirement.id===INSPECTION_PHOTO_REQUIREMENT_ID?'pendente':
      reopened.has(requirement.id)?'pendente':
      !prior||prior.status==='cancelada'?'pendente':prior.status;
    mapped.push({
      ...(prior||{
        id:requirement.id,
        description:requirement.description,
        assignee:task.currentAssignee||'A definir',
        createdAt:now,
        deadline,
        stageId:task.currentStageId,
        stageName:'Revisão',
      }),
      description:requirement.description,
      status,
      completedAt:status==='concluida'?(prior?.completedAt||now):undefined,
      notes:requirement.notes||prior?.notes,
    });
  }
  // Se uma regra deixou de se aplicar (ex.: distrato bilateral sem vistoria),
  // a pendência anterior é cancelada, preservando o registro para auditoria.
  return [
    ...existing.filter(item=>!item.id.startsWith('review-pending:')),
    ...mapped,
    ...existing.filter(item=>item.id.startsWith('review-pending:')&&!idSet.has(item.id))
      .map(item=>(isOutOfScopeClientBlockPending(task,item.id)||isObsoleteJudicialReviewPending(item.id,task.category)||item.id==='review-pending:doc:'+RETIRED_DISTRATO_CHECKLIST_ID||item.id===pendingId('doc',ADMIN_AR_DOCUMENT_ID)||item.id===pendingId('doc',ADMIN_COST_FORM_DOCUMENT_ID))&&item.status==='concluida'
        ?item:{...item,status:'cancelada' as const,completedAt:undefined}),
  ];
}

/**
 * Proteção transacional: mudar etapa nunca pode rebaixar uma pendência de
 * revisão terminal já confirmada pelo servidor, mesmo se a cópia do navegador
 * estiver obsoleta. Só protege status/completedAt do item, preservando outros
 * campos reconciliados, outros IDs e eventuais reaberturas SALVAS previamente.
 */
export function preserveTerminalReviewPendingStatusesOnStageChange(
 confirmed:readonly PendingItem[],proposed:readonly PendingItem[],
):PendingItem[]{
 const protectedIds=new Map(confirmed.filter(item=>item.id.startsWith('review-pending:')&&
   (item.status==='concluida'||item.status==='cancelada')).map(item=>[item.id,item]));
 return proposed.map(item=>{
  const saved=protectedIds.get(item.id);
  if(!saved||item.status===saved.status&&item.completedAt===saved.completedAt)return item;
  return {...item,status:saved.status,completedAt:saved.completedAt};
 });
}

/**
 * Mudança de etapa NUNCA reabre pendências de revisão já concluídas/dispensadas.
 * A transição pode apenas ENCERRAR itens ainda ativos que foram conferidos
 * ou dispensados no checklist salvo; não reproduz status "pendente" do
 * checklist sobre uma decisão terminal já confirmada no Firestore.
 *
 * Uma reabertura intencional continua exclusiva do salvamento da Revisão ou
 * da aba Pendências (synchronizeReviewPendings). A transição não inventa
 * exigências, não altera histórico/auditoria nem listas de outros módulos.
 */
export function preserveSavedReviewPendingStateOnStageChange(task:ProcessTask):ProcessTask{
 const conference=task.adminCancellationData?.conferenceData;
 const original=task.pendings||[];
 if(!conference||!original.some(p=>p.id.startsWith('review-pending:')))return task;
 const requirements=new Map(getReviewRequirements(task,conference).map(item=>[item.id,item]));
 let changed=false;
 const pendings=original.map(p=>{
  if(!p.id.startsWith('review-pending:'))return p;
  if(isOutOfScopeClientBlockPending(task,p.id)||isObsoleteJudicialReviewPending(p.id,task.category)||p.id==='review-pending:doc:'+RETIRED_DISTRATO_CHECKLIST_ID||p.id===pendingId('rule',RETIRED_OPEN_INSTALLMENTS_RULE_ID)||([ADMIN_AR_DOCUMENT_ID,ADMIN_COST_FORM_DOCUMENT_ID].some(id=>p.id===pendingId('doc',id)&&!reviewDocumentApplies(task,id)))){
   if(p.status==='concluida'||p.status==='cancelada')return p;
   changed=true;
   return {...p,status:'cancelada' as const,completedAt:undefined};
  }
  // Uma pendência finalizada na versão canônica só pode ser reaberta pela
  // ação explícita de salvar Revisão/Pendências. Avançar ou voltar etapa
  // não é autorização para invalidar essa decisão ou apagar completedAt.
  if(p.status==='concluida'||p.status==='cancelada')return p;
  const requirement=requirements.get(p.id);
  if(!requirement)return p;
  const nextStatus:PendingItem['status']=requirement.waived?'cancelada':requirement.done?'concluida':p.status;
  if(p.status===nextStatus)return p;
  changed=true;
  return {...p,status:nextStatus,
   completedAt:nextStatus==='concluida'
    ?(p.completedAt||conference.conferidoEm||task.currentStageStartedAt||new Date().toISOString())
    :undefined};
 });
 return changed?{...task,pendings}:task;
}

/** Exibe os registros salvos e a exigência automática de caminho para processos
 * legados ainda não editados. Não antecipa pendências de Revisão não salva.
 * A ausência do caminho é conferida nos dados atuais do processo. */
export function isInspectionPending(task:ProcessTask,item:PendingItem):boolean{
 const ids=['doc-14','doc-admin-inspection','doc-admin-inspection-sign'];
 if(ids.some(id=>item.id===pendingId('doc',id))||item.id===pendingId('rule','conf-3'))return true;
 const rules=task.adminCancellationData?.conferenceData?.rules||[];
 if(rules.some(rule=>rule.ruleCategory==='vistoria'&&item.id===pendingId('rule',rule.id)))return true;
 const description=(item.description||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 // Financial obligations such as payment of inspection fees are NOT exempt.
 return /\b(vistoria|vistoria fotografica)\b/.test(description)&&! /\b(custas?|pagamentos?|taxas?|restituicao|reembolso|abatimento|cobranca)\b/.test(description);
}
/** Projection only: do not rewrite historical confirmations or fabricate completion. */
export function effectiveInspectionPendings(task:ProcessTask,items:readonly PendingItem[],stages:Stage[]=[]):PendingItem[]{
 if(inspectionDeadlineApplies(task,stages))return [...items];
 return items.map(item=>(item.status==='pendente'||item.status==='em_andamento')&&isInspectionPending(task,item)?{...item,status:'cancelada' as const}:item);
}
export function pendingsWithSavedReview(task:ProcessTask,stages?:Stage[]):PendingItem[]{
 // O checklist legado deixou de ser requisito: ocultá-lo da lista ativa antes
 // mesmo de ocorrer um novo salvamento, preservando o registro no Firestore.
 const items=(synchronizeTaxControlDebtPending(synchronizeFolderPathPending(preserveSavedReviewPendingStateOnStageChange(task)),undefined,stages).pendings||[]).map(item=>
  (isOutOfScopeClientBlockPending(task,item.id)||isObsoleteJudicialReviewPending(item.id,task.category)||item.id==='review-pending:doc:'+RETIRED_DISTRATO_CHECKLIST_ID||item.id===pendingId('rule',RETIRED_OPEN_INSTALLMENTS_RULE_ID)||
   [ADMIN_AR_DOCUMENT_ID,ADMIN_COST_FORM_DOCUMENT_ID].some(id=>item.id===pendingId('doc',id)&&!reviewDocumentApplies(task,id))||
   (item.id===pendingId('doc',IMPROVEMENT_AUTHORIZATION_DOCUMENT_ID)&&!reviewDocumentApplies(task,IMPROVEMENT_AUTHORIZATION_DOCUMENT_ID))||
   (item.id===pendingId('doc',IMPROVEMENT_APPRAISAL_DOCUMENT_ID)&&!reviewDocumentApplies(task,IMPROVEMENT_APPRAISAL_DOCUMENT_ID))||
   (item.id===pendingId('rule',ARAGUAINA_NOTICE_RULE_ID)&&!isAraguainaReviewProcess(task)))&&
  (item.status==='pendente'||item.status==='em_andamento')
   ?{...item,status:'cancelada' as const}:item);
 // Without stage context this function is also used for persistence; preserve historical pending statuses.
 return stages?effectiveInspectionPendings(task,stageReviewPendings({...task,pendings:items},stages),stages):items;
}

/** Uma confirmação ou dispensa explícita prevalece sobre um marcador antigo de reabertura.
 * Mantém reaberturas de itens efetivamente desmarcados e não cria evidências.
 */
export function normalizeReviewReopenMarkers(task:ProcessTask,conference:AdminConferenceData):AdminConferenceData{
 const settled=new Set(getReviewRequirements(task,{...conference,reopenedPendingIds:[]}).filter(r=>r.done||r.waived).map(r=>r.id));
 return {...conference,reopenedPendingIds:(conference.reopenedPendingIds||[]).filter(id=>!settled.has(id))};
}
