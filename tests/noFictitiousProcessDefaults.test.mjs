import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {getUniqueProcessCustomFields} from '../src/utils/processCustomFieldDeduplication.ts';
const newForm=readFileSync('src/components/NewProcessModal.tsx','utf8');
const editForm=readFileSync('src/components/EditProcessModal.tsx','utf8');
const app=readFileSync('src/App.tsx','utf8');
const client=readFileSync('src/components/ProcessClientTab.tsx','utf8');
const list=readFileSync('src/components/ProcessListView.tsx','utf8');
const lookup=readFileSync('src/services/syncedSaleLookup.ts','utf8');
const companyFields=readFileSync('src/components/CompanyWorkFields.tsx','utf8');
const catalog=readFileSync('src/services/companyWorks.ts','utf8');

for(const [label,form] of [['Cadastro',newForm],['Edição',editForm]]){
 assert.doesNotMatch(form,/>\s*Sublote \/ Etapa\s*</,'Não mostrar campo Sublote em '+label);
 assert.doesNotMatch(form,/value=\{sublote\}/,'Não ter input Sublote em '+label);
 assert.match(form,/invalidNewCompanyWorkLink\(/,'Empresa e obra conferidas ao salvar '+label);
 assert.match(form,/firstDueDate&&installmentsCount>0|firstDueDate&&installmentsCount>0/,
  'Não gerar vencimento de parcela sem data informada');
 assert.doesNotMatch(form,/new Date\(Date\.now\(\) \+ 15 \* 24 \* 3600 \* 1000\)/,
  'Não inventar primeira data de parcela');
}
assert.doesNotMatch(editForm,/agreementAmount: 100000|iptuWithheldAmount: 4000|netAmountToReceive: 96000/);
assert.doesNotMatch(editForm,/NOT-0001|1º Ofício de Notas|inspectionCost: 350|iptuPendingAmount: 1320/);
assert.doesNotMatch(editForm,/\|\| 'A5'/,'Não inventar Sublote A5');
assert.match(newForm,/hasInspectionPhoto: false/,'Não declarar vistoria com foto sem prova');
assert.doesNotMatch(newForm,/cartorioNumber',`NOT-/);
assert.doesNotMatch(newForm,/hasLawyerFees',true|hasIptuPayment',true/);
assert.ok(!client.includes("title:'Sublote / Etapa'"),'Resumo não exibe Sublote histórico');
assert.equal(getUniqueProcessCustomFields({'Sublote':'A5','outro':'original'})
 .some(field=>field.label==='Sublote'),false,
 'Campo importado antigo não volta à tela pelo formulário de campos adicionais');

assert.doesNotMatch(app,/migrateLocalProcesses\(INITIAL_TASKS\)/,
 'Desabilitar restauração de demonstrações na base compartilhada');
assert.doesNotMatch(app,/onRestoreMockTasks=\{handleRestoreMockTasks\}/,
 'Não disponibilizar botão para semear processos fictícios');
assert.match(app,/legacy\.some\(row=>INITIAL_TASKS\.some\(/,
 'Importação de backup não pode recolocar fixtures reconhecidas');
assert.match(list,/<CompanyWorkAuditPanel tasks=\{tasks\} onOpenTask=\{onOpenTask\}/,
 'Auditoria não só isolada no resumo: existe na lista de todos os processos');
assert.match(lookup,/Divergência entre a empresa da planilha/,
 'Zoho/Google bloqueia empresa PG2 de outra obra');
assert.doesNotMatch(companyFields,/\(match\?findCompanyWork\(match\[1\]/,
 'Não associar empresa só pelo código entre parênteses');
assert.match(catalog,/COMPANY_WORKS_SETTINGS_KEY/,
 'Auditoria compara com mesma configuração usada pelo cadastro');
console.log('Sem dados fictícios: exemplos não restaurados, Sublote omitido, campos vazios, empresa verificada e auditoria disponível.');
