import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {CompanyWorkFields} from '../src/components/CompanyWorkFields';

const app=readFileSync('src/App.tsx','utf8');
assert.match(app,/task=\{tasks\.find\(row=>row\.id===selectedTask\.id\)\|\|selectedTask\}/,
 'Janela de detalhes acompanha a versão compartilhada do processo');
assert.match(app,/setTaskForEdit\(tasks\.find\(row=>row\.id===t\.id\)\|\|t\)/,
 'Editor abre com a versão atual em vez do snapshot desatualizado');
assert.match(app,/identityFields\.some\(field=>latest\[field\]!==taskForEdit\[field\]\)/,
 'Editor não pode substituir alterações cadastrais feitas por outra sessão');
assert.match(app,/JSON\.stringify\(latest\.customFields\|\|\{\}\)!==JSON\.stringify\(taskForEdit\.customFields\|\|\{\}\)/,
 'Campos associados e vínculo externo também precisam ser conferidos');
const callback=()=>{};
const render=(work:string,company:string)=>renderToStaticMarkup(<CompanyWorkFields
 company={company} work={work} loteamento="" onCompanyChange={callback}
 onWorkChange={callback} onLoteamentoChange={callback} onSelect={callback}/>);
assert.doesNotMatch(render('B1E02','B1 EMPREENDIMENTOS IMOBILIARIOS LTDA'),/A Obra informada/,
 'Vínculo B1E02 e SPE B1 corretamente cadastrados não geram falso conflito');
assert.match(render('A5','B1 EMPREENDIMENTOS IMOBILIARIOS LTDA'),/A Obra informada/,
 'Divergência entre Obra e SPE precisa ser visível e não corrigida silenciosamente');
assert.doesNotMatch(render('OBRA LEGADA','SPE LEGADA'),/A Obra informada/,
 'Não presumir vínculo quando a empresa não está no catálogo');
console.log('Detalhes usam a fonte compartilhada; divergências cadastrais e editor obsoleto exigem revisão.');
