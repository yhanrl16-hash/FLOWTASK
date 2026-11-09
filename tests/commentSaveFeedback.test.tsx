import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {CommentSaveNotice,commentSaveFeedback} from '../src/components/CommentSaveNotice';

const success=commentSaveFeedback(true,'PROC-2026-0038');
assert.equal(success.type,'success');
assert.match(success.message,/adicionado com sucesso ao processo PROC-2026-0038/);
assert.match(success.message,/sincronização com o Firestore acontece separadamente/);
const failed=commentSaveFeedback(false,'PROC-2026-0038');
assert.equal(failed.type,'error');
assert.doesNotMatch(failed.message,/com sucesso/);
assert.match(failed.message,/Não foi possível salvar/);

const okHtml=renderToStaticMarkup(<CommentSaveNotice feedback={success} onClose={()=>{}}/>);
assert.match(okHtml,/role="status"/);
assert.match(okHtml,/aria-live="polite"/);
assert.match(okHtml,/Comentário registrado/);
assert.match(okHtml,/PROC-2026-0038/);
assert.match(okHtml,/bg-emerald-950/);
assert.match(okHtml,/fixed top-4/);
assert.match(okHtml,/text-emerald-300/,'O título de confirmação precisa ser verde');
assert.ok(okHtml.includes('z-[9999]'),'O aviso deve aparecer acima dos modais');
assert.match(okHtml,/Fechar confirmação do comentário/);

const errorHtml=renderToStaticMarkup(<CommentSaveNotice feedback={failed} onClose={()=>{}}/>);
assert.match(errorHtml,/role="alert"/);
assert.match(errorHtml,/aria-live="assertive"/);
assert.match(errorHtml,/Falha ao salvar comentário/);
assert.match(errorHtml,/bg-rose-950/);
assert.equal(renderToStaticMarkup(<CommentSaveNotice feedback={null} onClose={()=>{}}/>),'');

const component=readFileSync('src/components/CommentSaveNotice.tsx','utf8');
assert.ok(component.includes('createPortal(notice,document.body)'),'Confirmação deve ficar fora de contêineres roláveis');
const generator=readFileSync('src/components/CommentGeneratorView.tsx','utf8');
assert.match(generator,/const \[saveFeedback,setSaveFeedback\]=useState<CommentSaveFeedback\|null>\(null\)/);
assert.match(generator,/setSaveFeedback\(commentSaveFeedback\(saved,selected\.processNumber\)\)/);
assert.match(generator,/setSaveFeedback\(\{type:'error',message:'Falha ao registrar o comentário:/);
assert.match(generator,/<CommentSaveNotice feedback=\{saveFeedback\} onClose=/);
assert.match(generator,/setSaveFeedback\(null\);\s*\}\}/,'Mudar modelo limpa confirmação anterior');

const municipal=readFileSync('src/components/MunicipalTitleFeeGenerator.tsx','utf8');
assert.match(municipal,/setSaveFeedback\(success/);
assert.match(municipal,/<CommentSaveNotice feedback=\{saveFeedback\} onClose=/);
assert.match(municipal,/const success=onSaveAllGeneratedComments\(task\.id,entries\)/);
assert.match(municipal,/Salvar todos os \{savedEntries\.length\} textos no processo/,'O total acompanha a inclusão opcional da renomeação do boleto');
assert.match(municipal,/try\{/);
const parent=readFileSync('src/App.tsx','utf8');
assert.match(parent,/if\(!canEditProcess\(currentUser\)\)return false;/,'Não declarar sucesso se não há permissão');
assert.match(parent,/triggerAutoSyncIfEnabled\(updated\);\s*return true;/,'A atualização local retorna sucesso e sincroniza separadamente');
console.log('Gerador de Comentários: aviso verde acessível em sucesso, vermelho em falha, processo identificado e sincronização transparente: OK.');
