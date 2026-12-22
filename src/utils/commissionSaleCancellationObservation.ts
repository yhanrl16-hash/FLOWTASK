import type {CommentItem,ProcessTask,Stage,PendingItem} from '../types';

/** Orientação operacional: não representa confirmação nem execução automática no sistema externo. */
export const COMMISSION_SALE_CANCELLATION_OBSERVATION =
  'MARCAR NO SISTEMA A VENDA DA COMISSÃO COMO CANCELADA.';

export const COMMISSION_SALE_CANCELLATION_PREFIX = '[OBSERVAÇÃO APÓS APROVAÇÃO]';

/** Evita duplicar a mesma observação em aprovações repetidas. */
export function hasCommissionSaleCancellationObservation(comments:Pick<CommentItem,'content'>[]|undefined):boolean {
  return (comments||[]).some(item=>item.content.includes(COMMISSION_SALE_CANCELLATION_PREFIX));
}

/**
 * A observação visual pertence exclusivamente às etapas explicitamente
 * marcadas como "Etapa de aprovação" no cadastro de etapas.
 * Aprovações no histórico e nomes de etapas não ativam o aviso em outras áreas.
 */
export function shouldShowCommissionObservationInStage(
 task:Pick<ProcessTask,'currentStageId'>,
 stages:readonly Stage[]
):boolean {
 return stages.some(stage=>stage.id===task.currentStageId&&stage.isApprovalStage===true);
}

/** Uma conclusão manual não equivale, por si só, a uma aprovação.
 * A última decisão expressa prevalece sobre decisões históricas.
 */
export function hasCurrentProcessApproval(
 task:Pick<ProcessTask,'approvals'|'currentStageId'>,
 stages:Stage[]
):boolean {
 const approvals=task.approvals||[];
 if(approvals.length){
  const latest=approvals.reduce((chosen,item)=>
   (Date.parse(item.decidedAt)||0)>=(Date.parse(chosen.decidedAt)||0)?item:chosen
  );
  return latest.decision==='aprovado';
 }
 const stage=stages.find(item=>item.id===task.currentStageId);
 return Boolean(stage && /^(aprovad[oa]s?|processo aprovado)$/i.test(stage.name.trim()));
}

export const COMMISSION_SALE_CANCELLATION_PENDING_ID='post-approval:commission-sale-cancellation';
const normalizedLabel=(value:string)=>value.trim().normalize('NFC').replace(/\s+/g,' ').replace(/\.$/,'').toLocaleUpperCase('pt-BR');
/** Só chamar em um evento factual de aprovação autorizado. A etapa isolada,
 * o aviso e a leitura da lista não constituem aprovação.
 * O ID permanece o mesmo em rodadas futuras e não há migração histórica. */
export function ensureCommissionSaleCancellationPending(task:ProcessTask,at:string):ProcessTask{
 if(!Number.isFinite(Date.parse(at)))return task;
 const items=task.pendings||[];
 if(items.some(p=>p.id===COMMISSION_SALE_CANCELLATION_PENDING_ID||
  normalizedLabel(p.description||'')===normalizedLabel(COMMISSION_SALE_CANCELLATION_OBSERVATION)))return task;
 return {...task,pendings:[...items,{
  id:COMMISSION_SALE_CANCELLATION_PENDING_ID,description:COMMISSION_SALE_CANCELLATION_OBSERVATION,
  assignee:task.currentAssignee||'A definir',...(task.currentAssigneeId?{assigneeId:task.currentAssigneeId}:{}),
  createdAt:at,deadline:'',status:'pendente',stageId:task.currentStageId,
 }]};
}
/** A pendência persistida não pode ser apagada, dispensada ou reaberta por
 * edição genérica de um processo. Conclusão manual com data é a única baixa.
 * Preserva o status confirmado do servidor sem alterar outras pendências. */
export function preserveCommissionSaleCancellationPending(current:ProcessTask,next:ProcessTask):ProcessTask{
 const old=(current.pendings||[]).find(p=>p.id===COMMISSION_SALE_CANCELLATION_PENDING_ID);
 if(!old)return next;
 const items=next.pendings||[];
 const item=items.find(p=>p.id===old.id);
 const active=(p:PendingItem)=>p.status==='pendente'||p.status==='em_andamento';
 let preserved:PendingItem;
 if(!item)preserved=old;
 else if(old.status==='concluida')preserved={...item,status:'concluida',completedAt:old.completedAt,description:old.description};
 else if(item.status==='concluida'&&Number.isFinite(Date.parse(item.completedAt||'')))preserved={...item,description:old.description};
 else if(active(item))preserved={...item,description:old.description,completedAt:old.completedAt};
 else preserved=old;
 if(item&&JSON.stringify(item)===JSON.stringify(preserved))return next;
 return {...next,pendings:item?items.map(p=>p.id===old.id?preserved:p):[...items,preserved]};
}
