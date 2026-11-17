import type {ProcessTask,CommentItem} from '../types';

/**
 * Índice explicativo de MOVIMENTAÇÃO REAL, distinto do índice cadastral de
 * semelhança. NÃO é probabilidade, não autoriza exclusão e não muda registros.
 * Eventos de criação automática não são tratados como progresso do processo.
 */
export type ProcessMovementEvidence={
 stageChanges:number;
 completedSlaTimers:number;
 slaInterruptions:number;
 authoredComments:number;
 documentEvents:number;
 pendingEvents:number;
 approvalEvents:number;
 paymentEvents:number;
 auditEvents:number;
 score:number;
 categories:number;
 reasons:string[];
};

export type DuplicatePreservationAdvice={
 recommendedId:string|null;
 status:'priorizar'|'conferencia_manual';
 preferred:ProcessMovementEvidence|null;
 first:ProcessMovementEvidence;
 second:ProcessMovementEvidence;
 rationale:string;
};

const list=<T>(value:readonly T[]|undefined|null):readonly T[]=>
 Array.isArray(value)?value:[];
const nonempty=(value:unknown)=>typeof value==='string'&&Boolean(value.trim());
const isSystemComment=(comment:CommentItem):boolean=>{
 const author=[comment.authorId,comment.authorName,comment.authorRole]
  .filter(nonempty).join(' ').normalize('NFD')
  .replace(/[\u0300-\u036f]/g,'').toUpperCase();
 return /\b(SISTEMA|SYSTEM|BOT|AUTOMACAO|AUTOMATICO)\b/.test(author)||
  /^ft-generated-/i.test(comment.id||'');
};
const authoredCommentCount=(task:ProcessTask):number=>{
 let count=0;
 const walk=(items:readonly CommentItem[])=>{
  for(const comment of items){
   const autoRegistration=/^comm-(?:init|official)-/i.test(comment.id||'')||
    /^processo cadastrado na categoria\b/i.test((comment.content||'').trim())||
    Boolean(task.generatedProcessComment&&comment.content===task.generatedProcessComment);
   // A criação grava dois comentários em nome de um usuário; somente suas
   // edições efetivas ou comentários posteriores representam movimentação.
   if(nonempty(comment.content)&&!isSystemComment(comment)&&
     (!autoRegistration||Boolean(comment.editedAt)))count++;
   if(comment.replies?.length)walk(comment.replies);
  }
 };
 walk(list(task.comments));
 return count;
};
const eventCount=(count:number,limit:number)=>Math.min(Math.max(count,0),limit);
const initialAudit=/^(?:cadastro|criacao|criação|importacao|importação|sincronizacao inicial|sincronização inicial|processo criado|reserva de numero)/i;
const meaningfulAudit=/etapa|transfer|respons[aá]vel|sla|pausa|retom|coment|aprov|document|anexo|pend[eê]n|pagamento|revis[aã]o|edi[cç][aã]o|altera[cç][aã]o|confer[eê]ncia/i;

/**
 * Pontos privilegiam mudança de etapa, SLA finalizado, aprovações e pagamento.
 * Listas de comentários e auditoria são limitadas para evitar que volume de
 * logs repetidos supere uma trilha operacional substantiva.
 */
export function processMovementEvidence(task:ProcessTask):ProcessMovementEvidence{
 const history=list(task.history);
 const timers=list(task.timers);
 const documents=list(task.documents);
 const pendings=list(task.pendings);
 const approvals=list(task.approvals);
 const audits=list(task.auditLogs);
 const stageChanges=history.filter(item=>
  nonempty(item.previousStageName)&&nonempty(item.newStageName)&&
  item.previousStageName.trim()!==item.newStageName.trim()&&
  !/^(?:cria[cç][aã]o|abertura|cadastro)$/i.test(item.previousStageName.trim())
 ).length;
 // O timer em andamento criado no cadastro NÃO representa uma passagem.
 const completedSlaTimers=timers.filter(item=>
  item.status==='concluido_no_prazo'||item.status==='concluido_com_atraso'||
  item.status==='concluido_sem_afericao'||
  Boolean(item.endedAt&&item.status!=='cancelado')
 ).length;
 const slaInterruptions=(Number(task.slaPause?.totalPausedMs||0)>0||
  Boolean(task.slaPause?.pausedAt)?1:0)+
  history.filter(item=>/paus|retom/i.test(item.reason||'')).length;
 const authoredComments=authoredCommentCount(task);
 const documentEvents=documents.length+documents.reduce((sum,doc)=>
  sum+Math.max(0,list(doc.versionHistory).length-1),0);
 const pendingEvents=pendings.filter(item=>
  item.status!=='pendente'||Boolean(item.completedAt)||nonempty(item.notes)
 ).length;
 const approvalEvents=approvals.filter(item=>nonempty(item.decision)&&nonempty(item.decidedAt)).length;
 const paymentEvents=task.payment?(
  (nonempty(task.payment.requestedAt)?1:0)+
  (nonempty(task.payment.approvedAt)?1:0)+
  (nonempty(task.payment.paidAt)?1:0)
 ):0;
 const auditEvents=audits.filter(item=>{
  const action=(item.action||'').trim();
  return !initialAudit.test(action)&&meaningfulAudit.test(action);
 }).length;
 const metrics=[
  {count:stageChanges,cap:15,weight:20,label:'mudança(s) efetivas de etapa'},
  {count:completedSlaTimers,cap:15,weight:12,label:'ciclo(s) de SLA encerrado(s)'},
  {count:slaInterruptions,cap:6,weight:7,label:'pausa(s)/retomada(s) de SLA'},
  {count:authoredComments,cap:16,weight:5,label:'comentário(s) de usuário'},
  {count:documentEvents,cap:12,weight:7,label:'documento(s) e versão(ões)'},
  {count:pendingEvents,cap:10,weight:7,label:'pendência(s) movimentada(s)'},
  {count:approvalEvents,cap:10,weight:17,label:'decisão(ões) de aprovação'},
  {count:paymentEvents,cap:3,weight:18,label:'evento(s) de pagamento'},
  {count:auditEvents,cap:10,weight:2,label:'registro(s) de auditoria operacional'},
 ];
 const reasons=metrics.filter(item=>item.count>0).map(item=>`${item.count} ${item.label}`);
 return {
  stageChanges,completedSlaTimers,slaInterruptions,authoredComments,
  documentEvents,pendingEvents,approvalEvents,paymentEvents,auditEvents,
  score:metrics.reduce((sum,item)=>sum+eventCount(item.count,item.cap)*item.weight,0),
  categories:metrics.filter(item=>item.count>0).length,
  reasons,
 };
}

/**
 * Recomendação conservadora de registro a preservar:
 * 1. Histórico operacional comprovado vence cadastro automático vazio.
 * 2. Entre dois históricos efetivos, exigir vantagem relevante e inequívoca.
 * 3. Empate ou pouca diferença = conferência humana obrigatória.
 * Não escolher pelo ID, ordem no CSV, data ou número de processo.
 */
export function adviseDuplicatePreservation(
 firstTask:ProcessTask,secondTask:ProcessTask,
):DuplicatePreservationAdvice{
 const first=processMovementEvidence(firstTask);
 const second=processMovementEvidence(secondTask);
 const base={first,second};
 if(first.score===0&&second.score===0)return {
  ...base,recommendedId:null,preferred:null,status:'conferencia_manual',
  rationale:'Nenhum processo possui movimentação operacional comprovada; conferir documentos e origem antes de escolher qual preservar.',
 };
 if(first.score===second.score)return {
  ...base,recommendedId:null,preferred:null,status:'conferencia_manual',
  rationale:'Históricos equivalentes; conferir manualmente os registros e não excluir nenhum automaticamente.',
 };
 const stronger=first.score>second.score?first:second;
 const weaker=first.score>second.score?second:first;
 const task=first.score>second.score?firstTask:secondTask;
 const substantial=weaker.score===0||
  (stronger.score-weaker.score>=15&&stronger.score>=weaker.score*1.3);
 if(!substantial)return {
  ...base,recommendedId:null,preferred:null,status:'conferencia_manual',
  rationale:'Ambos possuem movimentações relevantes e a diferença não é suficiente para priorização automática. Conferir ambos os históricos.',
 };
 return {
  ...base,recommendedId:task.id,preferred:stronger,status:'priorizar',
  rationale:`Priorizar preservação do processo ${task.processNumber||task.id}: ${stronger.reasons.join('; ')}. Revisar os dois registros antes de qualquer exclusão ou arquivamento.`,
 };
}
