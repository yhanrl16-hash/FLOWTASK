import assert from 'node:assert/strict';
import {COMPANY_WORKS,findCompanyWorkByLoteamento} from '../src/services/companyWorks';
import {planCompanyWorkCorrections} from '../src/utils/companyWorkCorrection';
import type {ProcessTask} from '../src/types';

const lot='LOTEAMENTO CAMPO BELLO LUZIMANGUES';
const expected=COMPANY_WORKS.find(row=>row.workCode==='CBLUZ')!;
assert.equal(findCompanyWorkByLoteamento(lot),expected);
assert.equal(findCompanyWorkByLoteamento('CAMPO BELLO LUZIMANGUES (PG2)'),undefined);
assert.equal(findCompanyWorkByLoteamento('JARDIM DOS IPES'),undefined);
assert.equal(findCompanyWorkByLoteamento('CAMPO BELLO LUZIMANGUES',[expected,{...expected,workCode:'OUTRA'}]),undefined);

const task={id:'test',processNumber:'PROC-TEST',enterprise:'PG2',companySpe:'PG2',loteamento:lot,taskName:'TITULAR - PG2',
 clientId:'10',clientName:'Titular de teste',quadra:'02',lote:'17',
 customFields:{Venda:'12345',Observação:'Preservar'}} as unknown as ProcessTask;
const [correction]=planCompanyWorkCorrections([task],COMPANY_WORKS);
assert.equal(correction.after.enterprise,'CBLUZ');
assert.equal(correction.after.companySpe,expected.company);
assert.equal(correction.after.taskName,'ID: 10 - VENDA: 12345 - TITULAR DE TESTE - QD 02 LT 17 - CAMPO BELLO LUZ (CBLUZ)');
assert.equal(correction.before.taskName,'TITULAR - PG2');
assert.equal(correction.after.loteamento,expected.loteamento);
assert.equal(correction.metadata['Cidade da obra'],'Porto Nacional');
assert.equal(correction.blocked,false);
assert.equal(planCompanyWorkCorrections([{...task,loteamento:'',enterprise:lot}],COMPANY_WORKS)[0].after.enterprise,'CBLUZ');
assert.equal(task.enterprise,'PG2');
assert.equal(task.customFields?.Observação,'Preservar');
assert.equal(planCompanyWorkCorrections([{...task,loteamento:'CAMPO BELLO LUZIMANGUE'}],COMPANY_WORKS).length,0);
assert.equal(planCompanyWorkCorrections([{...task,customFields:{Venda:'12345',Chave:'PG212345'}}],COMPANY_WORKS)[0].blocked,true);
const other={...task,id:'other',...correction.after,customFields:{...task.customFields,...correction.metadata}};
assert.equal(planCompanyWorkCorrections([other],COMPANY_WORKS).length,0);
assert.equal(planCompanyWorkCorrections([{...other,taskName:task.taskName}],COMPANY_WORKS)[0].after.taskName,correction.after.taskName);
assert.equal(planCompanyWorkCorrections([task,other],COMPANY_WORKS)[0].blocked,true);
console.log('Correção Obra/SPE: prioridade do loteamento, alias, ambiguidade, idempotência e proteção da chave verificadas.');

const commission=COMPANY_WORKS.find(row=>row.workCode==='FINAR')!;
assert.equal(planCompanyWorkCorrections([{...task,enterprise:'FINAR',companySpe:commission.company,loteamento:'JARDIM DOS IPES I (A3)'}],COMPANY_WORKS).length,0,'A obra de comissão não pode ser substituída pela SPE do imóvel');
