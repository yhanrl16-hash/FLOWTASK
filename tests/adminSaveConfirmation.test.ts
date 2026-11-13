import assert from 'node:assert/strict';
import {adminChangesConfirmed} from '../src/utils/adminSaveConfirmation';

const before={inspectionNotes:'Antes',refundBaseAmount:100,conferenceData:{statusGeral:'em_conferencia'}};
const requested={...before,inspectionNotes:'Depois'};
assert.equal(adminChangesConfirmed(before,requested,{...requested,serverOnly:'mantido'}),true,
 'Campo independente acrescentado por outra sessão não anula confirmação');
assert.equal(adminChangesConfirmed(before,requested,{...requested,refundBaseAmount:250}),true,
 'Mudança em financeiro não editado deve ser preservada');
assert.equal(adminChangesConfirmed(before,requested,{...requested,inspectionNotes:'Outro'}),false,
 'Campo efetivamente editado e divergente não recebe confirmação falsa');
assert.equal(adminChangesConfirmed(null,{inspectionNotes:'Novo'},{inspectionNotes:'Novo',legacyField:1}),true,
 'Cadastro legado pode conter outros campos reconciliados');
assert.equal(adminChangesConfirmed({refundDeductions:[{amount:1}]},{refundDeductions:[{amount:2}]},{refundDeductions:[{amount:1}]}),false,
 'Parcelas financeiras são atômicas');
assert.equal(adminChangesConfirmed(before,requested,null),false,
 'Ausência de documento confirmado não é sucesso');
console.log('Conciliação ADM: confirma somente alterações efetivas sem ignorar conflitos financeiros.');
