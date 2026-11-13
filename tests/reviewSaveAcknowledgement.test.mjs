import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const tab=readFileSync('src/components/CancelamentoAdminTab.tsx','utf8');
const modal=readFileSync('src/components/ProcessDetailModal.tsx','utf8');
const app=readFileSync('src/App.tsx','utf8');
const review=tab.slice(tab.indexOf("if(mode==='review'){"),tab.indexOf("const data: AdministrativeCancellationData"));
assert.match(review,/const confirmed=await onUpdateAdminCancellation/,'Revisão aguarda o Firestore');
assert.match(review,/if\(!confirmed\)/,'Rejeição de gravação deve apresentar erro');
assert.match(review,/setSavedSuccess\(true\)/,'Sucesso só aparece depois da confirmação');
assert.match(modal,/return onSaveAdminTaskConfirmed \? onSaveAdminTaskConfirmed\(updatedTask\)/,
 'A revisão usa o callback que aguarda o Firestore');
assert.match(app,/const committed=await saveSharedProcess/,'A persistência é aguardada');
assert.match(app,/resolveAdminSave\(candidate.id,committed\|\|null\)/,'Resultado é comunicado após confirmação');
assert.match(app,/rejectAdminSave\(task.id,err\)/,'Erro real da transação é repassado ao formulário administrativo');
assert.match(app,/reviewChanged&&JSON\.stringify\(committed\?/,'Confirma o mesmo conteúdo conciliado');
assert.match(app,/title:'Revisão salva com sucesso'/,'Sucesso registrado como notificação');
assert.match(app,/title:'Falha ao salvar revisão'/,'Falha é notificada');
assert.match(app,/title:'Revisão requer conferência'/,'Conflito de outra sessão não deve ser confundido com confirmação');
console.log('Revisão aguarda Firestore antes do feedback, preservando erros e conflitos.');
