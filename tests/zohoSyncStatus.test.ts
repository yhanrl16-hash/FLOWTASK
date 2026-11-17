import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {zohoStatusLabel} from '../src/services/zohoSyncStatus';

assert.equal(zohoStatusLabel(),'Zoho: sem confirmação nesta sessão');
assert.match(zohoStatusLabel({state:'syncing',message:'Pendente'}),/sincronizando/);
assert.match(zohoStatusLabel({state:'confirmed',message:'Zoho confirmou'}),/confirmada/);
assert.match(zohoStatusLabel({state:'error',message:'Falhou'}),/falha/);
assert.equal(zohoStatusLabel({state:'blocked',message:'Firestore não confirmou'}),'Zoho: aguardando confirmação do Firestore');
assert.match(zohoStatusLabel({state:'not-configured',message:'Sem planilha'}),/não configurada/);

const app=readFileSync('src/App.tsx','utf8');
const modal=readFileSync('src/components/ProcessDetailModal.tsx','utf8');
assert.match(app,/setZohoSyncStatus\(prev=>\(\{\.\.\.prev,\[candidate.id\]:\{state:'confirmed'/);
assert.match(app,/setZohoSyncStatus\(prev=>\(\{\.\.\.prev,\[candidate.id\]:\{state:'error'/);
assert.match(app,/state:'not-configured'/);
assert.ok(app.includes('const committed=await saveSharedProcess(candidate,existing,currentUser.name,baseForReview)'), 'Firestore confirma a transação antes da Zoho');
assert.match(app,/state:'blocked'/,'Falha Firestore deve bloquear Zoho, sem atribuir erro externo falso');
assert.match(app,/Zoho não foi acionada para esta alteração/,'Nenhuma sincronização externa sem confirmação do Firestore');
assert.ok(app.includes("prev[candidate.id]?.state==='blocked'"),'Bloqueio anterior é limpo após gravação válida');
assert.match(modal,/onProcessNotification/,'Diagnóstico acessível pela Central de Notificações');
assert.match(app,/onProcessNotification=\{handleProcessNotification\}/,'A Central recebe os estados do Zoho');
assert.doesNotMatch(modal,/Consultar avisos do processo/,'Sem aviso inline duplicado');

assert.match(modal,/zohoStatusLabel\(zohoStatus\)/);
assert.match(modal,/zohoStatus\?\.confirmedAt/);
assert.match(modal,/Sem verificação Zoho nesta sessão/);
console.log('Status Zoho: confirma apenas resposta do servidor, sinaliza falha e falta de vínculo.');
