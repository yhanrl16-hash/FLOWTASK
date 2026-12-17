import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
// O workflow de auditoria já referencia este teste. A consulta externa é
// facultativa; o cadastro manual deve preservar sua origem e conferência.
const form=readFileSync('src/components/NewProcessModal.tsx','utf8');
const start=form.indexOf('const handleSubmit = async');
const end=form.indexOf('const newTaskBase: ProcessTask = {',start);
assert.ok(start>=0&&end>start,'Localizar validações do cadastro');
const validation=form.slice(start,end);
assert.doesNotMatch(validation,/if\s*\(\s*!\s*(?:lookupConfirmed|sourceConfigured|syncedMatch)\s*\)/,'Ausência de confirmação externa não pode bloquear cadastro manual');
assert.doesNotMatch(validation,/await\s+lookupSyncedSale\(/,'Não consultar planilha obrigatoriamente ao cadastrar');
assert.match(validation,/invalidNewCompanyWorkLink\(/,'Integridade da empresa permanece obrigatória');
assert.match(form,/'Origem do cadastro': lookupConfirmed \? syncedMatch!\.source : 'Cadastro manual — planilha não confirmada'/);
assert.match(form,/'Conferência da planilha': lookupConfirmed \? 'Confirmada' : 'Pendente'/);
assert.match(form,/Sem planilha vinculada · cadastro manual disponível/);
assert.match(form,/await onCreateTask\(record\)/);
console.log('Cadastro manual sem Zoho: permitido, com origem e conferência preservadas.');
