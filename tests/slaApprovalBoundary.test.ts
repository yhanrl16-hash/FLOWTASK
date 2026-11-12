import assert from 'node:assert/strict';
import type {ProcessTask,Stage} from '../src/types';
import {calculateProcessSLA,isStageAfterApproval,isTaskSlaExempt} from '../src/utils/sla';

const stages=[
 {id:'start',name:'Conferência',order:1},
 {id:'approval-wait',name:'Aguardando Aprovação Superior',order:2,isApprovalStage:true},
 {id:'approval',name:'Em Aprovação',order:3,isApprovalStage:true},
 {id:'financial',name:'Programação Financeira',order:4},
 {id:'pay',name:'Encaminhado p/ Pagamento',order:5},
 {id:'archive',name:'Arquivo',order:6},
] as Stage[];
const task={
 currentStageId:'start',currentStageStartedAt:'2026-11-01T08:00:00.000Z',
 approvals:[],completionRegistration:undefined,
} as unknown as ProcessTask;
const now=new Date('2026-11-04T12:00:00.000Z');
const inStage=(id:string)=>({...task,currentStageId:id});
assert.equal(isTaskSlaExempt(inStage('start'),stages),false,'Conferência tem SLA');
assert.equal(isTaskSlaExempt(inStage('approval-wait'),stages),false,'Aguardando aprovação tem SLA');
assert.equal(isTaskSlaExempt(inStage('approval'),stages),false,'Em aprovação tem SLA até decisão');
assert.equal(calculateProcessSLA(inStage('approval'),stages,now).isOverdue,true,'SLA vence durante a aprovação');
for(const id of ['financial','pay','archive']){
 assert.equal(isStageAfterApproval(id,stages),true,id);
 assert.equal(isTaskSlaExempt(inStage(id),stages),true,id+' não tem vencimento');
 const result=calculateProcessSLA(inStage(id),stages,now);
 assert.equal(result.isOverdue,false,'Etapa posterior não está vencida');
 assert.equal(result.delayMs,0,'Sem atraso novo');
 assert.equal(result.remainingMs,0,'Sem contagem regressiva');
 assert.equal(result.statusLabel,'Sem SLA — após aprovação');
 assert.ok(result.elapsedMs>48*60*60*1000,'Tempo da etapa continua mensurado');
 assert.notEqual(result.formattedElapsed,'0h 00min 00s');
}
const noSlaStages=stages.map(stage=>stage.id==='start'?{...stage,countsSla:false}:stage);
assert.equal(isTaskSlaExempt(inStage('start'),noSlaStages),true,'Etapa desativada não cobra SLA');
const withoutSla=calculateProcessSLA(inStage('start'),noSlaStages,now);
assert.equal(withoutSla.isOverdue,false,'Etapa sem SLA não aparece como vencida');
assert.equal(withoutSla.remainingMs,0,'Etapa sem SLA não mostra contagem regressiva');
assert.equal(withoutSla.statusLabel,'Sem SLA — etapa configurada');
assert.ok(withoutSla.elapsedMs>0,'Etapa sem SLA continua registrando tempo');
assert.equal(isTaskSlaExempt(inStage('start'),stages),false,'Ausência de opção mantém SLA legado');
const enabledAfterApproval=stages.map(stage=>stage.id==='financial'?{...stage,countsSla:true}:stage);
assert.equal(isTaskSlaExempt(inStage('financial'),enabledAfterApproval),true,'Após aprovação continua sem vencimento');
const approved={...inStage('approval'),approvals:[{id:'a1',deciderName:'Gestor',decision:'aprovado',justification:'OK',decidedAt:'2026-11-03T12:00:00.000Z',stageName:'Em Aprovação'}]} as ProcessTask;
assert.equal(isTaskSlaExempt(approved,stages),true,'Aprovação concluída não vence');
const corrected={...approved,approvals:[...approved.approvals,{id:'a2',deciderName:'Gestor',decision:'correcao_solicitada',justification:'Ajustar',decidedAt:'2026-11-04T08:00:00.000Z',stageName:'Em Aprovação'}]} as ProcessTask;
assert.equal(isTaskSlaExempt(corrected,stages),false,'Correção reabre prazo de aprovação');
const reordered=stages.map(stage=>stage.id==='pay'?{...stage,order:2.5}:stage);
assert.equal(isStageAfterApproval('pay',reordered),false,'A posição da etapa, não seu nome ou ID, define a cobrança');
assert.equal(isStageAfterApproval('pay',[{id:'pay',name:'Pagamento',order:1} as Stage]),false,'Sem aprovação configurada não presumir corte');
console.log('SLA obrigatório até aprovação, depois somente duração sem atraso: OK.');
