import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const form=readFileSync('src/components/NewProcessModal.tsx','utf8');
const app=readFileSync('src/App.tsx','utf8');
const insert=readFileSync('src/services/zohoProcessInsert.ts','utf8');
assert.doesNotMatch(form,/Confirme a consulta de Venda e Obra na planilha vinculada antes de cadastrar/,
 'Falha da Zoho não pode impedir criação manual');
assert.match(form,/const duplicateAssessments=findSimilarProcesses\(/,
 'Cadastro manual continua analisando duplicidade');
assert.match(form,/const duplicateCandidates=duplicateAssessments\.filter\(match=>match\.requiresBlock\)/,
 'Cadastro manual só bloqueia identidade forte, sem depender de consulta Zoho');
assert.match(form,/Conferência da planilha.*Pendente/,
 'Origem manual deve ficar marcada como pendente');
assert.match(form,/clearPreviousSheetMatch\(\);setSaleNumber/,
 'Trocar venda remove informações importadas de outra contratação');
assert.match(form,/clearPreviousSheetMatch\(\);setLookupWork/,
 'Trocar obra remove informações importadas de outra contratação');
assert.match(app,/if\(newTask.customFields\?\.\['Conferência da planilha'\]==='Pendente'\)/,
 'Cadastro pendente não insere automaticamente linha na Zoho');
assert.match(app,/if\(zohoPending\)\{/,
 'Processo ainda pendente não envia edições ou etapas à Zoho');
assert.match(insert,/if\(task.customFields\?\.\['Conferência da planilha'\]==='Pendente'\)/,
 'Service deve proteger escrita mesmo se chamado diretamente');
assert.match(app,/authorizeProcessAction\(currentUser, 'create'\)/,
 'Permissão de criação permanece');
console.log('Cadastro manual independente da Zoho; duplicidade, isolamento de dados e bloqueio de sincronização pendente: checagens estruturais OK.');
