import assert from 'node:assert/strict';
import type {ProcessTask, Stage} from '../src/types';
import {resolveProcessPriority} from '../src/utils/processPriority';
import {orderProcesses} from '../src/utils/processOrder';

// Fixa o relógio para garantir que dias restantes sejam calculados
// pelo calendário e que o prazo mais próximo prevaleça sobre o anterior.
const now=new Date('2026-11-18T12:00:00Z');
const make=(overrides:Partial<ProcessTask>={}):ProcessTask=>({
  category:'Distrato Unilateral',currentStageId:'em-conferencia',
  expectedEndAt:'2026-12-20T12:00:00Z',
  approvals:[],
  ...overrides,
} as ProcessTask);
const stages=[{id:'em-conferencia',name:'Em Conferência',order:1},
  {id:'encerrado',name:'Concluído',order:9,isFinal:true}] as Stage[];
const priority=(task:ProcessTask,date=now)=>resolveProcessPriority(task,stages,date);
const photo=(date:string)=>({inspectionPhotoDate:date} as ProcessTask['adminCancellationData']);

// Prazos de vistoria de 30 dias devem concorrer com pagamento e conclusão.
const base=make({adminCancellationData:photo('2026-11-10')}); // vistoria vence em 22 dias
assert.equal(priority(base).level,'baixa');
assert.equal(priority(base).source,'vistoria');
const withPayment={...base,paymentDate:'2026-11-22'};
assert.equal(priority(withPayment).level,'alta');
assert.equal(priority(withPayment).daysRemaining,4);
assert.equal(priority(withPayment).source,'pagamento');
assert.equal(priority({...withPayment,paymentDate:'2026-11-19'}).level,'urgente',
  'A data de pagamento alterada deve atualizar o resultado sem recarregar');
assert.equal(priority({...withPayment,paymentDate:'2026-12-30'}).source,'vistoria',
  'Depois de adiar o pagamento, a vistoria volta a determinar a prioridade');

// Uma vistoria ainda mais próxima supera o pagamento, independentemente da ordem.
const nearInspection={...withPayment,adminCancellationData:photo('2026-10-21')};
assert.equal(priority(nearInspection).source,'vistoria');
assert.equal(priority(nearInspection).level,'urgente');
assert.equal(priority(nearInspection).daysRemaining,2);

// Vencimento/atraso é urgente, mas prazo fictício ou ausente não deve sê-lo.
assert.equal(priority(make({expectedEndAt:'2026-11-16T12:00:00Z'})).level,'urgente');
assert.equal(priority(make({expectedEndAt:'',paymentDate:'2026-02-30'})).level,'normal');
assert.equal(priority(make({expectedEndAt:'',adminCancellationData:photo('')})).source,null);

// Quando o relógio avança sem modificar o objeto, o prazo é reavaliado.
assert.equal(priority(withPayment,new Date('2026-11-21T12:00:00Z')).level,'urgente');
assert.equal(priority(withPayment,new Date('2026-11-18T12:00:00Z')).level,'alta');

// Após quitação principal, IPTU/custas ainda pendentes mantêm sua prioridade.
const paid=make({paymentDate:'2026-11-18',
  payment:{status:'pago',paidAt:'2026-11-18'} as ProcessTask['payment'],
  paymentAllocations:{iptu:{paymentDate:'2026-11-19',paymentProcessNumber:'X',scheduleConfirmed:true}},
});
assert.equal(priority(paid).source,'pagamento');
assert.equal(priority(paid).level,'urgente');
assert.equal(priority({...paid,paymentAllocations:{}}).level,'baixa');

// Processos concluídos/arquivados não geram urgência por datas anteriores.
assert.equal(priority(make({currentStageId:'encerrado',paymentDate:'2026-11-15'})).level,'baixa');
assert.equal(priority(make({isArchived:true,paymentDate:'2026-11-15'})).level,'baixa');

// A lista usa o mesmo nível derivado, não o valor antigo no Firestore.
const late=make({id:'late',priority:'baixa',paymentDate:'2026-11-19'});
const distant=make({id:'distant',priority:'urgente',paymentDate:'2026-12-18'});
const ordered=orderProcesses([distant,late],'priority',stages,now);
assert.deepEqual(ordered.map(task=>task.id),['late','distant']);
assert.equal(late.priority,'baixa','Ordenação nunca deve mutar dados compartilhados');

console.log('Prioridade automática por menor vencimento, atualização imediata, pagamentos independentes e ordenação: OK.');
