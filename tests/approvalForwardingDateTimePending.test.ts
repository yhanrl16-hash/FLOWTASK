import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {ProcessTask,Stage} from '../src/types';
import {
 APPROVAL_FORWARDING_PENDING_ID,approvalIsoToLocalDateTime,
 approvalLocalDateTimeToIso,hasApprovalForwardingDateTime,
 isAwaitingApprovalForwarding,missingApprovalForwardingDateTime,
 synchronizeApprovalForwardingPending,visibleApprovalForwardingPending,
} from '../src/utils/approvalForwardingPending';
import {reconcileProcessFields} from '../src/utils/processFieldReconciliation';
import {generateApprovalProcessesSummary} from '../src/utils/approvalProcessSummary';

const stages=[
 {id:'review',name:'Em Conferência',order:1,sidebarGroup:'processes'},
 {id:'approval',name:'Encaminhado para Aprovação',order:2,isApprovalStage:true,sidebarGroup:'approvals'},
 {id:'finance',name:'Encaminhado p/ pagamento',order:3,isPaymentStage:true,sidebarGroup:'payments'},
] as Stage[];
const now='2026-11-18T13:30:00.000Z';
const base:ProcessTask={
 id:'p-100',processNumber:'PROC-100',category:'Distrato Unilateral',clientId:'100',
 clientName:'CLIENTE TESTE',quadra:'01',lote:'02',loteamento:'JARDIM TESTE',priority:'normal',
 currentStageId:'review',currentStageStartedAt:now,currentStageDeadlineAt:'2026-11-20T13:30:00.000Z',
 currentAssignee:'Analista',pendings:[],history:[],timers:[],auditLogs:[],comments:[],
} as unknown as ProcessTask;
assert.equal(isAwaitingApprovalForwarding(base,stages),false);
assert.equal(missingApprovalForwardingDateTime(base,stages),false,
 'Não exigir data/hora de aprovação em outras etapas');
assert.equal(visibleApprovalForwardingPending(base,stages),null);
const forwarded:ProcessTask={
 ...base,currentStageId:'approval',currentStageStartedAt:'2026-11-18T14:00:00.000Z',
 approvalForwardedAt:undefined,
};
assert.equal(isAwaitingApprovalForwarding(forwarded,stages),true);
assert.equal(missingApprovalForwardingDateTime(forwarded,stages),true);
assert.equal(hasApprovalForwardingDateTime({approvalForwardedAt:'2026-11-18'}),false,
 'Somente data sem hora não conclui a pendência');
const virtual=visibleApprovalForwardingPending(forwarded,stages,now);
assert.equal(virtual?.id,APPROVAL_FORWARDING_PENDING_ID);
assert.equal(virtual?.status,'pendente',
 'Processos antigos na aba devem mostrar pendência mesmo sem registro salvo');
const first=synchronizeApprovalForwardingPending(forwarded,stages,now,base);
assert.equal(first.approvalForwardedAt,undefined,'Não presumir hora do encaminhamento pela movimentação');
assert.equal(first.pendings.filter(p=>p.id===APPROVAL_FORWARDING_PENDING_ID).length,1);
assert.equal(first.pendings.find(p=>p.id===APPROVAL_FORWARDING_PENDING_ID)?.status,'pendente');
assert.equal(first.pendings.find(p=>p.id===APPROVAL_FORWARDING_PENDING_ID)?.createdAt,forwarded.currentStageStartedAt,
 'Data da criação da pendência não é a data de encaminhamento informada');
const repeated=synchronizeApprovalForwardingPending(first,stages,now,first);
assert.deepEqual(repeated,first,'Revalidar o processo não duplica pendências');

// O operador informa data E hora local; o sistema registra um instante ISO.
const input='2026-11-18T10:30';
const iso=approvalLocalDateTimeToIso(input);
assert.ok(iso&&iso.includes('T'),'O formato local completo é aceito');
assert.equal(approvalIsoToLocalDateTime(iso!),input,'Abrir novamente preserva hora local exata');
assert.equal(approvalLocalDateTimeToIso('2026-11-18'),null,'Sem hora não salvar');
assert.equal(approvalLocalDateTimeToIso('2026-02-30T10:30'),null,'Data inexistente não deve ser salva');
assert.equal(approvalLocalDateTimeToIso('2026-11-18T99:99'),null,'Horário impossível não deve ser salvo');

const entered=synchronizeApprovalForwardingPending({
 ...first,approvalForwardedAt:iso!,approvalForwardedBy:'Operador',
},stages,'2026-11-18T13:35:00.000Z',first);
assert.equal(entered.pendings.find(p=>p.id===APPROVAL_FORWARDING_PENDING_ID)?.status,'concluida');
assert.equal(visibleApprovalForwardingPending(entered,stages),null,
 'Após salvar a data/hora a pendência deve desaparecer da aba');
assert.equal(missingApprovalForwardingDateTime(entered,stages),false);
assert.equal(entered.approvalForwardedAt,iso);
assert.equal(entered.pendings.length,1,'Pendência concluída preserva auditoria');
const removed=synchronizeApprovalForwardingPending({
 ...entered,approvalForwardedAt:undefined,approvalForwardedBy:undefined,
},stages,now,entered);
assert.equal(removed.approvalForwardedAt,undefined);
assert.equal(removed.approvalForwardedBy,undefined);
assert.equal(removed.pendings.find(p=>p.id===APPROVAL_FORWARDING_PENDING_ID)?.status,'pendente');
assert.equal(removed.pendings.find(p=>p.id===APPROVAL_FORWARDING_PENDING_ID)?.completedAt,undefined);
const serializedRemoval=JSON.parse(JSON.stringify(removed)) as ProcessTask;
assert.equal(reconcileProcessFields(entered,serializedRemoval,entered).approvalForwardedAt,undefined);
assert.throws(()=>reconcileProcessFields(entered,serializedRemoval,
 {...entered,approvalForwardedAt:'2026-11-18T13:12:00.000Z'}),/CONFLITO DE SINCRONIZAÇÃO/);
const closing=synchronizeApprovalForwardingPending({
 ...first,currentStageId:'finance',approvalForwardedAt:undefined,
},stages,now,first);
assert.equal(closing.pendings.find(p=>p.id===APPROVAL_FORWARDING_PENDING_ID)?.status,'cancelada',
 'Ao deixar aprovação sem registro não manter pendência ativa fora da aba');
assert.equal(missingApprovalForwardingDateTime(closing,stages),false);
const reentered=synchronizeApprovalForwardingPending({
 ...entered,currentStageId:'review',
},stages,now,entered);
const newCycle=synchronizeApprovalForwardingPending({
 ...reentered,currentStageId:'approval',
},stages,'2026-11-19T08:00:00.000Z',reentered);
assert.equal(newCycle.approvalForwardedAt,undefined,'Novo envio não reutiliza hora de aprovação anterior');
assert.equal(newCycle.pendings.find(p=>p.id===APPROVAL_FORWARDING_PENDING_ID)?.status,'pendente');
assert.equal(newCycle.pendings.filter(p=>p.id===APPROVAL_FORWARDING_PENDING_ID).length,1);

// O resumo textual não exibe pendências; a validação permanece na aba Aprovação.
// O processo sai do resumo após a data e hora serem registradas.
const before=generateApprovalProcessesSummary([first],stages,new Date(now));
assert.doesNotMatch(before,/PENDÊNCIA: INFORMAR DATA E HORA DO ENCAMINHAMENTO PARA APROVAÇÃO/);
const after=generateApprovalProcessesSummary([entered],stages,new Date(now));
assert.doesNotMatch(after,/PENDÊNCIA: INFORMAR DATA E HORA/);
assert.equal(after,'','Processo com data e hora confirmadas deve sair somente do resumo textual; continua na aba Aprovação');
assert.equal(generateApprovalProcessesSummary([first,entered],[],new Date(now)).includes('RESUMO DOS PROCESSOS'),true,'Sem catálogo de etapas, processos ainda sem data permanecem elegíveis');
assert.equal(generateApprovalProcessesSummary([entered],[],new Date(now)),'','Registro confirmado deixa o resumo até quando o catálogo de etapas está carregando');
const outside=generateApprovalProcessesSummary([base],stages,new Date(now));
assert.doesNotMatch(outside,/PENDÊNCIA: INFORMAR DATA E HORA/);

const modal=readFileSync('src/components/ProcessDetailModal.tsx','utf8');
assert.match(modal,/data-testid="approval-forwarding-datetime-input"/);
assert.match(modal,/type="datetime-local"/);
assert.match(modal,/Apagar data e hora/);
assert.match(modal,/saveApprovalForwardingDateTime/);
assert.match(modal,/if\(missingApprovalForwardingDateTime\(task,stages\)\)/,
 'Não permitir decisão de aprovação enquanto falta data/hora');
assert.match(modal,/p\.id===APPROVAL_FORWARDING_PENDING_ID/,
 'Pendência possui atalho para informar data/hora, sem botão de conclusão manual');
const list=readFileSync('src/components/ProcessListView.tsx','utf8');
assert.match(list,/enableApprovalSummary\?tasks\.filter\(approvalSummaryEligible\)/,
 'Resumo da aba Aprovação usa filtro único de elegibilidade');
assert.match(list,/hasApprovalForwardingDateTime\(task\)/,
 'Registro de encaminhamento confirmado deve remover processo do resumo');
assert.match(list,/approvalSummaryMembers/,'A prévia aberta deve atualizar quando o registro é concluído');
assert.doesNotMatch(list,/approval-forwarding-pendings-summary/,'Não exibir painel de pendências dentro do resumo');
assert.doesNotMatch(list,/processo\(s\) com pendência: informar data e hora/i,'Não exibir alerta de pendências no resumo');
const app=readFileSync('src/App.tsx','utf8');
assert.match(app,/onOpenApprovalPending=\{task=>\{setCommentRequestedTab\('aprovacao'\);setSelectedTask\(task\);\}\}/,'Resumo deve direcionar diretamente à aba Aprovação');
assert.match(app,/synchronizeApprovalForwardingPending\(updatedTask,stages,nowIso,task\)/);
assert.match(app,/synchronizeApprovalForwardingPending\(updatedTask,stages,new Date\(\)\.toISOString\(\),previousTask\)/);
const shared=readFileSync('src/services/sharedProcesses.ts','utf8');
assert.match(shared,/synchronizeApprovalForwardingPending\(updated,stages,nowIso,task\)/,
 'Movimentação em lote deve produzir a mesma pendência persistida');
console.log('Data e hora do encaminhamento: campos, pendência, ciclo, resumo, edição e Firestore: OK.');
