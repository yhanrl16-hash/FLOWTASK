import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildGlobalStatusNotices,reconcileGlobalStatusNotices} from '../src/utils/globalStatusNotifications';
import type {NotificationItem} from '../src/types';

const config={
  firestoreError:'Falha ao sincronizar o processo PROC-2026-0097 com o Firestore: CONFLITO DE SINCRONIZAÇÃO: o campo adminCancellationData.conferenceData.documents mudou em outro dispositivo. Alteração mantida nesta sessão; não feche a página antes de resolver.',
  firestoreReady:true,pendingWrites:1,
  stageError:'',stagesReady:true,
  zohoConfigError:'Não foi possível carregar os vínculos Zoho: Duas informações não podem apontar para a mesma coluna Zoho',
  assigneeUnavailable:false,assigneeMessage:'Responsáveis indisponíveis',
  googleSheetsEnabled:false,googleSheetsMessage:'',
};
const snapshot=buildGlobalStatusNotices(config,'2026-11-17T15:00:00.000Z');
assert.deepEqual(snapshot.map(item=>item.id),[
  'system-status:firestore-error','system-status:zoho-config'
]);
assert.equal(snapshot[0].severity,'error');
assert.equal(snapshot[0].pinned,true,'Conflito ativo não é dispensável');
assert.ok(snapshot[0].message.includes('adminCancellationData.conferenceData.documents'),'Detalhe do conflito mantido');
assert.ok(snapshot[0].message.includes('não feche a página'),'Aviso de rascunho não pode desaparecer');
assert.equal(snapshot[1].severity,'warning');
assert.equal(snapshot[1].pinned,true,'Erro de vínculo Zoho fica ativo');
assert.ok(snapshot[1].message.includes('Duas informações não podem apontar para a mesma coluna Zoho'));
assert.ok(snapshot[1].message.includes('não utilize dados antigos como confirmação'));

const unrelated:NotificationItem={
  id:'zoho-sync-error-task-1',type:'stage_change',title:'Zoho não confirmou gravação',
  message:'Erro anterior',createdAt:'2026-11-16T10:00:00.000Z',
  severity:'warning',read:true,
};
const first=reconcileGlobalStatusNotices([unrelated],snapshot);
assert.equal(first.length,3,'Nenhuma notificação antiga é perdida');
assert.deepEqual(first.slice(0,2),snapshot);
assert.equal(reconcileGlobalStatusNotices(first,snapshot),first,
  'Renders e snapshots com os mesmos erros não duplicam nem recriam alertas');
const changed=buildGlobalStatusNotices({...config,firestoreError:'Novo conflito no Firestore'},
  '2026-11-17T15:05:00.000Z');
const updated=reconcileGlobalStatusNotices(first,changed);
assert.equal(updated.length,3);
assert.equal(updated[0].message,'Novo conflito no Firestore');
assert.equal(updated[0].read,false,'Mudança na causa reabre aviso não lido');
assert.equal(updated[1],first[1],'Erro Zoho idêntico não é recriado');
const resolved=reconcileGlobalStatusNotices(first,buildGlobalStatusNotices({
  ...config,firestoreError:'',pendingWrites:0,zohoConfigError:'',
}));
assert.deepEqual(resolved,[unrelated],'Quando a fonte normaliza, retirar aviso ativo sem apagar histórico alheio');

const pending=buildGlobalStatusNotices({...config,firestoreError:'',zohoConfigError:'',pendingWrites:2});
assert.equal(pending.find(item=>item.id==='system-status:firestore-progress')?.severity,'info');
assert.match(pending.find(item=>item.id==='system-status:firestore-progress')?.message||'',/Aguarde a confirmação/);
const disconnected=buildGlobalStatusNotices({
  ...config,firestoreError:'',zohoConfigError:'',pendingWrites:0,firestoreReady:false,stagesReady:false
});
assert.ok(disconnected.some(item=>item.id==='system-status:firestore-connection'));
assert.ok(disconnected.some(item=>item.id==='system-status:stages-connection'));
const all=buildGlobalStatusNotices({
  ...config,firestoreError:'',pendingWrites:0,zohoConfigError:'',
  assigneeUnavailable:true,stageError:'Erro etapas',stagesReady:false,
  googleSheetsEnabled:true,googleSheetsMessage:'Atenção: conferir permissões',auditError:'Falha na trilha',
});
for(const id of ['system-status:assignee-rules','system-status:stages-error','system-status:google-sheets','system-status:audit-error']){
  assert.ok(all.some(item=>item.id===id),'Aviso global centralizado: '+id);
}

const app=readFileSync('src/App.tsx','utf8');
const navbar=readFileSync('src/components/Navbar.tsx','utf8');
const typeSource=readFileSync('src/types/index.ts','utf8');
assert.match(app,/buildGlobalStatusNotices\(/);
assert.match(app,/reconcileGlobalStatusNotices\(previous,active\)/);
assert.match(app,/notifications=\{notifications\}/);
assert.doesNotMatch(app,/\{sharedError&&<div role="alert"/,
  'Erro Firestore não pode ocupar o topo da página');
assert.doesNotMatch(app,/\{zohoConfigError&&<div role="alert"/,
  'Erro Zoho não pode ocupar a Dashboard');
assert.doesNotMatch(app,/\{assigneeRulesUnavailable&&<div role="alert"/,
  'Erros de responsável também ficam na Central');
assert.doesNotMatch(app,/\{processSyncPending>0&&!sharedError&&<div/,
  'Sincronização deve ser um item da Central, não um banner');
assert.doesNotMatch(app,/<ExportDownloadNotice\/>/,'Aviso flutuante de download não deve ser montado');
assert.match(app,/exportFile=\{exportFile\}/,'Arquivo de exportação disponível pela Central');
assert.match(nav,/exportFile && \(/,'Arquivo pronto aparece no painel de notificações');
assert.match(nav,/href=\{exportFile.url\} download=\{exportFile.name\}/,
  'Link manual de download não pode ser perdido');
assert.match(nav,/clearExportFile/,'Usuário pode liberar o arquivo após baixar');
assert.match(nav,/ref=\{notificationContainerRef\}/);
assert.match(nav,/addEventListener\('pointerdown', closeOutside, true\)/);
assert.match(nav,/addEventListener\('keydown', closeOnEscape\)/);
assert.match(nav,/n.pinned \? \(/,'Erros ativos não exibem ação Lida');
assert.match(typeSource,/pinned\?: boolean;/);
console.log('Central: Firestore/Zoho/configuração/exportação, severidade, deduplicação e fechamento externo OK.');
