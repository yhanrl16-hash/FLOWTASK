import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {SearchableSelect} from '../src/components/SearchableSelect';
import {CommentSupplierSelect} from '../src/components/CommentSupplierSelect';
import {CommentManualFields} from '../src/components/CommentManualFields';

const css=readFileSync('src/index.css','utf8');
assert.match(css,/Glassy Contrast Contract/,'Contrato de contraste deve existir no tema');
assert.match(css,/background:#172438 !important;\s*background-color:#172438 !important;\s*color:#f8fafc !important;\s*-webkit-text-fill-color:#f8fafc !important;/,
 'Campo escuro deve utilizar fundo escuro, texto claro e text-fill claro juntos');
assert.match(css,/:is\(input,select,textarea\):is\(\.ft-keep-white,\.ft-light-input\)/,
 'Campos realmente brancos exigem escolha explícita');
assert.match(css,/background:#fff !important;\s*background-color:#fff !important;\s*color:#111827 !important;/,
 'Campos brancos devem ter texto preto');
assert.doesNotMatch(css,/:is\(input,textarea,select,button\)\.bg-white:not\(\.ft-category-option\)/,
 'Não forçar texto preto em campos bg-white convertidos em fundo escuro pelo Glassy');

const selectMarkup=renderToStaticMarkup(
 <SearchableSelect aria-label="Descrição Insumo" value="iptu" onChange={()=>{}}>
  <option value="iptu">IPTU</option>
 </SearchableSelect>
);
assert.match(selectMarkup,/Descrição Insumo/);
assert.match(selectMarkup,/ft-select-search-button/);

const manual=renderToStaticMarkup(
 <CommentManualFields fields={[{key:'ano',label:'Ano / período de referência',numeric:false}]} values={{ano:'2026'}} onChange={()=>{}}/>
);
assert.match(manual,/Ano \/ período de referência/);
assert.match(manual,/value="2026"/);

const supplier=renderToStaticMarkup(<CommentSupplierSelect value="" onChange={()=>{}} options={[]} onAdd={()=>{}}/>);
assert.match(supplier,/Fornecedor \/ cheque nominal/);

const accountEditor=readFileSync('src/components/accounts/EditAccountForm.tsx','utf8');
assert.match(accountEditor,/ft-account-edit-form/,'O editor de contas deve ter superfície de contraste própria');
assert.match(css,/form\.ft-account-edit-form\s+:is\(h2,legend,label\)\s*\{\s*color:#111827 !important;\s*-webkit-text-fill-color:#111827 !important;/,
 'Nome, perfil, departamento, permissões e acesso ativo devem permanecer legíveis no fundo branco');
assert.match(css,/form\.ft-account-edit-form button\[type="submit"\][\s\S]*?color:#ffffff !important;/,
 'Salvar alterações mantém texto branco sobre botão azul');
assert.match(css,/form\.ft-account-edit-form button\[type="button"\][\s\S]*?color:#1e3a8a !important;/,
 'Cancelar permanece legível sobre fundo claro');

console.log('Contrato de contraste Glassy, edição de contas e campos de comentário: OK.');
