import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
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
assert.match(readFileSync('src/utils/processCustomFieldDeduplication.ts','utf8'),
 /SUBLOTE ETAPA/,
 'Campo legado Sublote é ocultado no resumo e nos campos complementares');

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

const calc=readFileSync('src/utils/processCalculations.ts','utf8');
const simulator=readFileSync('src/components/RealTimeSimulatorView.tsx','utf8');
const agreement=readFileSync('src/components/AcordoJuridicoTab.tsx','utf8');
const admin=readFileSync('src/components/CancelamentoAdminTab.tsx','utf8');
assert.doesNotMatch(editForm,/paidPrincipalAmount:\s*80000|contractInterestAmount:\s*5000|monetaryCorrectionAmount:\s*3000|totalPaidAmount:\s*88000|totalToReceive:\s*70400/);
assert.match(editForm,/legacyDraftSuspect/);
assert.match(editForm,/legacyValuesReviewed/);
assert.doesNotMatch(editForm,/initAgreement\.(?:lawyerFirstDueDate|firstDueDate) \|\| new Date/);
assert.doesNotMatch(agreement,/initial\.(?:lawyerFirstDueDate|firstDueDate) \|\| new Date/);
assert.doesNotMatch(admin,/initial\.cartorioStatus \|\| 'Notificado com Sucesso'/);
assert.doesNotMatch(simulator,/useState<number>\((?:50000|3200|1800|500|2000|55000|4000|2400)\)|11895\.99|2287\.74|154\.29/);
assert.match(calc,/!validPaymentDay\(firstDueDate\)/);

// Inicializador síncrono do React: a detecção não pode depender de uma função
// declarada depois do useState nem da própria flag que está sendo inicializada.
assert.match(editForm,/const \[legacyDraftSuspect\]=useState\(\(\)=>hasLegacyIllustrativeDraft\(task\.distratoData,field=>readSessionDraft\(currentUser\.id,draftScope,field,0\)\)\)/);
assert.ok(editForm.indexOf('const [legacyDraftSuspect]')<editForm.indexOf('const draftFinancialKey='));
for(const key of ['principal','interest','correction','retentionPct'])assert.ok(editForm.includes("draftFinancialKey('"+key+"')"),'Isolar chave financeira '+key);
