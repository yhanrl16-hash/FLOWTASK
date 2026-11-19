import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
 reconcileProcessFields,reconcileProcessComments,reconcileProcessWorkflowEntries,ProcessFieldConflictError,
} from '../src/utils/processFieldReconciliation';

const original={
 id:'p1',processNumber:'PROC-1',taskName:'Processo',
 distratoData:{paidPrincipalAmount:1000,retentionPercentage:50},
 adminCancellationData:{
  refundBaseAmount:500,iptuPendingAmount:100,cartorioCostsAmount:20,
  iptuRevenueItems:[{id:'iptu-2026',amount:100,year:2026}],
 },
};
const sim={
 ...original,
 distratoData:{...original.distratoData,paidPrincipalAmount:1200},
};
const admin={
 ...original,
 adminCancellationData:{...original.adminCancellationData,cartorioCostsAmount:42.56},
};
const synced=reconcileProcessFields(original,sim,admin);
assert.equal(synced.distratoData.paidPrincipalAmount,1200,'Simulação atualiza o mesmo processo');
assert.equal(synced.adminCancellationData.cartorioCostsAmount,42.56,'Custas alteradas em outra sessão permanecem');
assert.equal(synced.adminCancellationData.iptuPendingAmount,100,'IPTU sem alteração não é substituído');
assert.equal(original.distratoData.paidPrincipalAmount,1000,'A base original não pode ser mutada');

const revised=reconcileProcessFields(original,
 {...original,adminCancellationData:{...original.adminCancellationData,refundBaseAmount:0}},
 {...original,adminCancellationData:{...original.adminCancellationData,iptuPendingAmount:105}});
assert.equal(revised.adminCancellationData.refundBaseAmount,0,'Zero informado é alteração legítima');
assert.equal(revised.adminCancellationData.iptuPendingAmount,105,'Mudança independente do IPTU permanece');
assert.throws(()=>reconcileProcessFields(original,sim,{
 ...original,distratoData:{...original.distratoData,paidPrincipalAmount:1300},
}),error=>error instanceof ProcessFieldConflictError&&error.field==='distratoData.paidPrincipalAmount',
 'Dois navegadores alterando o mesmo valor não podem sobrescrever silenciosamente');
assert.throws(()=>reconcileProcessFields(original,{
 ...original,adminCancellationData:{...original.adminCancellationData,iptuRevenueItems:[{id:'iptu-2026',year:2026,amount:90}]},
},{
 ...original,adminCancellationData:{...original.adminCancellationData,iptuRevenueItems:[{id:'iptu-2026',year:2026,amount:95}]},
}),/CONFLITO DE SINCRONIZAÇÃO/,'Receitas detalhadas concorrentes não podem fazer rateio por índice');

// Dois dispositivos alteram exercícios distintos sem bloquear o salvamento.
const annualBase={
 ...original,adminCancellationData:{...original.adminCancellationData,
  iptuRevenueItems:[
   {id:'iptu-2025',year:2025,amount:80},
   {id:'iptu-2026',year:2026,amount:100},
  ],
 },
};
const annualLocal={...annualBase,adminCancellationData:{...annualBase.adminCancellationData,
 iptuRevenueItems:[
  {id:'iptu-2025',year:2025,amount:85},
  {id:'iptu-2026',year:2026,amount:100},
 ]}};
const annualRemote={...annualBase,adminCancellationData:{...annualBase.adminCancellationData,
 iptuRevenueItems:[
  {id:'iptu-2025',year:2025,amount:80},
  {id:'iptu-2026',year:2026,amount:110},
 ]}};
const mergedAnnual=reconcileProcessFields(annualBase,annualLocal,annualRemote);
assert.deepEqual(mergedAnnual.adminCancellationData.iptuRevenueItems.map(item=>item.amount),[85,110],
 'Salvar IPTU 2025 não apaga a edição simultânea do IPTU 2026');
const addedAnnual=reconcileProcessFields(annualBase,
 {...annualBase,adminCancellationData:{...annualBase.adminCancellationData,
  iptuRevenueItems:[...annualBase.adminCancellationData.iptuRevenueItems,{id:'iptu-2027',year:2027,amount:50}]}},
 annualRemote);
assert.deepEqual(addedAnnual.adminCancellationData.iptuRevenueItems.map(item=>item.year),[2025,2026,2027],
 'Novos exercícios são anexados sem descartar os existentes');
assert.throws(()=>reconcileProcessFields(annualBase,annualLocal,{
 ...annualRemote,adminCancellationData:{...annualRemote.adminCancellationData,
 iptuRevenueItems:[{id:'iptu-2025',year:2025,amount:95},{id:'iptu-2026',year:2026,amount:110}]}},
),error=>error instanceof ProcessFieldConflictError&&
 error.field==='adminCancellationData.iptuRevenueItems.iptu-2025.amount',
 'Conflito real no mesmo exercício e valor não pode ser sobrescrito');
assert.throws(()=>reconcileProcessFields(annualBase,annualLocal,{
 ...annualRemote,adminCancellationData:{...annualRemote.adminCancellationData,
 iptuRevenueItems:[{id:'iptu-2026',year:2026,amount:110}]}},
),/CONFLITO DE SINCRONIZAÇÃO/,'Exclusão remota de lançamento editado continua bloqueada');

const priorComments=[{id:'c1',content:'Comentário original'}];
const localComments=[{id:'c2',content:'Comentário do dispositivo B'},...priorComments];
const remoteComments=[{id:'c3',content:'Comentário do dispositivo A'},...priorComments];
assert.deepEqual(reconcileProcessComments(priorComments,localComments,remoteComments,[]).map(x=>x.id),
 ['c2','c1','c3'],'Comentários distintos não podem sumir');
assert.deepEqual(reconcileProcessComments(priorComments,localComments,remoteComments,['c1']).map(x=>x.id),
 ['c2','c3'],'Exclusões explícitas continuam respeitadas');

// Etapas e transferências concorrentes devem preservar histórico por ID.
const priorHistory=[{id:'h0',reason:'Processo cadastrado'}];
const editedHistory=[{id:'h2',reason:'Encaminhado para assinatura'},...priorHistory];
const serverHistory=[{id:'h1',reason:'Responsável transferido'},...priorHistory];
const mergedHistory=reconcileProcessWorkflowEntries(priorHistory,editedHistory,serverHistory,'history');
assert.deepEqual(mergedHistory.map(row=>row.id),['h2','h0','h1'],
 'Histórico de outra sessão é mantido sem impedir novo registro da etapa');
assert.equal(mergedHistory[2].reason,'Responsável transferido');
assert.throws(()=>reconcileProcessWorkflowEntries(priorHistory,[],serverHistory,'history'),
 /CONFLITO DE SINCRONIZAÇÃO/,'Histórico já gravado não pode ser apagado');
assert.throws(()=>reconcileProcessWorkflowEntries(priorHistory,
 [{id:'h0',reason:'Alterado'}],serverHistory,'history'),
 /CONFLITO DE SINCRONIZAÇÃO/,'Histórico antigo não deve ser reescrito');
assert.throws(()=>reconcileProcessWorkflowEntries(priorHistory,
 [{id:'h2',reason:'Local'},...priorHistory],
 [{id:'h2',reason:'Servidor'},...priorHistory],'history'),
 /CONFLITO DE SINCRONIZAÇÃO/,'Colisão de ID precisa bloquear');

const baseTimers=[{id:'t0',status:'em_andamento',elapsedMs:0}];
const editedTimers=[{id:'t0',status:'concluido_no_prazo',elapsedMs:100},{id:'t2',status:'em_andamento',elapsedMs:0}];
const serverTimers=[...baseTimers,{id:'t1',status:'concluido_no_prazo',elapsedMs:20}];
const mergedTimers=reconcileProcessWorkflowEntries(baseTimers,editedTimers,serverTimers,'timers');
assert.deepEqual(mergedTimers.map(row=>row.id),['t0','t1','t2']);
assert.equal(mergedTimers[0].status,'concluido_no_prazo');
assert.equal(mergedTimers[1].elapsedMs,20);
assert.throws(()=>reconcileProcessWorkflowEntries(baseTimers,editedTimers,
 [{id:'t0',status:'concluido_com_atraso',elapsedMs:80}],'timers'),
 /CONFLITO DE SINCRONIZAÇÃO/,'Dois encerramentos diferentes do mesmo timer exigem revisão');

const modal=readFileSync('src/components/ProcessDetailModal.tsx','utf8');
const adminView=readFileSync('src/components/CancelamentoAdminTab.tsx','utf8');
const service=readFileSync('src/services/sharedProcesses.ts','utf8');
const app=readFileSync('src/App.tsx','utf8');
assert.match(modal,/key=\{`admin:\$\{task\.id\}:\$\{task\.processCalculationDate\|\|''\}:\$\{adminDraftSourceVersion\(task\.adminCancellationData,task\.distratoData,task\.agreementData\)\}`\}/,
 'Alterar o distrato deve atualizar também os campos do ADM já aberto');
assert.match(modal,/key=\{`distrato:\$\{task\.id\}:\$\{adminDraftSourceVersion\(undefined,task\.distratoData\)\}`\}/);
assert.match(adminView,/onUpdateAdminCancellation\(\{\.\.\.\(task\.adminCancellationData \|\| initial\),conferenceData\},undefined,true\)/,
 'Salvar a revisão não pode trazer valores financeiros antigos');
assert.match(service,/reconcileProcessFields\(baseline,editingPayload,current\)/,
 'Gravação deve ser reconciliada dentro da transação Firestore');
assert.match(service,/history:reconcileProcessWorkflowEntries\(\s*baseline\.history\|\|\[\][\s\S]*?preserveExistingHistoryOnStageChange:stageChanged/,
 'Histórico deve ser conciliado por evento e preservar a versão do servidor na transição');
assert.ok(service.includes('reconcileProcessWorkflowEntries(baseline.timers||[]'),
 'Timers devem ser conciliados por evento dentro da transação');
assert.match(app,/pendingProcessBases\.current\.get\(task\.id\)/,
 'Base da edição deve ser preservada até a confirmação da escrita');
assert.match(app,/remoteBaseline\.current\.set\(task\.id,JSON\.stringify\(committed\)\)/,
 'A confirmação usa o estado efetivamente gravado');
console.log('Sincronização de processo: alteração por aba, concorrência, zero, IPTU, comentários, revisão e versão remota OK.');
