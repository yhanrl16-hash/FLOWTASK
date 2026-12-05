import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {paymentCommentOptions,ProcessPaymentEntries} from '../src/components/ProcessPaymentEntries';
import type {ProcessTask,CommentItem} from '../src/types';

const comment=(id:string,content:string,createdAt:string):CommentItem=>({
 id,content,createdAt,authorName:'Pessoa teste',authorRole:'Analista',isResolved:false
});
const task={id:'payment-comment-test',category:'Distrato Unilateral',comments:[
 comment('one','[COMENTÁRIO GERADO — Pagamento]\nTexto salvo original.','2026-12-02T10:00:00Z'),
 comment('two','Observação manual.','2026-12-03T10:00:00Z'),
 comment('deleted','Não mostrar.','2026-12-04T10:00:00Z')
],deletedCommentIds:['deleted'],generatedPaymentComment:'Texto salvo original.',
 generatedFinancialComments:{'Histórico a pagar':'Histórico contábil salvo.'}
} as ProcessTask;
const before=JSON.stringify(task);
const options=paymentCommentOptions(task);
assert.deepEqual(options.map(option=>option.id),['history:two','history:one','financial:Histórico a pagar']);
assert.equal(options[1].text,'Texto salvo original.');
assert.ok(options[1].label.includes('Pagamento'));
assert.ok(!options.some(option=>option.text.includes('Não mostrar')));
assert.equal(JSON.stringify(task),before,'A consulta não modifica o processo.');
assert.equal(paymentCommentOptions({...task,comments:[],generatedPaymentComment:undefined,generatedFinancialComments:{}}).length,0);
const ui=renderToStaticMarkup(<ProcessPaymentEntries task={task} actor="Teste"/>);
assert.match(ui,/Selecionar comentário do processo/);
assert.match(ui,/Copiar comentário/);
assert.match(ui,/Histórico a pagar/);
assert.doesNotMatch(ui,/Texto salvo original\./,'Não exibir texto até seleção explícita.');
const source=readFileSync('src/components/ProcessPaymentEntries.tsx','utf8');
assert.match(source,/readOnly value=\{selected.text\}/);
assert.match(source,/userSelect:'text'/);
assert.match(source,/navigator.clipboard.writeText\(selected.text\)/);
console.log('Controle de pagamento: seleção somente leitura, textos salvos, sem duplicação e sem alterar o processo.');
