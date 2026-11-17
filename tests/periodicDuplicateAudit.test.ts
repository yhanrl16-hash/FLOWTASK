import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {ProcessTask} from '../src/types';
import {
 buildDuplicateAuditSnapshot,periodicDuplicateAuditDue,validateDuplicateDeletion,
 DUPLICATE_AUDIT_INTERVAL_MS
} from '../src/utils/periodicDuplicateAudit';

const task=(id:string,extra:Partial<ProcessTask>={}):ProcessTask=>({
 id,processNumber:'PROC-'+id,
 enterprise:'A5',loteamento:'JARDIM DOS IPES III',quadra:'122',lote:'045',
 clientId:'72115',clientName:'WILSON DIAS ROCHA',clientDoc:'30215765168',
 customFields:{Venda:'3754'},history:[],timers:[],comments:[],documents:[],
 pendings:[],approvals:[],auditLogs:[],currentStageId:'conferencia',
 ...extra,
} as ProcessTask);
const old=task('0001',{
 history:[{id:'h1',timestamp:'2026-11-05T11:00:00Z',user:'Revisor',
  previousStageName:'Aguardando Conferência',newStageName:'Em Conferência',reason:'Revisão'}]
});
const newer=task('0137',{enterprise:'PG2 EMPREENDIMENTOS IMOBILIÁRIOS'});
const now=new Date('2026-11-17T15:00:00.000Z');
const snapshot=buildDuplicateAuditSnapshot([old,newer],now);
assert.equal(snapshot.pairCount,1,'Obra divergente deve aparecer na auditoria');
assert.equal(snapshot.affectedProcessNumbers.length,2);
assert.match(snapshot.fingerprint,/0001/);
assert.equal(periodicDuplicateAuditDue(snapshot,now.getTime()+DUPLICATE_AUDIT_INTERVAL_MS-1),false);
assert.equal(periodicDuplicateAuditDue(snapshot,now.getTime()+DUPLICATE_AUDIT_INTERVAL_MS),true);
assert.equal(periodicDuplicateAuditDue(null),true);
assert.equal(validateDuplicateDeletion([old,newer],newer.id,old.id).allowed,true,
 'Excluir registro repetido sem movimentação real, mantendo o que tem histórico');
assert.equal(validateDuplicateDeletion([old,newer],old.id,newer.id).allowed,false,
 'Processo com histórico prioritário não pode ser excluído na revisão');
assert.equal(validateDuplicateDeletion([old,newer],newer.id,'inexistente').allowed,false);
assert.equal(validateDuplicateDeletion([old,newer],newer.id,newer.id).allowed,false);
assert.equal(buildDuplicateAuditSnapshot([old]).pairCount,0);
const otherLot=task('other',{quadra:'123',lote:'99',customFields:{Venda:'9999'}});
assert.equal(buildDuplicateAuditSnapshot([old,otherLot]).pairCount,0,
 'Unidade diferente não deve gerar aviso de duplicidade');

const auditUi=readFileSync('src/components/AuditLogView.tsx','utf8');
const reviewUi=readFileSync('src/components/ProcessListView.tsx','utf8');
const app=readFileSync('src/App.tsx','utf8');
assert.match(auditUi,/Cancelar auditoria automática/);
assert.match(auditUi,/Conferir agora/);
assert.match(auditUi,/Dispensar aviso/);
assert.match(auditUi,/Notificação de auditoria/);
assert.match(reviewUi,/Excluir duplicado/);
assert.match(reviewUi,/deleteTyped\.trim\(\)!==taskToDelete\.processNumber/);
assert.match(reviewUi,/onDeleteDuplicateTask\(taskToDelete\.id,duplicateDeletion\.retainedId\)/);
assert.match(app,/validateDuplicateDeletion\(tasks,taskId,retainedId\)/);
assert.match(app,/await deleteSharedProcess\(taskId,\{/);
assert.match(app,/onDeleteDuplicateTask=\{handleDeleteDuplicateTask\}/);
console.log('Auditoria periódica e exclusão confirmada de duplicidades: OK.');
