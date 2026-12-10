import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import type {ProcessTask,User} from '../src/types';
import {appendGeneratedCommentBatch} from '../src/utils/generatedCommentBatch';
import {MunicipalTitleFeeGenerator} from '../src/components/MunicipalTitleFeeGenerator';
import {defaultMunicipalFeeValues,buildMunicipalFeeOutputs} from '../src/utils/municipalTransferFee';

const user={id:'admin-1',name:'Operador',role:'Administrador'} as User;
const task={
 id:'id-01',processNumber:'PROC-0038',clientName:'Cliente Exemplo',
 quadra:'02',lote:'38',enterprise:'A3',loteamento:'JARDIM DOS IPES I (A3)',
 comments:[{id:'original-comment',content:'Comentário anterior'}],
 auditLogs:[{id:'original-audit',action:'Processo cadastrado'}],
} as ProcessTask;
const values={
 ...defaultMunicipalFeeValues(task),
 fornecedor:'PREFEITURA MUNICIPAL DE ARAGUAÍNA',
 descricaoTaxa:'IPTU',valor:'R$ 45,50',
 descricaoInsumo:'DESPESAS DE LOTE EM ESTOQUE',
 ano:'2026',
 numeroDocumento:'NFT-01',numeroProcessoPagamento:'0325',dataPagamento:'2026-11-25',
};
const outputs=buildMunicipalFeeOutputs(values);
assert.deepEqual(outputs.map(item=>item.id),['publico','aPagar','pago','arquivo']);
assert.equal(outputs.every(item=>item.text.trim().length>0),true);
const entries=outputs.map(item=>({model:item.label,content:item.text}));
const updated=appendGeneratedCommentBatch(task,entries,user,'2026-11-06T12:00:00.000Z','batch-test');
assert.equal(updated.comments.length,5);
assert.equal(updated.comments.at(-1)?.id,'original-comment','Existing comments must remain intact');
assert.equal(updated.comments.at(-1)?.content,'Comentário anterior');
assert.deepEqual(updated.comments.slice(0,4).map(item=>item.id),
 ['batch-test-0','batch-test-1','batch-test-2','batch-test-3']);
assert.deepEqual(updated.comments.slice(0,4).map(item=>item.content),
 entries.map(entry=>'[COMENTÁRIO GERADO — '+entry.model+']\n'+entry.content));
assert.equal(updated.auditLogs.length,2);
assert.equal(updated.auditLogs.at(-1)?.id,'original-audit');
assert.match(updated.auditLogs[0].details||'',/4 textos/);
assert.equal(task.comments.length,1,'Source must not be mutated');
assert.equal(task.auditLogs.length,1);
assert.throws(()=>appendGeneratedCommentBatch(task,[],user,'today','id'),/1 a 20 textos/);
assert.throws(()=>appendGeneratedCommentBatch(task,[{model:'IPTU',content:''}],user,'today','id'),/sem título ou conteúdo/);
assert.throws(()=>appendGeneratedCommentBatch(task,[{model:'Histórico',content:'1'},{model:'histórico',content:'2'}],user,'today','id'),/títulos diferentes/);
assert.equal(entries[3].model,'Modelo de renomeação do arquivo');

const markup=renderToStaticMarkup(<MunicipalTitleFeeGenerator
 task={task} tasks={[task]} userId="user-test" onSaveAllGeneratedComments={()=>true}/>);
assert.match(markup,/Salvar todos os 4 textos no processo/);
assert.match(markup,/Um único salvamento inclui os quatro textos/);
assert.doesNotMatch(markup,/>Salvar comentário<\/button>/,'Old independent save actions must not be offered');
assert.equal((markup.match(/>Copiar texto<\/button>/g)||[]).length,3);
assert.match(markup,/Copiar nome do arquivo/);
const municipalSource=readFileSync('src/components/MunicipalTitleFeeGenerator.tsx','utf8');
const appSource=readFileSync('src/App.tsx','utf8');
const sim=readFileSync('src/components/SimulationView.tsx','utf8');
const parent=readFileSync('src/components/CommentGeneratorView.tsx','utf8');
assert.match(municipalSource,/const entries=savedEntries;/);
assert.match(municipalSource,/\.\.\.outputs\.map\(item=>\(\{model:item\.label,content:modelText\(item.id,item.text\)\}\)\)/,'Quatro textos tradicionais mantidos');
assert.match(municipalSource,/boletoResult\.name\?\[\{model:'Renomeação — boleto de receita'/,'Quinto texto opcional para renomeação do boleto');
assert.match(municipalSource,/const success=onSaveAllGeneratedComments\(task\.id,entries\)/);
assert.match(appSource,/updatedTask=appendGeneratedCommentBatch\(current,entries,currentUser,timestamp,batchId\)/);
assert.match(appSource,/setTasks\(updated\);\s*triggerAutoSyncIfEnabled\(updated\);\s*return true/);
assert.match(appSource,/onSaveAllGeneratedComments=\{handleSaveAllGeneratedComments\}/);
assert.match(sim,/onSaveAllGeneratedComments=\{onSaveAllGeneratedComments\}/);
assert.match(parent,/onSaveAllGeneratedComments=\{onSaveAllGeneratedComments\}/);
console.log('Todos os comentários: 4 textos salvos em lote, histórico preservado, salvamento indivisível, aviso específico e compatibilidade com a simulação: OK.');

const officialEntries=[
 {model:'Comentário oficial do processo',content:'Oficial original'},
 {model:'Histórico contábil — A pagar (36)',content:'Histórico 36'},
 {model:'Histórico contábil — Pago (24)',content:'Histórico 24'},
];
const first=appendGeneratedCommentBatch(task,officialEntries,user,'2026-11-06T12:00:00.000Z','generated-batch-first');
const same=appendGeneratedCommentBatch(first,officialEntries,user,'2026-11-06T12:01:00.000Z','generated-batch-repeat');
assert.equal(same,first,'Repetição sem alteração não cria comentários nem auditoria');
const revised=appendGeneratedCommentBatch(first,[
 {...officialEntries[0],content:'Oficial revisado'},
 {...officialEntries[1],content:'Histórico 36 revisado'},
],{...user,id:'editor-2',name:'Editor'},'2026-11-06T12:02:00.000Z','generated-batch-revised');
assert.equal(revised.comments.length,4);
assert.deepEqual(revised.comments.map(c=>c.id),first.comments.map(c=>c.id));
assert.match(revised.comments[0].content,/Oficial revisado/);
assert.match(revised.comments[1].content,/Histórico 36 revisado/);
assert.equal(revised.comments[2],first.comments[2],'Histórico 24 não foi selecionado para atualização');
assert.equal(revised.comments[0].authorId,user.id);
assert.equal(revised.comments[0].editedById,'editor-2');
assert.equal(revised.comments[0].createdAt,first.comments[0].createdAt);
assert.equal(revised.comments[3],task.comments[0],'Comentário manual preservado');
