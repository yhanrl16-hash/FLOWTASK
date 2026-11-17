import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {normalizeInstallmentNumber,validateAdministrativeInstallments} from '../src/utils/administrativeInstallmentValidation';
import type {AdministrativeInstallment} from '../src/utils/administrativeInstallmentValidation';
const make=(number:string,amount:number):AdministrativeInstallment=>({id:crypto.randomUUID(),number,amount,dueDate:''});
assert.equal(normalizeInstallmentNumber('Parcela nº 03'),'3');
assert.equal(normalizeInstallmentNumber('PARC. 003'),'3');
assert.equal(validateAdministrativeInstallments([],[]).valid,true,'old processes unaffected');
assert.equal(validateAdministrativeInstallments([],[],{requireBoth:true}).valid,false,'new administrative process must provide lists');
const overdue=[make('Parcela 03',142.29),make('Parcela 04',161.40)];
const notice=[make('PARC. 3',142.29),make('PARC. 06',186.41)];
const valid=validateAdministrativeInstallments(overdue,notice,{requireBoth:true});
assert.equal(valid.valid,true);
assert.deepEqual(valid.matching,['3']);
assert.equal(validateAdministrativeInstallments(overdue,[make('3',142.30)]).valid,true,'notice value need not match overdue amount');
assert.equal(validateAdministrativeInstallments(overdue,[make('5',142.29)]).valid,false,'number must match');
assert.equal(validateAdministrativeInstallments(overdue,[make('3',0)]).valid,true,'notice amount is optional');
assert.equal(validateAdministrativeInstallments([make('3',0)],[make('3',0)]).valid,true,'overdue amount is optional');
assert.equal(validateAdministrativeInstallments([make('1',1),make('01',2)],[make('1',1)]).valid,false,'duplicate parcel numbers prohibited');
assert.equal(validateAdministrativeInstallments(overdue,[]).valid,true,'only overdue list is accepted');
assert.equal(validateAdministrativeInstallments([],notice).valid,true,'only notification list is accepted');
assert.equal(validateAdministrativeInstallments([],[]).valid,true,'new process with neither list is accepted');
assert.equal(validateAdministrativeInstallments([make('3',0)],[]).valid,true,'overdue amount is optional and the form does not request it');
assert.equal(validateAdministrativeInstallments([make('3',0)],[make('3',0)]).valid,true,'both list amounts may be zero');
assert.equal(validateAdministrativeInstallments([make('',0)],[]).valid,false,'entered parcel still requires its number');
assert.equal(validateAdministrativeInstallments([make('1',1),make('01',2)],[]).valid,false,'no duplicated numbers even in a single list');
assert.equal(validateAdministrativeInstallments([make('3',-1)],[]).valid,false,'negative amounts rejected when present');
// A validação da conferência continua disponível, mas não impede o cadastro.
const createModal=readFileSync('src/components/NewProcessModal.tsx','utf8');
const editModal=readFileSync('src/components/EditProcessModal.tsx','utf8');
const fieldsView=readFileSync('src/components/AdministrativeInstallmentFields.tsx','utf8');
for(const [name,source] of [['cadastro',createModal],['edição',editModal]] as const){
 assert.ok(!source.includes('if(!result.valid){setFormError(result.error);return;}')&&!source.includes('if(!result.valid){setError(result.error);return;}'),name+' não deve bloquear por parcelas administrativas');
}
assert.ok(!createModal.includes('Informe a data da foto da vistoria antes de cadastrar o processo.'),'A foto de vistoria pode ficar pendente');
assert.ok(createModal.includes('formatDuplicateProcessMessage'),'Proteção contra processos duplicados preservada');
assert.ok(createModal.includes('const duplicateAssessments=findSimilarProcesses(')&&
 createModal.includes('const duplicateCandidates=duplicateAssessments.filter(match=>match.requiresBlock)'),
 'Identidade forte (Obra + Venda) continua bloqueando mesmo sem consulta externa; semelhança fraca apenas alerta');
assert.ok(createModal.includes("'Conferência da planilha': lookupConfirmed ? 'Confirmada' : 'Pendente'"),'Sem confirmação não atribuir identidade de planilha nem gravar Zoho automaticamente');
assert.ok(createModal.includes('validateRetentionBreakdown(retentionPct,retentionEntries)'),'Proteção dos percentuais de retenção preservada');
assert.ok(createModal.includes('distratoTotals.totalToReceive'),'O cadastro utiliza o total canônico de restituição');
assert.ok(fieldsView.includes('Pendência para conferência (não impede o cadastro)'),'Pendência visível sem bloquear');
assert.ok(fieldsView.includes('role="status"'),'A pendência deve ser informativa');
assert.ok(!fieldsView.includes("número da parcela'} required"),'Linha administrativa parcialmente preenchida não gera bloqueio HTML');
assert.equal(validateAdministrativeInstallments([make('',0)],[]).valid,false,'Continua possível sinalizar parcela incompleta para revisão');
assert.equal(validateAdministrativeInstallments(overdue,[make('5',0)]).valid,false,'Divergência continua visível sem bloquear salvamento');
console.log('Parcelas atrasadas e notificadas: opcionais no cadastro/edição, validação de linhas presentes, correspondência, unicidade e dados legados OK.');
