import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {CommentGeneratorView} from '../src/components/CommentGeneratorView';
import {MunicipalTitleFeeGenerator} from '../src/components/MunicipalTitleFeeGenerator';
import {AdvancedFilterGenerator} from '../src/components/AdvancedFilterGenerator';
const copyButtons=(html:string)=>[...html.matchAll(/<button\b[^>]*>[\s\S]*?<\/button>/g)].map(match=>match[0]).filter(button=>/Copiar (?:comentário|texto|nome do arquivo|filtro)/.test(button));
for(const [html,expected] of [[renderToStaticMarkup(<CommentGeneratorView tasks={[]} userId="copy-test"/>),1],[renderToStaticMarkup(<MunicipalTitleFeeGenerator userId="copy-test"/>),4],[renderToStaticMarkup(<AdvancedFilterGenerator userId="copy-test"/>),1]] as const){
 const buttons=copyButtons(html);assert.equal(buttons.length,expected);for(const button of buttons){assert.doesNotMatch(button.split('>')[0],/\sdisabled(?:=|\s|$)/,'Copiar deve continuar disponível com dados vazios');assert.match(button,/type="button"/,'Botão de cópia não envia formulário nem aciona obrigatoriedade de campos');}
}
console.log('Cópia sempre habilitada: comentário sem processo, quatro modelos sem preenchimento e filtro vazio, sem submissão de formulário OK.');
