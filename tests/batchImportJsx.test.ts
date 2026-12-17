import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {transformSync} from 'esbuild';
const path='src/components/NewProcessModal.tsx';
const source=readFileSync(path,'utf8');
assert.doesNotThrow(()=>transformSync(source,{loader:'tsx',sourcefile:path,jsx:'automatic'}),'O cadastro deve possuir JSX sintaticamente válido');
assert.match(source,/\{batchProgress\.total>0&&<p[^>]*>[\s\S]*?<\/p>\}/,'Expressão JSX de progresso deve estar fechada');
assert.match(source,/Importar processos em lote/);
console.log('Cadastro em lote: sintaxe JSX e indicador de progresso válidos.');
