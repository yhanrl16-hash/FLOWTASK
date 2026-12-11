import type {ProcessTask,Stage} from '../types';
import {allowsFinanceArchiveProtocol} from './documentMedium';
import {isArchiveFinanceStage} from './archiveStageCatalog';
import {hasRecordedArchiveTransition} from './processNavigationCounts';
import {missingArchiveRequirements} from './postApprovalRequirements';
import {getAdministrativeRefund} from './refundDeductions';
import {isTaskCanceled} from './sla';
import {confirmedArchiveDelivery} from './myPendingTasks';
import {processPaymentSources} from './processPaymentSources';
import {resolvePaymentAllocations,isPaymentScheduleConfirmed} from './paymentAllocations';
import {hasRegisteredPaymentData} from './paymentEntries';

const cents=(n:unknown)=>typeof n==='number'&&Number.isFinite(n)?Math.max(0,Math.round(n*100)):0;
const normalize=(v:string|undefined)=>(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
const paymentKind=(sourceId:string|undefined,purpose:string|undefined)=>{
 if(sourceId==='iptu'||sourceId==='costs')return sourceId;
 if(/^(?:refund|applicant):\d+$/.test(sourceId||''))return 'provisioned';
 if(/^lawyer:\d+$/.test(sourceId||''))return 'lawyer';
 const p=normalize(purpose);
 if(/^(?:iptu|iptu\s*\/\s*taxas|iptu e taxas|tributos|lixo|taxa de lixo)$/.test(p))return 'iptu';
 if(/^(?:custas|custas de iptu|custas de cartorio|notificacao via cartorio)$/.test(p))return 'costs';
 if(/^(?:provisionado|restituicao(?: (?:ao titular|do titular|do requerente|do cliente))?)$/.test(p))return 'provisioned';
 if(/^honorarios/.test(p))return 'lawyer';
 return '';
};
/** Fila documental: um pagamento positivo, com referência e data no MESMO
 * registro, basta. Não exigir conciliação de todas as parcelas. Registros
 * detalhados prevalecem sobre seus espelhos administrativos, inclusive cancelados. */
export function financeDispatchPaymentState(task:ProcessTask):{amountCents:number;complete:boolean;paymentReferences:string[]}{
 const entries=task.paymentEntries||[];
 const seenIds=new Set<string>(),seenRecords=new Set<string>();
 let amountCents=0;
 const references=new Map<string,string>();
 const add=(amount:number,reference:string)=>{if(amount<=0)return;amountCents+=amount;const value=reference.trim();if(value&&!references.has(normalize(value)))references.set(normalize(value),value);};
 for(const row of entries){
  if(!hasRegisteredPaymentData(row)||seenIds.has(row.id))continue;
  const signature=JSON.stringify([row.sourceId||'',normalize(row.purpose),row.parcel?.trim(),normalize(row.processNumber),row.plannedDate||row.paidDate,row.amountCents]);
  if(seenRecords.has(signature))continue;
  seenIds.add(row.id);seenRecords.add(signature);add(row.amountCents,row.processNumber);
 }
 // A existência de um vínculo detalhado, mesmo cancelado/incompleto,
 // impede reutilizar o espelho daquela obrigação como outro pagamento.
 let sources:ReturnType<typeof processPaymentSources>=[];
 try{sources=processPaymentSources(task);}catch{/* Um pagamento explícito continua válido. */}
 const sourceIds=new Set(sources.map(row=>row.id));
 const represented=(id:string,purpose:string)=>{
  const kind=paymentKind(id,purpose);
  return entries.some(row=>row.sourceId===id||
   ((!row.sourceId||!sourceIds.has(row.sourceId))&&!!kind&&paymentKind(row.sourceId,row.purpose)===kind));
 };
 for(const row of sources){
  if(!represented(row.id,row.purpose)&&row.amountCents>0&&isPaymentScheduleConfirmed({paymentDate:row.dueDate,paymentProcessNumber:row.processNumber}))
   add(row.amountCents,row.processNumber);
 }
 // Compatibilidade com alocações salvas antes da introdução de paymentEntries.
 // Usar valor da origem oficial quando existir; nunca atribuir um valor por
 // causa da simples presença de data ou número. Não reconstruir parcelas.
 const allocations=resolvePaymentAllocations(task);
 let official:ReturnType<typeof getAdministrativeRefund>|undefined;
 try{official=getAdministrativeRefund(task);}catch{/* Sem cálculo confirmado. */}
 for(const [key,number] of [['iptu',1],['costs',2],['provisioned',3]] as const){
  const row=allocations[key];
  if(!isPaymentScheduleConfirmed(row)||sources.some(source=>paymentKind(source.id,source.purpose)===key)||
   entries.some(entry=>paymentKind(entry.sourceId,entry.purpose)===key))continue;
  if(key==='provisioned'&&(task.adminCancellationData?.refundInstallmentsCount||0)>1)continue;
  const officialAmount=task.category==='Acordo Jurídico'?
   (key==='iptu'?task.agreementData?.iptuPaymentAmount:key==='provisioned'?task.agreementData?.netAmountToReceive:undefined):
   official?.allocationRows.find(item=>item.number===number)?.amount;
  add(cents(officialAmount??row.amount),row.paymentProcessNumber);
 }
 return {amountCents,complete:amountCents>0,paymentReferences:[...references.values()]};
}
export function financeDispatchAmount(task:ProcessTask):number{return financeDispatchPaymentState(task).amountCents/100;}
export const financeRemittances=(task:ProcessTask)=>(task.remittances||[]).filter(row=>row.destination==='Depto Financeiro'||row.destination==='Arquivo & Financeiro');
export const financeQueueRequested=(task:ProcessTask)=>Boolean(task.financeQueueRequest&&task.financeQueueRequest.stageId===task.currentStageId&&task.financeQueueRequest.stageStartedAt===(task.currentStageStartedAt||''));
const financeTaskCanceled=(task:ProcessTask,stages:Stage[])=>isTaskCanceled(task.currentStageId,stages)||/^(?:processo )?cancelad[oa]s?$/i.test(stages.find(s=>s.id===task.currentStageId)?.name.trim()||'');
function financeDispatchReady(task:ProcessTask,stages:Stage[],archiveDeliveryInSameTransaction=false):boolean{
 const stage=stages.find(s=>s.id===task.currentStageId);
 const doubleRouting=isArchiveFinanceStage(stage)&&hasRecordedArchiveTransition(task,stage)&&missingArchiveRequirements(task).length===0;
 return allowsFinanceArchiveProtocol(task)&&!financeTaskCanceled(task,stages)&&
  (archiveDeliveryInSameTransaction||Boolean(confirmedArchiveDelivery(task))||doubleRouting||(financeQueueRequested(task)&&(task.financeQueueRequest?.kind==='return'||missingArchiveRequirements(task).length===0)))&&financeDispatchPaymentState(task).complete;
}
export function financeDispatchEligible(task:ProcessTask,stages:Stage[]):boolean{return financeDispatchReady(task,stages);}
export function financeDispatchBuckets(tasks:readonly ProcessTask[],stages:Stage[]){
 const pending:ProcessTask[]=[],sent:ProcessTask[]=[];
 const seen=new Set<string>();
 for(const task of tasks){
  if(!task.id||seen.has(task.id))continue;
  seen.add(task.id);
  // Histórico de remessa já registrada não pode ser apagado por alteração posterior.
  if(financeRemittances(task).length)sent.push(task);
  else if(allowsFinanceArchiveProtocol(task)&&(financeDispatchEligible(task,stages)||(!financeTaskCanceled(task,stages)&&financeQueueRequested(task)&&task.financeQueueRequest?.kind==='return')))pending.push(task);
 }
 return {pending,sent};
}
export function assertFinanceDispatch(task:ProcessTask,stages:Stage[],batchId:string,archiveDeliveryInSameTransaction=false){
 if(financeRemittances(task).some(row=>row.batchId===batchId))return;
 if(!allowsFinanceArchiveProtocol(task))throw Error('Processo digital não integra o protocolo de arquivo financeiro. Utilize o Arquivo Geral, se necessário.');
 if((task.remittances||[]).some(row=>row.batchId===batchId))throw Error('Protocolo já utilizado para outro destino.');
 if(financeRemittances(task).length)throw Error('Processo já encaminhado ao Financeiro. Consulte a remessa existente.');
 if(!financeDispatchReady(task,stages,archiveDeliveryInSameTransaction))throw Error('Financeiro: exige encaminhamento válido do Arquivo, etapa ARQUIVO/FINANCEIRO ou vínculo financeiro autorizado, além de pagamento superior a R$ 0,00 com número e data válidos.');
 if(!task.processNumber?.trim())throw Error('Financeiro: informe o número do processo cadastrado.');
}
