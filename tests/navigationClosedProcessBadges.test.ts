import assert from 'node:assert/strict';
import type {ProcessTask,Stage} from '../src/types';
import {navigationProcessLists,navigationGroupCount} from '../src/utils/navigationGroupCounts';
import {getProcessesInNavigationGroup} from '../src/utils/processNavigationCounts';
import {getArchiveNavigationBuckets} from '../src/utils/archiveNavigation';

const stages=[
 {id:'review',name:'Conferência',order:1,sidebarGroups:['Operacional']},
 {id:'approval',name:'Aguardando aprovação',order:2,isApprovalStage:true,sidebarGroups:['approvals','Operacional']},
 {id:'canceled-custom',name:'Processo cancelado',order:3,sidebarGroups:['approvals','Operacional']},
 {id:'canceled-flag',name:'Encerrado pelo administrador',order:4,isCanceled:true,sidebarGroups:['Operacional']},
 {id:'archive',name:'Arquivo',order:5,sidebarGroup:'archive'},
] as Stage[];
const row=(id:string,stage:string,patch:Partial<ProcessTask>={}):ProcessTask=>({
 id,processNumber:id,clientName:id,taskName:id,currentStageId:stage,currentAssignee:'Teste',
 currentStageStartedAt:'2026-11-09T08:00:00.000Z',history:[],approvals:[],timers:[],auditLogs:[],remittances:[],
 customFields:{CAMINHO:'Z:/teste.pdf'},comments:[],pendings:[
 {id:'post-approval:collection-status-52',status:'concluida',completedAt:'2026-11-09T08:00:00Z'},
 {id:'post-approval:capys-responsible-comment',status:'concluida',completedAt:'2026-11-09T08:00:00Z',notes:'Destinatário CAPYS: Pessoa de teste'}],
 ...patch,
} as unknown as ProcessTask);
const payment={paymentDate:'2026-12-10',paymentProcessNumber:'123'};
const archiveRemittance={destination:'Arquivo & Financeiro',sentAt:'2026-11-09T10:00:00Z',effectiveSentAt:'2026-11-09T09:00:00Z'} as NonNullable<ProcessTask['remittances']>[number];
const active=row('active','review',payment);
const pendingApproval=row('approval','approval');
const canceled=row('canceled','canceled-custom',payment);
const canceledFlag=row('canceled-flag','canceled-flag',payment);
const canceledLegacy=row('canceled-legacy','stage-12',payment);
const archived=row('archived','review',{...payment,isArchived:true,archiveDestination:'Arquivo Geral'});
const remitted=row('remitted','approval',{...payment,remittances:[archiveRemittance]});
const returned=row('returned','review',{...payment,currentStageStartedAt:'2026-11-10T08:00:00Z',remittances:[archiveRemittance]});
const pendingArchive=row('pending-archive','archive');
const tasks=[active,pendingApproval,canceled,canceledFlag,canceledLegacy,archived,remitted,returned,pendingArchive];
const now=new Date('2026-12-06T21:00:00Z');
for(const clockReady of [true,false]){
 const lists=navigationProcessLists(tasks,stages,'Teste',now,clockReady);
 const excluded=new Set([canceled.id,canceledFlag.id,canceledLegacy.id,archived.id,remitted.id]);
 for(const [key,list] of Object.entries(lists)){
  if(key!=='archive')assert.ok(list.every(t=>!excluded.has(t.id)),key+' contém processo encerrado');
 }
 assert.deepEqual(lists.all_tasks.map(t=>t.id),[active.id,pendingApproval.id,returned.id,pendingArchive.id]);
 assert.deepEqual(lists.payments.map(t=>t.id),[active.id,returned.id]);
 assert.deepEqual(lists.approvals.map(t=>t.id),[pendingApproval.id]);
 const archive=getArchiveNavigationBuckets(tasks,stages);
 assert.equal(navigationGroupCount(['archive'],lists),archive.pending.length+archive.sent.length);
 assert.ok(lists.archive.some(t=>t.id===pendingArchive.id),'Pendentes de envio continuam no Arquivo');
 assert.equal(Object.hasOwn(lists,'overdue'),clockReady);
}
// O filtro é apenas de contadores, não elimina registros financeiros.
assert.ok(getProcessesInNavigationGroup(tasks,stages,'payments').some(t=>t.id===remitted.id));
assert.equal(tasks.length,9);
console.log('Contadores operacionais excluem cancelados e arquivados; preservam Arquivo, retorno e histórico.');
