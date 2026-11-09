import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {zohoStatusLabel} from '../src/services/zohoSyncStatus';

assert.equal(zohoStatusLabel(),'Zoho: sem confirmação nesta sessão');
assert.match(zohoStatusLabel({state:'syncing',message:'Pendente'}),/sincronizando/);
assert.match(zohoStatusLabel({state:'confirmed',message:'Zoho confirmou'}),/confirmada/);
assert.match(zohoStatusLabel({state:'error',message:'Falhou'}),/falha/);
assert.match(zohoStatusLabel({state:'not-configured',message:'Sem planilha'}),/não configurada/);

const app=readFileSync('src/App.tsx','utf8');
const modal=readFileSync('src/components/ProcessDetailModal.tsx','utf8');
assert.match(app,/setZohoSyncStatus\(prev=>\(\{\.\.\.prev,\[candidate.id\]:\{state:'confirmed'/);
assert.match(app,/setZohoSyncStatus\(prev=>\(\{\.\.\.prev,\[candidate.id\]:\{state:'error'/);
assert.match(app,/state:'not-configured'/);
assert.match(app,/await saveSharedProcess\(candidate,existing,currentUser\.name,pendingProcessBases\.current\.get\(task\.id\)\)/,'Firestore deve resolver conflitos antes da sincronização externa');
assert.match(modal,/zohoStatusLabel\(zohoStatus\)/);
assert.match(modal,/zohoStatus\?\.confirmedAt/);
assert.match(modal,/Sem verificação Zoho nesta sessão/);
console.log('Status Zoho: confirma apenas resposta do servidor, sinaliza falha e falta de vínculo.');
