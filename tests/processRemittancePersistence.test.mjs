import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {transformSync} from 'esbuild';
const compile=path=>transformSync(readFileSync(path,'utf8'),{loader:'ts',format:'cjs'}).code;
const helperModule={exports:{}};
new Function('module','exports',compile('src/utils/processRemittance.ts'))(helperModule,helperModule.exports);
const helpers=helperModule.exports;
const reconciliationModule={exports:{}};
new Function('module','exports',compile('src/utils/processFieldReconciliation.ts'))(reconciliationModule,reconciliationModule.exports);
const commentDeletionModule={exports:{}};
new Function('module','exports',compile('src/utils/deleteProcessComment.ts'))(commentDeletionModule,commentDeletionModule.exports);
const stageCommentModule={exports:{}};
const stageRequire=(id)=>{
 if(id==='./refundDeductions')return {getAdministrativeRefund:task=>({
  finalAmount:task.distratoData?.totalToReceive||0,allocationRows:[],
 })};
 if(id==='./paymentAllocations')return {resolvePaymentAllocations:task=>task.paymentAllocations||{}};
 throw Error('Módulo de transição inesperado no teste: '+id);
};
new Function('module','exports','require',compile('src/utils/stageTransitionComment.ts'))(
 stageCommentModule,stageCommentModule.exports,stageRequire);
let rows=new Map(),writes=[],reads=0,failWrites=false;
const fire={collection:()=>({}),doc:(_collection,id)=>({id}),runTransaction:async(_db,callback)=>{
 const staged=[];
 const result=await callback({get:async ref=>{reads++;return {exists:()=>rows.has(ref.id),data:()=>({task:rows.get(ref.id)}),ref};},update:(ref,value)=>{assert.equal(reads,rows.size,'Todas as leituras devem preceder as escritas');staged.push({ref,value});}});
 if(failWrites)throw Error('Permissão negada');
 for(const write of staged){writes.push(write);rows.set(write.ref.id,write.value.task);}
 return result;
}};
const mod={exports:{}};
const financeModule={exports:{}};
new Function('module','exports','require',compile('src/utils/financeDispatch.ts'))(financeModule,financeModule.exports,id=>id==='./postApprovalRequirements'?{afterApproval:t=>Boolean(t.approvalEffectiveRegistration)}:id==='./refundDeductions'?{getAdministrativeRefund:t=>({finalAmount:t.distratoData?.totalToReceive||0})}:id==='./sla'?{isTaskCanceled:()=>false}:(()=>{throw Error(id)})());
const require=id=>id==='../utils/driveProcessBackup'?{captureConfirmedProcessDocuments:()=>null}:id==='../utils/financeDispatch'?financeModule.exports:id==='./processIdentity'?{}:id==='../utils/processIdentity'?{standardTaskName:t=>t.taskName}:id==='firebase/firestore'?fire:id==='./accountAccess'?{accessDb:{}}:id==='./accessPolicy'?{canEditProcess:actor=>actor.active}:id==='../utils/processRemittance'?helpers:id==='../utils/stageTransitionComment'?stageCommentModule.exports:id==='../utils/deleteProcessComment'?commentDeletionModule.exports:id==='../utils/processFieldReconciliation'?reconciliationModule.exports:id==='../utils/processFolderPathPending'?{synchronizeFolderPathPending:task=>task}:id==='../utils/reviewPendings'?{preserveSavedReviewPendingStateOnStageChange:task=>task}:id==='../utils/approvalForwardingPending'?{synchronizeApprovalForwardingPending:task=>task}:id==='../utils/sla'?{SLA_MS:48*60*60*1000}:(()=>{throw Error(id)})();
new Function('module','exports','require',compile('src/services/sharedProcesses.ts'))(mod,mod.exports,require);
const actor={id:'uid',name:'Operador',active:true};
const base=id=>({id,processNumber:id,clientName:'Nome atualizado no servidor',auditLogs:[],currentStageId:'andamento',department:'Origem',approvalEffectiveRegistration:{approvedAt:'2026-10-26T09:00:00Z'},distratoData:{totalToReceive:500}});
rows=new Map([['1',base('1')],['2',base('2')]]);
const result=await mod.exports.forwardSharedProcesses(['1','2'],'Depto Financeiro','Conferir',actor,'batch');
assert.equal(writes.length,2);assert.equal(result[0].clientName,'Nome atualizado no servidor');assert.equal(result[0].currentStageId,'andamento');assert.equal(result[0].remittances[0].sentById,'uid');
reads=0;await mod.exports.forwardSharedProcesses(['1','2'],'Depto Financeiro','Conferir',actor,'batch');
assert.equal(rows.get('1').remittances.length,1,'Retry não duplica a remessa');
reads=0;await assert.rejects(()=>mod.exports.forwardSharedProcesses(['1'],'Depto Financeiro','',actor,'new-batch'),/já encaminhado/);
reads=0;writes=[];
await assert.rejects(()=>mod.exports.forwardSharedProcesses(['1','excluido'],'Arquivo Geral','',actor,'other',[],'2026-10-26T09:00'),/excluído/);
assert.equal(writes.length,0,'Processo ausente cancela o lote inteiro');
reads=0;failWrites=true;
await assert.rejects(()=>mod.exports.forwardSharedProcesses(['1','2'],'Arquivo Geral','',actor,'another',[],'2026-10-26T09:00'),/Permissão negada/);
assert.equal(rows.get('1').remittances.length,1,'Falha na persistência não registra sucesso parcial');
await assert.rejects(()=>mod.exports.forwardSharedProcesses(['1'],'Arquivo Geral','',{...actor,active:false},'another'),/permissão/);
failWrites=false;reads=0;rows=new Map([['1',rows.get('1')]]);
rows.get('1').workflowParticipants={aprovacao:{participantId:'janayna',name:'Janayna',department:'Diretoria & Controladoria'}};
rows.get('1').auditLogs.push({id:'participants-concurrent',action:'Responsáveis por função',user:'Operador real'});
rows.get('1').processNumber='PROC-2026-0042';
rows.get('1').taskName='Título personalizado';
rows.get('1').auditLogs.push({id:'identity-manual',action:'Edição de identificação',user:'Operador real'});
rows.get('1').auditLogs.push({id:'identity-concurrent',action:'Padronização de identificação',user:'Operador real'});
await mod.exports.saveSharedProcess({...base('1'),clientName:'Edição posterior'},true);
assert.equal(rows.get('1').clientName,'Edição posterior');
assert.equal(rows.get('1').taskName,'Título personalizado','Salvamento de outra aba não padroniza ou apaga o nome livre');
assert.ok(rows.get('1').auditLogs.some(row=>row.id==='identity-manual'));
rows.get('1').completionRegistration={registeredAt:'2026-10-27',registeredBy:'Operador real',registeredById:'uid',stageId:'final'};
rows.get('1').currentStageId='final';rows.get('1').timers=[];rows.get('1').history=[];rows.get('1').auditLogs.push({id:'completion-new',action:'Conclusão registrada'});
reads=0;await mod.exports.saveSharedProcess({...base('1'),currentStageId:'andamento'},true);
assert.equal(rows.get('1').currentStageId,'final','Editor antigo não reabre processo concluído');
assert.ok(rows.get('1').completionRegistration);assert.ok(rows.get('1').auditLogs.some(row=>row.id==='completion-new'));
assert.equal(rows.get('1').processNumber,'PROC-2026-0042','Editor antigo não desfaz identificação padronizada');
assert.ok(rows.get('1').auditLogs.some(row=>row.id==='identity-concurrent'));
assert.equal(rows.get('1').workflowParticipants.aprovacao.name,'Janayna','Editor antigo não apaga indicação concorrente');
assert.ok(rows.get('1').auditLogs.some(row=>row.id==='participants-concurrent'),'Auditoria da indicação é preservada');
assert.equal(rows.get('1').remittances.length,1,'Editor antigo não apaga remessa concorrente');
assert.ok(rows.get('1').auditLogs.some(row=>row.action==='Demanda encaminhada'));
reads=0;rows=new Map();writes=[];
await assert.rejects(()=>mod.exports.saveSharedProcess(base('1'),true),/excluído/);
assert.equal(writes.length,0,'Edição não recria processo excluído');
// Encaminhamento real ao Arquivo também deve criar o comentário uma única
// vez, no mesmo snapshot da remessa; não confundir com simples status.
reads=0;writes=[];
rows=new Map([['archive',{...base('archive'),comments:[],auditLogs:[],
 distratoData:{totalToReceive:200}}]]);
const forwarded=await mod.exports.forwardSharedProcesses(['archive'],'Arquivo Geral','Conferência',actor,'archive-batch',[],'2026-10-26T09:00');
assert.equal(forwarded.length,1);
assert.equal(forwarded[0].remittances[0].effectiveSentAt,'2026-10-26T12:00:00.000Z');
assert.equal(forwarded[0].comments.length,1,'Remessa ao Arquivo cria comentário correspondente');
assert.equal(forwarded[0].comments[0].id,'stage-auto-remittance-archive-batch-archive');
assert.match(forwarded[0].comments[0].content,/PROCESSO ENCAMINHADO PARA ARQUIVO/);
assert.equal(rows.get('archive').comments.length,1,'Comentário na mesma transação do registro de remessa');
reads=0;
await mod.exports.forwardSharedProcesses(['archive'],'Arquivo Geral','Conferência',actor,'archive-batch',[],'2026-10-26T09:00');
assert.equal(rows.get('archive').comments.length,1,'Retry de remessa não duplica comentário');
console.log('Remessa transacional: dados atuais, gravação atômica, ausência, falha, permissão e retry idempotente OK.');
