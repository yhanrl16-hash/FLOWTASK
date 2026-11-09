import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {CommentGeneratorView} from '../src/components/CommentGeneratorView';
import {MunicipalTitleFeeGenerator} from '../src/components/MunicipalTitleFeeGenerator';
import {AdvancedFilterGenerator} from '../src/components/AdvancedFilterGenerator';
const copyButtons=(html:string)=>[...html.matchAll(/<button\b[^>]*>[\s\S]*?<\/button>/g)].map(match=>match[0]).filter(button=>/Copiar (?:comentário|texto|nome do arquivo|filtro)/.test(button));
for(const [html,expected,needsProcess] of [
 [renderToStaticMarkup(<CommentGeneratorView tasks={[]} userId="copy-test"/>),1,true],
 [renderToStaticMarkup(<MunicipalTitleFeeGenerator userId="copy-test"/>),4,false],
 [renderToStaticMarkup(<AdvancedFilterGenerator userId="copy-test"/>),1,false]
] as const){
 const buttons=copyButtons(html);
 assert.equal(buttons.length,expected);
 for(const button of buttons){
  const opening=button.split('>')[0];
  if(needsProcess)assert.match(opening,/\sdisabled(?:=|\s|$)/,'Não copiar comentário fictício sem processo');
  else assert.doesNotMatch(opening,/\sdisabled(?:=|\s|$)/,'Outros geradores permitem cópia de prévias');
  assert.match(button,/type="button"/,'Botão não deve acionar submissão');
 }
}
console.log('Cópia: comentários sem processo bloqueados; geradores independentes preservados.');
