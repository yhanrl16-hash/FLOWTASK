import assert from 'node:assert/strict';
import type {Stage} from '../src/types';
import {FLOW_PROCESS_TYPES} from '../src/utils/flowWorkspacePlan';
import {suggestMatrixComment,MATRIX_COMMENT_MARKERS,templateMarkers} from '../src/utils/matrixCommentSuggestions';
const stage:Stage={id:'stage-5',name:'Aguardando Aprovação',order:5,color:'#888888',badgeBg:'',badgeText:'',isApprovalStage:true};
for(const category of FLOW_PROCESS_TYPES){
 const approval=suggestMatrixComment(category.id,stage);
 assert.ok(approval.markers.includes('ENCAMINHAMENTO'));
 assert.ok(approval.markers.includes('PRIORIDADE'));
 assert.ok(approval.markers.includes('CAMINHO'));
 assert.ok(approval.markers.every(m=>MATRIX_COMMENT_MARKERS.includes(m)));
 const payment=suggestMatrixComment(category.id,{...stage,name:'Aguardando Pagamento',isApprovalStage:false,isPaymentStage:true});
 assert.equal(payment.optional.includes('PAGAMENTO_IPTU_TAXAS'),category.id!=='Acordo Jurídico');
 const archived=suggestMatrixComment(category.id,{...stage,name:'Arquivo',isApprovalStage:false});
 assert.equal(archived.special,true);
 assert.equal(archived.template,'');
 const finished=suggestMatrixComment(category.id,{...stage,name:'Finalizado',isApprovalStage:false,isFinal:true});
 assert.equal(finished.special,true);
}
const custom={...stage,commentSuggestionTemplate:'{ETAPA} {NOME_CLIENTE}'};
const suggestion=suggestMatrixComment('Distrato Bilateral',custom);
assert.deepEqual(suggestion.active,['ETAPA','NOME_CLIENTE']);
assert.equal(custom.commentSuggestionTemplate,'{ETAPA} {NOME_CLIENTE}');
assert.deepEqual(templateMarkers('{ETAPA} {ETAPA} {INEXISTENTE}'),['ETAPA']);
console.log('Marcadores sugeridos por processo e etapa: tokens válidos, pagamento condicional, arquivo específico e modelo vigente preservado.');
