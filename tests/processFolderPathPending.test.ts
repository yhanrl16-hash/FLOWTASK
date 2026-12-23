import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {ProcessTask,PendingItem} from '../src/types';
import {
 PROCESS_FOLDER_PATH_PENDING_ID,PROCESS_FOLDER_PATH_KEY,
 savedProcessFolderPath,synchronizeFolderPathPending,missingProcessFolderPath,
} from '../src/utils/processFolderPathPending';
import {pendingsWithSavedReview,synchronizeReviewPendings} from '../src/utils/reviewPendings';

const now='2026-11-18T12:00:00.000Z';
const base=(changes:Partial<ProcessTask>={}):ProcessTask=>({
 id:'process-123',currentAssignee:'Conferente',currentStageId:'stage-1',
 currentStageDeadlineAt:'2026-11-21T18:00:00Z',openedAt:'2026-11-15T11:00:00Z',
 pendings:[],comments:[],customFields:{},customFieldLabels:{},
 ...changes,
} as ProcessTask);
const folder=(task:ProcessTask)=>synchronizeFolderPathPending(task,now);
const id=PROCESS_FOLDER_PATH_PENDING_ID;
const missing=base();
assert.equal(pendingsWithSavedReview(missing).filter(x=>x.id===id).length,1,
 'Processos antigos exibem pendência sem precisar editar ou salvar a revisão');
assert.equal(missing.pendings.length,0,'Cálculo visual não modifica o processo compartilhado');
const added=folder(missing);
assert.equal(added.pendings.length,1);
assert.equal(added.pendings[0].id,id);
assert.equal(added.pendings[0].status,'pendente');
assert.equal(added.pendings[0].assignee,'Conferente');
assert.equal(added.pendings[0].deadline,missing.currentStageDeadlineAt);
assert.equal(added.pendings[0].createdAt,missing.openedAt);
assert.equal(folder(added).pendings.length,1,'Repetir a conferência não duplica pendências');

const other:PendingItem={
 id:'pend-manual',description:'Outra pendência',assignee:'Equipe',
 status:'em_andamento',createdAt:now,deadline:now,
};
const withOther=base({pendings:[other]});
assert.equal(folder(withOther).pendings.length,2);
assert.deepEqual(folder(withOther).pendings[0],other,'Pendências existentes não são modificadas');

const saved=folder({...added,customFields:{[PROCESS_FOLDER_PATH_KEY]:'\\\\servidor\\Distratos\\Processo123'}});
assert.equal(saved.pendings[0].status,'concluida','Inserir caminho conclui a pendência automaticamente');
assert.equal(saved.pendings[0].completedAt,now);
assert.equal(pendingsWithSavedReview(saved).filter(p=>p.status==='pendente').length,0);
const removed=folder({...saved,customFields:{[PROCESS_FOLDER_PATH_KEY]:'  '}});
assert.equal(removed.pendings[0].status,'pendente','Apagar caminho reabre a mesma pendência');
assert.equal(removed.pendings[0].completedAt,undefined);
assert.equal(removed.pendings[0].id,id);
assert.equal(folder(removed).pendings.length,1);
assert.equal(savedProcessFolderPath(removed),'',
 'Campo oficial vazio não pode ser compensado por comentário antigo');
const withLegacyComment=base({
 customFields:{[PROCESS_FOLDER_PATH_KEY]:''},
 comments:[{content:'Caminho do processo: /servidor/Antigo'}] as ProcessTask['comments'],
});
assert.equal(savedProcessFolderPath(withLegacyComment),'/servidor/Antigo',
 'Comentário de pasta salva é aceito mesmo com campo cadastral legado vazio');
assert.equal(folder(withLegacyComment).pendings.length,0);
const clearedComment=base({
 customFields:{[PROCESS_FOLDER_PATH_KEY]:''},
 comments:[{content:'Caminho do processo: '}] as ProcessTask['comments'],
});
assert.equal(savedProcessFolderPath(clearedComment),'');
assert.equal(folder(clearedComment).pendings[0].status,'pendente');

for(const placeholder of ['Não cadastrado','N/A','-','  PENDENTE  ']){
 const fake=base({customFields:{[PROCESS_FOLDER_PATH_KEY]:placeholder}});
 assert.equal(savedProcessFolderPath(fake),'','Placeholder não substitui um caminho real');
 assert.equal(folder(fake).pendings[0].status,'pendente');
}

const legacyComment=base({comments:[{
 content:'Caminho do processo: \\\\servidor\\Processo',
}] as ProcessTask['comments']});
assert.equal(savedProcessFolderPath(legacyComment),'\\\\servidor\\Processo');
assert.equal(folder(legacyComment).pendings.length,0,'Comentário antigo com caminho válido é aceito');
const legacyLabel=base({customFields:{coluna10:'  /arquivos/2026/processo '},
 customFieldLabels:{coluna10:'Caminho da pasta'}});
assert.equal(savedProcessFolderPath(legacyLabel),'/arquivos/2026/processo');
assert.equal(folder(legacyLabel).pendings.length,0,
 'Campo importado com rótulo de caminho é reconhecido');

// Marcada manualmente como concluída sem um caminho real deve voltar a pendente.
const falseCompletion=base({pendings:[{...added.pendings[0],status:'concluida',completedAt:now}]});
assert.equal(folder(falseCompletion).pendings[0].status,'pendente');

const conference={documents:[],rules:[],clientBlocks:[],hasClientBlockChecked:false,
 consultationResult:'',statusGeral:'em_conferencia' as const};
const keepReview=synchronizeReviewPendings(folder(withOther),conference,now);
assert(keepReview.some(p=>p.id===id),'Salvar revisão não descarta a pendência da pasta');
assert.deepEqual(keepReview.find(p=>p.id===other.id),other);

console.log('Pendência automática de caminho: criação, resolução, reabertura, legado e revisão OK.');

// A physical dossier never needs a digital folder path. The old pending ID is retained.
const physical=folder({...added,archiveMedium:'fisico'});
assert.equal(physical.pendings[0].status,'cancelada');
assert.equal(physical.pendings[0].id,id);
assert.equal(missingProcessFolderPath(physical),false);
assert.equal(folder(base({archiveMedium:'fisico'})).pendings.length,0);
assert.equal(pendingsWithSavedReview(physical).filter(p=>p.id===id&&['pendente','em_andamento'].includes(p.status)).length,0);
const digital=folder({...physical,archiveMedium:'digital'});
assert.equal(digital.pendings[0].id,id);
assert.equal(digital.pendings[0].status,'pendente');
assert.equal(missingProcessFolderPath(digital),true);
assert.equal(missingProcessFolderPath({...saved,archiveMedium:'digital'}),false);
assert.equal(missingProcessFolderPath(base()),true);

/** A luz deve acompanhar o caminho real do processo, não o número de anexos ou a aba ativa. */
assert.equal(missingProcessFolderPath({...missing,archiveMedium:'digital'}),true);
assert.equal(missingProcessFolderPath(saved),false);
assert.equal(missingProcessFolderPath(removed),true);
assert.equal(missingProcessFolderPath(falseCompletion),true);
assert.equal(missingProcessFolderPath(legacyComment),false);
assert.equal(missingProcessFolderPath(legacyLabel),false);
assert.equal(missingProcessFolderPath(physical),false);
assert.equal(missingProcessFolderPath(digital),true);
const detail=readFileSync('src/components/ProcessDetailModal.tsx','utf8');
const documentTab=detail.slice(detail.indexOf("id: 'documentos',"),detail.indexOf("id: 'aprovacao',"));
assert.match(documentTab,/hasAlert: missingProcessFolderPath\(task\)/);
assert.match(documentTab,/alertTitle: 'Caminho da pasta do processo pendente'/);
assert.match(detail,/tab\.hasAlert && \([\s\S]*?role="img"[\s\S]*?ft-pending-review-light/);
const css=readFileSync('src/index.css','utf8');
assert.match(css,/\.ft-pending-review-light\s*\{[\s\S]*?animation:ft-pending-review-blink 1\.05s ease-in-out infinite/);
assert.match(css,/@media\(prefers-reduced-motion:reduce\)\s*\{\s*\.flowtask-app \.ft-navigation-tab \.ft-pending-review-light \{animation:none/);
console.log('Documentos: luz compartilhada enquanto caminho obrigatório estiver ausente, com dispensa física e dados legados.');
