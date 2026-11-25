import assert from 'node:assert/strict';
import React from 'react';
import {readFileSync} from 'node:fs';
import {renderToStaticMarkup} from 'react-dom/server';
import {FlowtaskLoading} from '../src/components/FlowtaskLoading';

const markup=renderToStaticMarkup(<FlowtaskLoading/>);
assert.match(markup,/FLOWTASK — carregando/);
assert.match(markup,/flowtask-brand-mark[\s\S]*<span>Flowtask<\/span>[\s\S]*flowtask-globo-rede-neural-loop/);
assert.match(markup,/Globo holográfico com rede neural em rotação contínua/);
assert.match(markup,/flowtask-globo-rede-neural-loop\.webm/);
assert.doesNotMatch(markup,/canvas|cube-fallback|width="129"/i);
const source=readFileSync('src/components/FlowtaskLoading.tsx','utf8');
assert.match(source,/HoloGlobe/);
assert.doesNotMatch(source,/startLoadingCube|loadingCube/);
console.log('Loading: globo holográfico compartilhado, sem cubo, com identificação FLOWTASK OK.');
