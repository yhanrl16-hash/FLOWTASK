import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {canEditProcessComment,editProcessComment} from '../src/utils/editProcessComment';
import {editGeneratedProcessComment,MAX_EDITED_PROCESS_COMMENT_LENGTH} from '../src/utils/editGeneratedProcessComment';
import {ProcessStandardCommentCard} from '../src/components/ProcessStandardCommentCard';
import {reconcileProcessComments,ProcessFieldConflictError} from '../src/utils/processFieldReconciliation';
import type {ProcessTask,CommentItem,User} from '../src/types';

const author={id:'u-1',name:'Ana',role:'Responsável',department:'Distratos',email:'ana@example.com',avatar:''} as User;
const other={id:'u-2',name:'Beto',role:'Responsável',department:'Distratos',email:'beto@example.com',avatar:''} as User;
const admin={id:'admin',name:'Admin',role:'Administrador',department:'Administração',email:'admin@example.com',avatar:''} as User;
const reply={id:'reply-1',authorName:'Beto',authorId:'u-2',authorRole:'Operador',
 content:'Resposta original',createdAt:'2026-11-10T10:00:00Z',isResolved:false} as CommentItem;
const comment={id:'comment-1',authorName:'Ana',authorId:'u-1',authorRole:'Operador',
 content:'Comentário original',createdAt:'2026-11-10T09:00:00Z',
 isResolved:false,replies:[reply]} as CommentItem;
const legacy={...comment,id:'comment-legacy',authorId:undefined,replies:[]};
const task={
 id:'process-1',processNumber:'PROC-001',category:'Distrato Unilateral',
 clientName:'Cliente Teste',clientId:'123',quadra:'01',lote:'02',
 loteamento:'Jardim Teste',comments:[comment,legacy],auditLogs:[],
 adminCancellationData:{refundBaseAmount:1000,cartorioCostsAmount:100}
} as unknown as ProcessTask;
assert.equal(canEditProcessComment(comment,author),true);
assert.equal(canEditProcessComment(comment,other),false);
assert.equal(canEditProcessComment(comment,admin),true);
assert.equal(canEditProcessComment(comment,author,reply.id),false);
assert.equal(canEditProcessComment(comment,other,reply.id),true);
assert.equal(canEditProcessComment(legacy,author),false,'Comentário legado sem ID de autor não pode ser assumido por nome');
assert.equal(canEditProcessComment(legacy,admin),true);

const edited=editProcessComment(task,comment.id,author,'Comentário original','Comentário corrigido');
assert.equal(edited.comments[0].content,'Comentário corrigido');
assert.equal(edited.comments[0].createdAt,comment.createdAt,'Manter a data da publicação');
assert.equal(edited.comments[0].replies?.[0].content,'Resposta original');
assert.equal(edited.comments[0].editedById,'u-1');
assert.ok(edited.comments[0].editedAt);
assert.equal(edited.auditLogs[0].action,'Comentário editado');
assert.equal(edited.auditLogs[0].previousValue,'Comentário original');
assert.equal(edited.auditLogs[0].newValue,'Comentário corrigido');
assert.equal(task.comments[0].content,'Comentário original','A edição é imutável');
assert.throws(()=>editProcessComment(task,comment.id,other,'Comentário original','Inválido'),/permissão/);
assert.throws(()=>editProcessComment(task,comment.id,author,'Versão desatualizada','Inválido'),/outra sessão/);
assert.throws(()=>editProcessComment(task,comment.id,author,'Comentário original',' '),/não pode ficar vazio/);
assert.throws(()=>editProcessComment(task,comment.id,author,'Comentário original','x'.repeat(4001)),/4.000/);
const editedReply=editProcessComment(task,comment.id,other,'Resposta original','Resposta corrigida',reply.id);
assert.equal(editedReply.comments[0].content,'Comentário original');
assert.equal(editedReply.comments[0].replies?.[0].content,'Resposta corrigida');
assert.equal(editedReply.auditLogs[0].action,'Resposta editada');
assert.deepEqual(reconcileProcessComments(task.comments,edited.comments,editedReply.comments,[])[0].replies?.[0].content,'Resposta corrigida',
 'Mudanças independentes de comentário e resposta não se perdem');
assert.throws(()=>reconcileProcessComments(task.comments,edited.comments,
 [editProcessComment(task,comment.id,admin,'Comentário original','Outra revisão').comments[0],legacy],[]),
 error=>error instanceof ProcessFieldConflictError,'Duas edições simultâneas do mesmo texto exigem revisão');

const originalFinancial=JSON.stringify(task.adminCancellationData);
const saved=editGeneratedProcessComment(task,'process',author,undefined,'Comentário oficial ajustado','Texto gerado');
assert.equal(saved.editedProcessComments?.process.content,'Comentário oficial ajustado');
assert.equal(saved.editedProcessComments?.process.baseText,'Texto gerado');
assert.equal(saved.editedProcessComments?.process.updatedById,author.id);
assert.equal(saved.auditLogs[0].action,'Comentário personalizado editado');
assert.equal(JSON.stringify(saved.adminCancellationData),originalFinancial,'Texto manual não altera valores');
assert.throws(()=>editGeneratedProcessComment(saved,'process',author,undefined,'Texto errado','Texto gerado'),/outra sessão/);
assert.throws(()=>editGeneratedProcessComment(task,'process',author,undefined,'x'.repeat(MAX_EDITED_PROCESS_COMMENT_LENGTH+1),'Texto gerado'),/10.000/);
assert.throws(()=>editGeneratedProcessComment(task,'process',author,undefined,' ','Texto gerado'),/Informe um comentário/);
const restored=editGeneratedProcessComment(saved,'process',admin,'Comentário oficial ajustado',undefined,'Texto gerado');
assert.equal(restored.editedProcessComments?.process,undefined);
assert.equal(restored.auditLogs[0].action,'Comentário personalizado restaurado');

const visible=renderToStaticMarkup(<ProcessStandardCommentCard task={saved} currentUser={author}
 onSaveCustomComment={()=>true}/>);
assert.ok(visible.includes('Editar comentário'),'Interface de edição aparece para o usuário autorizado');
assert.ok(visible.includes('Restaurar versão automática'));
assert.ok(visible.includes('Comentário oficial ajustado'),'A prévia usa o texto editado salvo');
const capys=renderToStaticMarkup(<ProcessStandardCommentCard purpose="capys" task={saved} currentUser={author}
 onSaveCustomComment={()=>true}/>);
assert.ok(capys.includes('Comentário oficial ajustado'),'CAPYS utiliza a mesma personalização salva');
const readOnly=renderToStaticMarkup(<ProcessStandardCommentCard task={saved}/>);
assert.ok(!readOnly.includes('>Editar comentário<'),'Sem permissão de escrita não há editor');
const modalSource=readFileSync('src/components/ProcessDetailModal.tsx','utf8');
const adminSource=readFileSync('src/components/CancelamentoAdminTab.tsx','utf8');
const agreementSource=readFileSync('src/components/AcordoJuridicoTab.tsx','utf8');
assert.ok(modalSource.includes("aria-label={'Editar comentário de '+comment.authorName}"),'Comentários publicados devem ter botão Editar');
assert.ok(modalSource.includes("aria-label={'Editar resposta de '+reply.authorName}"),'Respostas publicadas devem ter botão Editar');
assert.ok(modalSource.includes('onUpdateTask(updated)===false'),'Falha de gravação não deve ser silenciosa');
assert.ok(modalSource.includes('onSaveCustomComment={canEditAdmin?handleSaveCustomComment:undefined}'),'Edição de comentários oficiais depende da permissão existente');
assert.ok(adminSource.includes('purpose="capys" task={task}'),'Revisão CAPYS mantém a fonte oficial');
assert.ok(adminSource.includes('currentUser={commentEditorUser} onSaveCustomComment={onSaveCustomComment}'),'Revisão e ADM permitem salvar o comentário');
assert.ok(agreementSource.includes('currentUser={commentEditorUser} onSaveCustomComment={onSaveCustomComment}'),'Acordo jurídico permite salvar o comentário');
console.log('Edição de comentários, respostas e texto CAPYS: permissões, histórico, conflitos, restauração e dados financeiros preservados.');
