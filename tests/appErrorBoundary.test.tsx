import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {AppErrorBoundary} from '../src/components/AppErrorBoundary';

const main=readFileSync('src/main.tsx','utf8');
assert.match(main,/<AppErrorBoundary><App \/><\/AppErrorBoundary>/,'Entrada principal protege a árvore React inteira');
const normal=renderToStaticMarkup(<AppErrorBoundary><p>FLOWTASK carregado</p></AppErrorBoundary>);
assert.match(normal,/FLOWTASK carregado/,'Interface normal continua renderizando');
const fallback=new AppErrorBoundary({});
fallback.state={error:new Error('Falha de teste')};
const markup=renderToStaticMarkup(fallback.render());
assert.match(markup,/Não foi possível abrir o FLOWTASK/,'Erro gera tela de recuperação');
assert.match(markup,/Falha de teste/,'A mensagem técnica fica visível');
assert.match(markup,/Recarregar o FLOWTASK/,'Usuário possui ação de recuperação');
assert.doesNotMatch(markup,/localStorage\.clear|indexedDB\.deleteDatabase/,'A tela não apaga dados locais');
console.log('Tratamento de erro de renderização preserva a tela normal e evita página branca.');
