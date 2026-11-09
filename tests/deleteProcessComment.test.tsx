import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {CommentItem,ProcessTask,User} from '../src/types';
import {canDeleteProcessComment,deleteProcessComment,mergeDeletedProcessComments} from '../src/utils/deleteProcessComment';

const admin={id:'uid-admin',name:'Gestor',role:'Administrador'} as User;
const owner={id:'uid-1',name:'Usuário A',role:'Responsável'} as User;
const other={id:'uid-2',name:'Usuário B',role:'Responsável'} as User;
const make=(id:string,authorId?:string,replies:CommentItem[]=[]):CommentItem=>({
 id,authorId,authorName:authorId==='uid-2'?'Usuário B':'Usuário A',
 authorRole:'Responsável',content:'Texto de exemplo',createdAt:'2026-11-04T00:00:00Z',
 isResolved:false,replies,
});
const comment=make('main','uid-1',[make('reply-own','uid-1'),make('reply-other','uid-2')]);
const legacy=make('legacy');
const task={
 id:'process-1',processNumber:'PROC-1',comments:[comment,legacy,make('independent','uid-1')],
 auditLogs:[],
} as unknown as ProcessTask;

assert.equal(canDeleteProcessComment(comment,owner),false,'Não excluir respostas pertencentes a outras contas');
assert.equal(canDeleteProcessComment(comment,admin),true);
assert.equal(canDeleteProcessComment(comment,owner,'reply-own'),true);
assert.equal(canDeleteProcessComment(comment,owner,'reply-other'),false);
assert.equal(canDeleteProcessComment(comment,other,'reply-other'),true);
assert.equal(canDeleteProcessComment(legacy,owner),false,'Não presumir autoria de registros antigos apenas pelo nome');
assert.equal(canDeleteProcessComment(legacy,admin),true);
assert.throws(()=>deleteProcessComment(task,'main',owner),/permissão/);
assert.throws(()=>deleteProcessComment(task,'main',owner,'reply-other'),/permissão/);
assert.throws(()=>deleteProcessComment(task,'nao-existe',admin),/não encontrado/);
assert.throws(()=>deleteProcessComment(task,'main',admin,'nao-existe'),/não encontrada/);

const singleReply=deleteProcessComment(task,'main',owner,'reply-own');
assert.equal(singleReply.comments.length,3);
assert.deepEqual(singleReply.comments[0].replies?.map(r=>r.id),['reply-other']);
assert.deepEqual(singleReply.deletedCommentIds,['reply-own']);
assert.equal(singleReply.auditLogs[0].action,'Resposta excluída');
assert.doesNotMatch(JSON.stringify(singleReply.auditLogs[0]),/Texto de exemplo/);
assert.equal(task.comments[0].replies?.length,2,'Não alterar o objeto original');
const sibling=deleteProcessComment(singleReply,'legacy',admin);
assert.deepEqual(sibling.deletedCommentIds,['reply-own','legacy']);
assert.deepEqual(sibling.comments.map(c=>c.id),['main','independent']);

const full=deleteProcessComment(task,'main',admin);
assert.equal(full.comments.length,2);
assert.deepEqual(full.comments.map(c=>c.id),['legacy','independent']);
assert.equal(full.auditLogs[0].action,'Comentário excluído');
assert.match(full.auditLogs[0].details||'',/2 resposta/);
const after=mergeDeletedProcessComments(full,task);
assert.deepEqual(after.comments.map(c=>c.id),['legacy','independent'],'Salvar um processo antigo não pode recriar comentário excluído');
assert.deepEqual(after.deletedCommentIds,['main']);
const afterReply=mergeDeletedProcessComments(singleReply,task);
assert.deepEqual(afterReply.comments[0].replies?.map(c=>c.id),['reply-other'],'Salvar estado antigo não pode recriar resposta excluída');

const modal=readFileSync('src/components/ProcessDetailModal.tsx','utf8');
const app=readFileSync('src/App.tsx','utf8');
const service=readFileSync('src/services/sharedProcesses.ts','utf8');
assert.match(modal,/aria-label=\{'Excluir comentário de '/);
assert.match(modal,/aria-label=\{'Excluir resposta de '/);
assert.match(modal,/window\.confirm\(message\)/);
assert.match(modal,/deleteProcessComment\(task,commentId,currentUser,replyId\)/);
assert.match(modal,/authorId: currentUser\.id/);
assert.match(app,/authorId:currentUser\.id/);
assert.match(service,/mergeDeletedProcessComments\(current,payload\.task\)/);
assert.match(service,/const seenAudits=new Set<string>\(\)/,'Auditoria concorrente permanece preservada');
assert.match(service,/reconcileProcessComments/,'Comentários remotos sobrevivem a edição simultânea');
console.log('Exclusão de comentários e respostas: autoria, confirmação, auditoria e prevenção de reaparecimento OK.');
