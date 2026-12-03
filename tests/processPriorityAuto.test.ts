import assert from 'node:assert/strict';
import type {ProcessTask,Stage} from '../src/types';
import {resolveProcessPriority,resolveAutomaticProcessPriority} from '../src/utils/processPriority';
import {orderProcesses} from '../src/utils/processOrder';

const now=new Date('2026-11-18T12:00:00Z');
const stages=[{id:'em-conferencia',name:'Em Conferência',order:1},
 {id:'encerrado',name:'Concluído',order:9,isFinal:true}] as Stage[];
const make=(changes:Partial<ProcessTask>={}):ProcessTask=>({
 id:'p-1',category:'Distrato Unilateral',currentStageId:'em-conferencia',
 expectedEndAt:'2026-11-17T12:00:00Z',priority:'normal', ...changes,
} as ProcessTask);
const photo=(date:string)=>({inspectionPhotoDate:date} as ProcessTask['adminCancellationData']);
const priority=(task:ProcessTask,clock=now)=>resolveProcessPriority(task,stages,clock);

// Prazo de vistoria = fotografia + 30 dias: a data de conclusão NÃO determina a prioridade.
const base=make({adminCancellationData:photo('2026-11-10')}); // prazo 10/12: 22 dias
assert.equal(priority(base).level,'baixa');
assert.equal(priority(base).source,'vistoria');
assert.equal(priority(base).deadline,'2026-12-10');
assert.equal(priority(base).automaticLevel,'baixa');
assert.equal(priority(base).overridden,false);

// Em processo sem primeira parcela, o pagamento único pode ser referência.
const withPayment={...base,paymentDate:'2026-11-22'};
assert.equal(priority(withPayment).level,'alta');
assert.equal(priority(withPayment).source,'pagamento');
assert.equal(priority(withPayment).daysRemaining,4);

// Havendo primeira parcela, ela substitui pagamento genérico, IPTU/custas e conclusão.
const firstRefund=make({
 paymentDate:'2026-11-18',
 expectedEndAt:'2026-11-10T12:00:00Z',
 paymentAllocations:{costs:{paymentDate:'2026-11-15',paymentProcessNumber:'C'}},
 adminCancellationData:{inspectionPhotoDate:'2026-11-10',
  refundInstallmentsCount:4,refundFirstDueDate:'2026-11-20'} as ProcessTask['adminCancellationData'],
});
assert.equal(priority(firstRefund).source,'pagamento');
assert.equal(priority(firstRefund).deadline,'2026-11-20');
assert.equal(priority(firstRefund).daysRemaining,2);
assert.equal(priority(firstRefund).level,'urgente');
const postponed={...firstRefund,adminCancellationData:{
 ...firstRefund.adminCancellationData!,refundFirstDueDate:'2026-12-30'}};
assert.equal(priority(postponed).source,'vistoria',
 'Ao adiar a primeira parcela, o vencimento da vistoria define a prioridade');
assert.equal(priority(postponed).level,'baixa');
assert.equal(priority({...firstRefund,paymentDate:'2026-11-12'}).deadline,'2026-11-20',
 'Pagamento genérico não substitui a primeira parcela cadastrada');

// O prazo de vistoria pode prevalecer mesmo com parcelamento.
const overdueInspection={...firstRefund,adminCancellationData:{
 ...firstRefund.adminCancellationData!,inspectionPhotoDate:'2026-10-18',
 refundFirstDueDate:'2026-11-29'}};
assert.equal(priority(overdueInspection).source,'vistoria');
assert.equal(priority(overdueInspection).deadline,'2026-11-17');
assert.equal(priority(overdueInspection).level,'urgente');

// Parcela inicial de acordo jurídico entra no cálculo; parcelas seguintes e advogado não.
const agreement=make({
 category:'Acordo Jurídico',paymentDate:'2026-11-19',
 agreementData:{installmentsCount:3,firstDueDate:'2026-11-25',
  applicantInstallments:[
   {number:1,dueDate:'2026-11-25',amount:100,status:'Pendente'},
   {number:2,dueDate:'2026-11-20',amount:100,status:'Pendente'},
  ],lawyerFirstDueDate:'2026-11-18'} as ProcessTask['agreementData'],
});
assert.equal(priority(agreement).deadline,'2026-11-25');
assert.equal(priority(agreement).level,'alta');
assert.equal(priority({...agreement,agreementData:{
 ...agreement.agreementData!,applicantInstallments:[
  {number:1,dueDate:'2026-11-25',amount:100,status:'Pago'},
  {number:2,dueDate:'2026-11-20',amount:100,status:'Pendente'},
 ]}}).source,null,'Primeira parcela já paga não deve ficar vencida');
assert.equal(priority(make({paymentDate:undefined,expectedEndAt:'2026-11-17T12:00:00Z'})).source,null,
 'Sem vistoria ou pagamento a conclusão geral não cria urgência');
assert.equal(priority(make({paymentDate:'2026-02-30',expectedEndAt:''})).level,'normal');

// Ajuste manual prevalece mesmo que os vencimentos mudem; automático ainda é calculado.
const manual={...firstRefund,priorityOverride:'baixa' as const};
assert.equal(priority(manual).level,'baixa');
assert.equal(priority(manual).automaticLevel,'urgente');
assert.equal(priority(manual).overridden,true);
assert.match(priority(manual).reason,/Ajustada manualmente/);
assert.equal(priority({...manual,adminCancellationData:{
 ...manual.adminCancellationData!,refundFirstDueDate:'2026-12-26'}}).level,'baixa');
const reset={...manual,priorityOverride:undefined};
assert.equal(priority(reset).level,'urgente','Voltar ao automático restaura prazo calculado');
assert.deepEqual(resolveAutomaticProcessPriority(manual,stages,now),
 resolveAutomaticProcessPriority(reset,stages,now),'Override não altera os prazos usados');

// Mudança de dia altera a sugestão automaticamente sem mexer no Firestore.
assert.equal(priority(withPayment,new Date('2026-11-21T12:00:00Z')).level,'urgente');
assert.equal(priority(make({currentStageId:'encerrado',paymentDate:'2026-11-14'})).level,'baixa');
assert.equal(priority(make({isArchived:true,paymentDate:'2026-11-14'})).level,'baixa');

// Listagem e ordenação respeitam a preferência manual exibida no Controle de SLA.
const urgent=make({id:'urgent',paymentDate:'2026-11-19',priority:'baixa'});
const manuallyLow=make({id:'manual',paymentDate:'2026-11-18',priorityOverride:'baixa',priority:'urgente'});
assert.deepEqual(orderProcesses([manuallyLow,urgent],'priority',stages,now).map(x=>x.id),
 ['urgent','manual']);
assert.equal(manuallyLow.priority,'urgente','Ordenação não altera dados armazenados');
console.log('Prioridade: vistoria, primeira parcela, pagamento único, ajuste manual, SLA, datas e ordem OK.');

assert.equal(priority(make({paymentDate:'2026-11-18'})).source,null,'Na data prevista, o marco operacional encerra automaticamente');
assert.equal(priority(make({paymentDate:'2026-11-17'})).source,null,'Datas anteriores não geram risco de pagamento');
assert.equal(priority(firstRefund,new Date('2026-11-20T12:00:00-03:00')).source,'vistoria','Vistoria permanece após confirmação por data');
assert.equal(priority(agreement,new Date('2026-11-25T12:00:00-03:00')).source,null,'Primeira parcela do acordo confirmada por calendário');
