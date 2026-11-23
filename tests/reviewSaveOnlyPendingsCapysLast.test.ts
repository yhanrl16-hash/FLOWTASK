import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {getReviewRequirements,pendingsWithSavedReview,synchronizeReviewPendings} from '../src/utils/reviewPendings';
import type {ProcessTask,AdminConferenceData} from '../src/types';

const now='2026-11-16T19:00:00.000Z';
const conference:AdminConferenceData={
  documents:[
    {id:'doc-12',name:'Documento pendente',checked:false},
    {id:'doc-2',name:'Documento conferido',checked:true},
    {id:'doc-3',name:'Documento dispensado',checked:false,notApplicable:true},
  ],
  rules:[
    {id:'rule-1',title:'Conferência pendente',description:'Verificar',checked:false},
    {id:'rule-2',title:'Conferência concluída',description:'Conferido',checked:true},
  ],
  clientBlocks:[
    {code:'11',label:'Bloqueio dispensado',description:'N/A',checked:false,notApplicable:true,status:'nao_verificado'},
    {code:'06',label:'Bloqueio verificado',description:'Liberado',checked:true,status:'liberado'},
  ],
  hasClientBlockChecked:true,
  consultationResult:'Sem bloqueios impeditivos',
};
const task={
  id:'proc',processNumber:'N-001',category:'Distrato Unilateral',
  currentStageId:'review',currentAssignee:'Responsável',
  customFields:{'CAMINHO DO PROCESSO':'/servidor/processos/proc'},
  adminCancellationData:{conferenceData:conference},pendings:[],
} as unknown as ProcessTask;

// Na abertura da Revisão ou após salvar apenas dados administrativos,
// o checklist não pode materializar tarefas pendentes.
assert.equal(pendingsWithSavedReview(task).length,0);
assert.equal(pendingsWithSavedReview({...task,adminCancellationData:{...task.adminCancellationData!,conferenceData:conference}}).length,0);
const requirements=getReviewRequirements(task,conference);
assert.equal(requirements.filter(item=>!item.done&&!item.waived).length,2);
assert.deepEqual(requirements.filter(item=>!item.done&&!item.waived).map(item=>item.description),[
  'Revisão — Documento: Documento pendente',
  'Revisão — Conferência: Conferência pendente',
]);
// Apenas o salvamento explícito pode chamar a função de sincronização.
const persisted=synchronizeReviewPendings(task,conference,now);
const active=persisted.filter(item=>item.status==='pendente');
assert.equal(active.length,2);
assert.equal(persisted.length,2,'Não gerar pendências por informações já conferidas ou dispensadas');
const savedTask={...task,pendings:persisted};
assert.deepEqual(pendingsWithSavedReview(savedTask),persisted,'Somente os itens salvos aparecem na aba Pendências');
const repeated=synchronizeReviewPendings(savedTask,conference,now);
assert.deepEqual(repeated.map(item=>item.id),persisted.map(item=>item.id),'Salvar novamente não duplica');

const finished:AdminConferenceData={
 ...conference,
 documents:conference.documents.map(doc=>({...doc,checked:true})),
 rules:conference.rules.map(rule=>({...rule,checked:true})),
};
const empty=synchronizeReviewPendings({...task,adminCancellationData:{...task.adminCancellationData!,conferenceData:finished}},finished,now);
assert.equal(empty.filter(item=>item.status==='pendente').length,0,'Revisão totalmente conferida não cria pendências');

const modal=readFileSync('src/components/ProcessDetailModal.tsx','utf8');
const review=readFileSync('src/components/CancelamentoAdminTab.tsx','utf8');
assert.match(modal,/savedFromReview = false/,'Salvamentos comuns não sincronizam pendências');
assert.match(modal,/savedFromReview&&adminCancellationData.conferenceData/,'Exigir confirmação de origem da Revisão');
assert.match(review,/onUpdateAdminCancellation\(\{\.\.\.\(task\.adminCancellationData \|\| initial\),conferenceData\},undefined,true\)/,
 'Só o botão Salvar Revisão deve ativar a sincronização');
assert.match(review,/const checkedData=withoutStaleMaintenanceAllocation\(task,data\)/,
 'Salvar ADM preserva a sanitização financeira existente sem tocar na Revisão');
assert.match(review,/onUpdateAdminCancellation\(checkedData,\s*\{\s*processCalculationDate:calculationDate/,
 'Salvamento ADM continua independente e usa somente dados administrativos validados');

// CAPYS deve ser o último componente da aba Revisão, após checklists e bloqueios,
// não no início do roteiro.
const reviewStart=review.indexOf("{mode==='review' && (");
const reviewEnd=review.indexOf('{/* MÓDULOS DE VISTORIA & CARTÓRIO',reviewStart);
const reviewBody=review.slice(reviewStart,reviewEnd);
const cardIndex=reviewBody.indexOf('purpose="capys"');
const blocksIndex=reviewBody.indexOf('Registro do Resultado e Encaminhamento Obrigatório');
assert.ok(cardIndex>0&&blocksIndex>0&&cardIndex>blocksIndex,'Comentário oficial/CAPYS deve aparecer depois de todas as conferências');
assert.equal((reviewBody.match(/purpose="capys"/g)||[]).length,1,'Card CAPYS não deve ser duplicado');
console.log('Pendências apenas após Salvar Revisão e comentário CAPYS na última posição: OK.');
