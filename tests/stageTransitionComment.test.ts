import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {appendStageTransitionComment,automaticStageTransitionComment,stageTransitionCommentText,stageTransitionSuggestion,isApprovalDestination,stageApprovalTechnicalSuggestion,renderStageCommentTemplate,APPROVAL_STAGE_COMMENT_TEMPLATE} from '../src/utils/stageTransitionComment';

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
