import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {StageCommentMarkerReference} from '../src/components/StageCommentMarkerReference';
import {STAGE_COMMENT_TOKENS} from '../src/utils/stageTransitionComment';
const html=renderToStaticMarkup(<StageCommentMarkerReference/>);
const markers=['ENCAMINHAMENTO',...STAGE_COMMENT_TOKENS];
assert.match(html,new RegExp('Marcadores disponíveis \\('+markers.length+'\\)'));
for(const token of markers){
 assert.ok(html.includes('aria-label="Copiar {'+token+'}"'),'Marcador ausente: '+token);
}
assert.ok(html.includes('Arquivo ou Finalização'));
assert.ok(html.includes('ilustrativos'));
console.log('Relação de marcadores: todos os marcadores aceitos e as instruções estão presentes.');
