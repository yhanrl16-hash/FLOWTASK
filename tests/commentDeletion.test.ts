import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {canDeleteProcessComment,removeProcessComment} from '../src/utils/commentDeletion';
import type {CommentItem,ProcessTask,User} from '../src/types';

const admin={id:'uid-admin',name:'Admin',role:'Administrador'} as User;
const author={id:'uid-author',name:'Maria',role:'Responsável'} as User;
const stranger={id:'uid-other',name:'João',role:'Responsável'} as User;
const comment={id:'c1',authorId:'uid-author',authorName:'Maria',authorRole:'Responsável',content:'Comentário original',createdAt:'2026-11-01T10:00:00Z',isResolved:false,replies:[
 {id:'r1',authorId:'uid-other',authorName:'João',authorRole:'Responsável',content:'Resposta',createdAt:'2026-11-01T11:00:00Z',isResolved:false},
 {id:'r2',authorId:'uid-author',authorName:'Maria',authorRole:'Responsável',content:'Outra resposta',createdAt:'2026-11-01T12:00:00Z',isResolved:false},
]} as CommentItem;
const legacy={id:'old',authorName:'Maria',authorRole:'Responsável',content:'Histórico antigo',createdAt:'2026-10-01T10:00:00Z',isResolved:false} as CommentItem;
const other={id:'c2',authorId:'uid-other',authorName:'João',authorRole:'Responsável',content:'Outro comentário',createdAt:'2026-11-01T10:00:00Z',isResolved:false} as CommentItem;
const task={id:'p1',processNumber:'PROC-001',comments:[comment,other,legacy],auditLogs:[]} as unknown as ProcessTask;

assert.equal(canDeleteProcessComment(comment,author),true);
assert.equal(canDeleteProcessComment(comment,stranger),false);
assert.equal(canDeleteProcessComment(comment,admin),true);
assert.equal(canDeleteProcessComment(legacy,author),false,'Somente admin pode excluir comentário legado sem autorId');
assert.equal(canDeleteProcessComment(legacy,admin),true);

const date='2026-11-04T10:00:00.000Z';
const afterReply=removeProcessComment(task,{commentId:'c1',replyId:'r1'},stranger,date);
assert.deepEqual(afterReply.comments.map(c=>c.id),['c1','c2','old']);
assert.deepEqual(afterReply.comments[0].replies?.map(r=>r.id),['r2']);
assert.equal(task.comments[0].replies?.length,2,'Não alterar o original');
assert.equal(afterReply.auditLogs[0].action,'Resposta Excluída');
assert.equal(afterReply.auditLogs[0].previousValue,'r1');
assert.doesNotMatch(JSON.stringify(afterReply.auditLogs),/Resposta"/,'O corpo da resposta não entra na auditoria');
assert.throws(()=>removeProcessComment(task,{commentId:'c1',replyId:'r1'},author,date),/Somente o autor/);

const afterComment=removeProcessComment(task,{commentId:'c1'},author,date);
assert.deepEqual(afterComment.comments.map(c=>c.id),['c2','old']);
assert.equal(afterComment.auditLogs[0].action,'Comentário Excluído');
assert.deepEqual(task.comments.map(c=>c.id),['c1','c2','old']);
assert.throws(()=>removeProcessComment(task,{commentId:'c2'},author,date),/Somente o autor/);
assert.throws(()=>removeProcessComment(task,{commentId:'old'},author,date),/Somente o autor/);
assert.deepEqual(removeProcessComment(task,{commentId:'old'},admin,date).comments.map(c=>c.id),['c1','c2']);
assert.throws(()=>removeProcessComment(task,{commentId:'absent'},admin,date),/não encontrado/);
assert.throws(()=>removeProcessComment(task,{commentId:'c1',replyId:'absent'},admin,date),/não encontrada/);

const modal=readFileSync('src/components/ProcessDetailModal.tsx','utf8');
assert.match(modal,/window\.confirm\('Deseja realmente excluir '/);
assert.match(modal,/removeProcessComment\(task,\{commentId,replyId\},currentUser/);
assert.match(modal,/Excluir comentário de /);
assert.match(modal,/Excluir resposta de /);
assert.match(modal,/authorId: currentUser.id/);
const app=readFileSync('src/App.tsx','utf8');
assert.match(app,/authorId:currentUser.id/);
console.log('Exclusão de comentários e respostas: autor/admin, confirmação, auditoria e preservação dos demais itens OK.');
