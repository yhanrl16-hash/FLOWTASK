import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildFinalHandoffComment} from '../src/utils/finalHandoffComment';
import type {ProcessTask} from '../src/types';
import {appendStageTransitionComment,automaticStageTransitionComment,stageTransitionCommentText,stageTransitionSuggestion,isApprovalDestination,stageApprovalTechnicalSuggestion,renderStageCommentTemplate,APPROVAL_STAGE_COMMENT_TEMPLATE,finalStageCommentText} from '../src/utils/stageTransitionComment';

const actor={id:'uid-1',name:'Pessoa Autorizada',role:'Administrador'};
const timestamp='2026-11-10T10:00:00.000Z';
assert.equal(stageTransitionCommentText('Conferência e Aprovação'),'PROCESSO ENCAMINHADO PARA CONFERÊNCIA E APROVAÇÃO.');
assert.equal(stageTransitionCommentText('  Pagamento   de Parcelas '),'PROCESSO ENCAMINHADO PARA PAGAMENTO DE PARCELAS.');
assert.throws(()=>stageTransitionCommentText('   '),/destino/);
const manual={id:'manual-1',authorName:'Outra Pessoa',authorRole:'Operador',content:'OBSERVAÇÃO MANUAL ORIGINAL',createdAt:timestamp,isResolved:false};
const input={comments:[manual]};
const saved=appendStageTransitionComment(input,'history-1','Aprovação',actor,timestamp);
assert.equal(saved.length,2,'A movimentação acrescenta um comentário automático');
assert.equal(saved[0].content,'PROCESSO ENCAMINHADO PARA APROVAÇÃO.');
assert.equal(saved[0].id,'stage-auto-history-1');
assert.equal(saved[0].authorId,actor.id);
assert.equal(saved[1],manual,'Comentário manual e histórico permanecem intactos');
assert.deepEqual(input.comments,[manual],'O processo anterior não é alterado por referência');
assert.deepEqual(appendStageTransitionComment({comments:saved},'history-1','Aprovação',actor,timestamp),saved,'Reprocessamento do mesmo histórico não duplica comentário');
assert.equal(appendStageTransitionComment({comments:saved},'history-2','Arquivo',actor,timestamp).length,3,'Movimentação legítima posterior cria registro distinto');
assert.equal(automaticStageTransitionComment('history-1','Aprovação',actor,timestamp).createdAt,timestamp);
const editedText='PROCESSO ENCAMINHADO PARA APROVAÇÃO. DOCUMENTOS JÁ CONFERIDOS.';
const edited=appendStageTransitionComment(input,'history-edit','Aprovação',actor,timestamp,editedText);
assert.equal(edited.length,2,'Texto editado cria somente um comentário');
assert.equal(edited[0].content,editedText,'O texto realmente editado no formulário é preservado');
assert.equal(edited[1],manual,'Editar a sugestão não substitui comentários anteriores');
assert.equal(automaticStageTransitionComment('history-edit','Aprovação',actor,timestamp,editedText).content,editedText);
const approvalTask:Parameters<typeof stageApprovalTechnicalSuggestion>[0]={
 category:'Distrato Unilateral',priority:'alta',clientId:'37157',clientName:'Wilson Luiz Gomes',
 quadra:'06',lote:'23',loteamento:'B1 EMPREENDIMENTOS IMOBILIARIOS',enterprise:'',companySpe:'',
 customFields:{'Caminho do documento':'Z:\\COBRANÇA\\DOCUMENTOS - WILSON LUIZ GOMES.pdf'},
 documents:[],
};
const approval={name:'Aguardando Aprovação',isApprovalStage:true};
assert.equal(isApprovalDestination(approval),true);
assert.equal(isApprovalDestination({name:'Aguardando Assinatura',isApprovalStage:false}),false);
const suggested=stageTransitionSuggestion(approval,approvalTask);
assert.match(suggested,/PROCESSO ENCAMINHADO PARA AGUARDANDO APROVAÇÃO\./);
assert.match(suggested,/PROCESSO DE DISTRATO UNILATERAL/);
assert.match(suggested,/PRIORIDADE ALTA/);
assert.match(suggested,/ID: 37157 - WILSON LUIZ GOMES - QD 06 - LT 23 - B1 EMPREENDIMENTOS IMOBILIARIOS/);
assert.ok(suggested.includes(approvalTask.customFields!['Caminho do documento']));
assert.equal(stageTransitionSuggestion({name:'Aguardando Assinatura'},approvalTask),'PROCESSO ENCAMINHADO PARA AGUARDANDO ASSINATURA.');
const noPath=stageApprovalTechnicalSuggestion({...approvalTask,customFields:{},documents:[]});
assert.doesNotMatch(noPath,/CAMINHO:/,'Não inventar caminho de documento');
const noId=stageApprovalTechnicalSuggestion({...approvalTask,clientId:'',clientName:'',quadra:'',lote:'',loteamento:'',enterprise:'',companySpe:''});
assert.doesNotMatch(noId,/^(?:ID:|.* - QD |.* - LT )/m,'Não inventar identificação, quadra ou lote ausentes');
assert.match(stageTransitionSuggestion({name:'Aprovação pela Diretoria'},approvalTask),/PRIORIDADE ALTA/);
assert.equal(stageApprovalTechnicalSuggestion({...approvalTask,category:'Acordo Jurídico'}).split('\n')[0],'PROCESSO DE ACORDO JURÍDICO');
const configured=stageTransitionSuggestion({
 name:'Conferência Final',
 commentSuggestionTemplate:'{ENCAMINHAMENTO}\nPROCESSO DE {CATEGORIA}\nPRIORIDADE {PRIORIDADE}\n{IDENTIFICACAO}\nCAMINHO: "{CAMINHO}"',
},approvalTask);
assert.match(configured,/PROCESSO ENCAMINHADO PARA CONFERÊNCIA FINAL\./);
assert.match(configured,/PRIORIDADE ALTA/);
assert.match(configured,/ID: 37157 - WILSON LUIZ GOMES/);
assert.ok(configured.includes(approvalTask.customFields!['Caminho do documento']));
const noDocument=stageTransitionSuggestion({
 name:'Aguardando Conferência',
 commentSuggestionTemplate:'{ENCAMINHAMENTO}\nCAMINHO: "{CAMINHO}"\nPRIORIDADE {PRIORIDADE}',
},{...approvalTask,customFields:{},documents:[]});
assert.doesNotMatch(noDocument,/CAMINHO:/);
assert.match(noDocument,/PRIORIDADE ALTA/);
assert.equal(stageTransitionSuggestion({name:'Conferência',commentSuggestionTemplate:''},approvalTask),'PROCESSO ENCAMINHADO PARA CONFERÊNCIA.');
assert.equal(stageTransitionSuggestion({name:'Aprovação',isApprovalStage:true,commentSuggestionTemplate:''},approvalTask),renderStageCommentTemplate(APPROVAL_STAGE_COMMENT_TEMPLATE,{name:'Aprovação'},approvalTask));
assert.doesNotMatch(stageTransitionSuggestion({name:'Conferência',commentSuggestionTemplate:'{CHAVE_SECRETA}'},approvalTask),/CHAVE_SECRETA/);
// Exercícios distintos da imagem, valores sintéticos e mesma programação.
const fiscalTask={...approvalTask,category:'Distrato Unilateral',comments:[],
 adminCancellationData:{
  refundBaseAmount:5000,iptuAdminRate:0,iptuYearsDescription:'2021 A 2023',wasteFeeYearsDescription:'2022',
  iptuRevenueItems:[2021,2022,2023].map(year=>({id:'tax-'+year,description:'IPTU',year,period:String(year),amount:100})),
  costRevenueItems:[
   {id:'tax-copy',description:'IPTU',year:2022,period:'2022',amount:25},
   {id:'waste',description:'LIXO',year:2022,period:'2022',amount:60},
   {id:'notice',description:'Notificação via cartório',period:'',amount:100}
  ]
 },
 paymentAllocations:{
  iptu:{paymentDate:'2027-03-04',paymentProcessNumber:'PG-123'},
  costs:{paymentDate:'2027-03-04',paymentProcessNumber:'PG-123'},
  provisioned:{paymentDate:'2027-04-10',paymentProcessNumber:'PG-456'}
 }
} as unknown as ProcessTask;
const originalFiscal=JSON.stringify(fiscalTask);
const finalText=stageTransitionSuggestion({name:'Finalizado',isFinal:true},fiscalTask);
assert.ok(finalText.endsWith('PROCESSO FINALIZADO'));
assert.doesNotMatch(finalText,/PROCESSO ENCAMINHADO PARA PAGAMENTO/);
assert.doesNotMatch(finalText,/TRIBUTOS E DEMAIS ENCARGOS:/,'Tributos já discriminados não aparecem duas vezes');
const groupedPayment=finalText.split('\n').find(line=>line.startsWith('04/03/2027:'));
assert.equal(groupedPayment,'04/03/2027: PROC. PG-123 — IPTU (2021 A 2023), LIXO (2022), NOTIFICAÇÃO VIA CARTÓRIO');
assert.match(finalText,/PROC\. PG-123/);
assert.equal(JSON.stringify(fiscalTask),originalFiscal);
assert.ok(buildFinalHandoffComment(fiscalTask).endsWith('PROCESSO ENCAMINHADO PARA ARQUIVO E PAGAMENTO'),'Remessa mantém seu comportamento');
assert.ok(appendStageTransitionComment(fiscalTask,'final-1','Finalizado',actor,timestamp)[0].content.endsWith('PROCESSO FINALIZADO'));
assert.ok(stageTransitionSuggestion({name:'Concluído'},fiscalTask).endsWith('PROCESSO FINALIZADO'));
assert.ok(stageTransitionSuggestion({name:'Finalizado',isPaymentStage:true},fiscalTask).endsWith('PROCESSO FINALIZADO'));
assert.ok(stageTransitionSuggestion({name:'Encerramento',isFinal:true},fiscalTask).endsWith('PROCESSO FINALIZADO'));
const nonContinuous={...fiscalTask,adminCancellationData:{...fiscalTask.adminCancellationData!,iptuYearsDescription:'2021, 2023',iptuRevenueItems:[{id:'a',description:'IPTU',period:'2021',amount:100},{id:'b',description:'IPTU',period:'2023',amount:100}],costRevenueItems:[]}};
assert.match(buildFinalHandoffComment(nonContinuous),/IPTU \(2021, 2023\)/,'Não inventar exercício intermediário');
const sameReference={...fiscalTask,paymentAllocations:{...fiscalTask.paymentAllocations,provisioned:{paymentDate:'2027-04-10',paymentProcessNumber:'PG-123'}}};
const common=buildFinalHandoffComment(sameReference);
assert.equal((common.match(/PAGAMENTOS PREVISTOS:/g)||[]).length,1);
assert.equal((common.match(/PROC\. PG-123/g)||[]).length,2,'A referência aparece somente nas datas às quais pertence');
assert.match(common,/04\/03\/2027:/);
assert.match(common,/10\/04\/2027:/);
assert.ok(buildFinalHandoffComment(sameReference,'pagamento').endsWith('PROCESSO ENCAMINHADO PARA PAGAMENTO'));
const separateDates={...fiscalTask,paymentAllocations:{...fiscalTask.paymentAllocations,costs:{paymentDate:'2027-03-05',paymentProcessNumber:'PG-999'}}};
const separate=buildFinalHandoffComment(separateDates);
assert.match(separate,/04\/03\/2027:/);
assert.match(separate,/05\/03\/2027:/);

assert.equal(finalStageCommentText({name:'Finalizado'},'OBSERVAÇÃO MANUAL\n\nPROCESSO ENCAMINHADO PARA PAGAMENTO'),'OBSERVAÇÃO MANUAL\n\nPROCESSO FINALIZADO');
assert.equal(finalStageCommentText({name:'Arquivo'},'PROCESSO ENCAMINHADO PARA PAGAMENTO'),'PROCESSO ENCAMINHADO PARA PAGAMENTO');
const managerSource=readFileSync('src/components/StageManagerModal.tsx','utf8');
assert.match(managerSource,/Configurar comentário sugestivo/);
assert.match(managerSource,/Salvar modelo desta etapa/);
assert.match(managerSource,/commentSuggestionTemplate:commentTemplateDraft.trim/);
const sharedStageSource=readFileSync('src/services/sharedStages.ts','utf8');
assert.match(sharedStageSource,/commentSuggestionTemplate.length>4000/);
const app=readFileSync('src/App.tsx','utf8');
const bulk=readFileSync('src/services/sharedProcesses.ts','utf8');
assert.ok(app.includes('appendStageTransitionComment(task,newHistoryEntry.id,newStage.name,currentUser,nowIso,comment)'), 'Transição individual salva o texto do campo editável');
assert.ok(!app.includes('content: `[Movimentação para'), 'Não duplica o comentário em outra entrada');
assert.ok(bulk.includes('isFinalCommentStage(destination)?stageTransitionSuggestion(destination,task)'), 'Conclusão em lote utiliza o destino real');
const modal=readFileSync('src/components/StageChangeModal.tsx','utf8');
assert.ok(modal.includes('const [comment, setComment] = useState(() =>'), 'Sugestão preenchida no próprio campo');
assert.ok(modal.includes('stageTransitionSuggestion(initialStage,task)'), 'O próprio campo inclui o modelo de aprovação');
assert.ok(modal.includes('stageTransitionSuggestion(destination,task)'), 'Troca de etapa atualiza sugestão não editada');
assert.ok(modal.includes('Restaurar sugestão da etapa'), 'Usuário pode restaurar modelo após editar');
assert.ok(modal.includes('setComment(e.target.value);setCommentEdited(true)'), 'Permite edição manual do comentário');
assert.ok(!modal.includes('Comentário automático que será registrado'), 'Não cria caixa de prévia paralela');
assert.ok(bulk.includes('comments:appendStageTransitionComment(task,change.id,destination.name,actor,nowIso,'),'Transição em lote registra comentário na mesma transação do Firestore');
assert.ok(modal.includes('if (!comment.trim())'), 'Não confirma encaminhamento com comentário vazio');
assert.match(bulk,/if\(task\.currentStageId===destination\.id\)throw/,'Não comentar sem mudança efetiva de etapa');
console.log('Comentários de transição: destino real, edição manual, integridade, idempotência e lote OK.');

const multiReference={id:'compact-test',taskName:'ID: 999 - TITULAR TESTE - CAMPO BELLO (ICONE)',enterprise:'ICONE',paymentEntries:[
 {id:'a',purpose:'IPTU',processNumber:'6364',plannedDate:'2026-12-09',amountCents:22931,status:'programado'},
 {id:'b',purpose:'IPTU',processNumber:'6447',plannedDate:'2026-12-09',amountCents:20138,status:'programado'},
 {id:'c',purpose:'CUSTAS',processNumber:'6364',plannedDate:'2027-01-11',amountCents:79205,status:'programado'},
 {id:'d',purpose:'Restituição ao titular',processNumber:'6364',plannedDate:'2029-01-10',amountCents:142788,status:'programado'},
 {id:'e',purpose:'IPTU',processNumber:'6364',plannedDate:'2026-12-09',amountCents:100,status:'programado'}
]} as unknown as ProcessTask;
const compact=buildFinalHandoffComment(multiReference,'finalizado');
assert.equal((compact.match(/09\/12\/2026/g)||[]).length,1);
assert.match(compact,/09\/12\/2026: PROC\. 6364 — IPTU; PROC\. 6447 — IPTU/);
assert.equal((compact.match(/ICONE/g)||[]).length,1);
assert.match(compact,/11\/01\/2027: PROC\. 6364 — CUSTAS/);
assert.match(compact,/10\/01\/2029: PROC\. 6364 — RESTITUIÇÃO AO TITULAR/);
assert.ok(compact.endsWith('PROCESSO FINALIZADO'));
