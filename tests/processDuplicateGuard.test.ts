import assert from 'node:assert/strict';
import {findDuplicateProcesses,findSimilarProcesses,processRegistrationIdentity} from '../src/utils/processDuplicateGuard';
import type {ProcessTask} from '../src/types';

const existing={
 id:'existing-1',processNumber:'PROC-2026-0040',
 clientId:'123',clientName:'Cliente Exemplo',
 enterprise:'A4',loteamento:'LOTEAMENTO JARDIM DOS IPÊS II',
 quadra:'69',lote:'32',
 customFields:{Venda:'5606'}
} as unknown as ProcessTask;

const candidate=(sale:string)=>({
 clientId:'123',clientName:'Cliente Exemplo',
 enterprise:'A4',loteamento:'LOTEAMENTO JARDIM DOS IPÊS II',
 quadra:'69',lote:'32',
 customFields:{Venda:sale}
});

assert.equal(findDuplicateProcesses(candidate('5606'),[existing]).length,1,
 'A mesma venda e obra devem continuar bloqueadas');
assert.equal(findDuplicateProcesses(candidate('5607'),[existing]).length,0,
 'Venda diferente não pode ser bloqueada apenas pelo mesmo titular e lote');
assert.equal(findDuplicateProcesses(candidate(''),[existing]).length,1,
 'Sem venda informada, a correspondência completa do titular e lote permanece protegida');
assert.equal(findDuplicateProcesses({...candidate('5606'),enterprise:'A3'},[existing]).length,0,
 'A mesma venda em obra diferente não é a mesma contratação');
assert.equal(processRegistrationIdentity({...candidate('5606'),enterprise:'A4 EMPREENDIMENTOS IMOBILIARIOS LTDA'}).work,'A4',
 'Nome corporativo da obra deve normalizar para o código A4');
const mismatchedWork={...candidate('5606'),enterprise:'PG2 EMPREENDIMENTOS IMOBILIÁRIOS'};
const review=findSimilarProcesses(mismatchedWork,[existing]);
assert.equal(review.length,1,'Obra divergente com cliente e unidade iguais precisa aparecer como suspeita');
assert.equal(review[0].requiresBlock,false,'A divergência de obra nunca autoriza bloqueio automático');
assert.ok(review[0].differences.includes('Obras diferentes'));
assert.equal(findDuplicateProcesses(mismatchedWork,[existing]).length,0);
console.log('Validação de duplicidade: bloqueio restrito e revisão entre obras aprovada.');
