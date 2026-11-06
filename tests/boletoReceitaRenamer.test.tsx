import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {formatBoletoReceitaName,type BoletoReceitaNameFields} from '../src/utils/attachmentFilename';
import {BoletoReceitaRenamer} from '../src/components/BoletoReceitaRenamer';
import {boletoObraOptions} from '../src/utils/boletoObraOptions';
import type {ProcessTask} from '../src/types';

const valid:BoletoReceitaNameFields={
 quadra:'05',lote:'12',obra:'Jardim das Palmeiras',receitaTipo:'IPTU',
 receitaAnoInicial:'2025',receitaAnoFinal:'2026',vencimento:'2026-11-30',
};
assert.equal(
 formatBoletoReceitaName(valid),
 'BOLETO QD 05 LT 12 JARDIM DAS PALMEIRAS RECEITA IPTU 2025 A 2026 VENC 30-11-2026',
);
assert.equal(
 formatBoletoReceitaName({...valid,quadra:'a5',lote:'09',obra:' Jardim / Ipês : 3 '}),
 'BOLETO QD A5 LT 09 JARDIM IPÊS 3 RECEITA IPTU 2025 A 2026 VENC 30-11-2026',
);
assert.equal(formatBoletoReceitaName({...valid,receitaAnoFinal:'2025'}),
 'BOLETO QD 05 LT 12 JARDIM DAS PALMEIRAS RECEITA IPTU 2025 VENC 30-11-2026');
assert.equal(formatBoletoReceitaName({...valid,obra:'A3',receitaTipo:'LIXO',receitaAnoInicial:'2026',receitaAnoFinal:'2026',vencimento:'2026-11-25'}),
 'BOLETO QD 05 LT 12 A3 RECEITA LIXO 2026 VENC 25-11-2026');
assert.equal(formatBoletoReceitaName({...valid,receitaTipo:'IPTU E LIXO',receitaAnoInicial:'2026',receitaAnoFinal:'2026'}),
 'BOLETO QD 05 LT 12 JARDIM DAS PALMEIRAS RECEITA IPTU E LIXO 2026 VENC 30-11-2026');
assert.throws(()=>formatBoletoReceitaName({...valid,receitaTipo:''}),/tipo de receita/);
assert.throws(()=>formatBoletoReceitaName({...valid,receitaAnoInicial:'25'}),/ano inicial da receita.*quatro dígitos/);
assert.throws(()=>formatBoletoReceitaName({...valid,receitaAnoFinal:'27'}),/ano final da receita.*quatro dígitos/);
assert.throws(()=>formatBoletoReceitaName({...valid,receitaAnoFinal:'2024'}),/ano final da receita não pode ser anterior/);
assert.throws(()=>formatBoletoReceitaName({...valid,quadra:''}),/quadra/);
assert.throws(()=>formatBoletoReceitaName({...valid,lote:'  '}),/lote/);
assert.throws(()=>formatBoletoReceitaName({...valid,obra:''}),/obra/);
assert.throws(()=>formatBoletoReceitaName({...valid,vencimento:''}),/vencimento/);
assert.throws(()=>formatBoletoReceitaName({...valid,vencimento:'2027-02-29'}),/Data de vencimento inválida/);
assert.throws(()=>formatBoletoReceitaName({...valid,vencimento:'2026-13-01'}),/Data de vencimento inválida/);
assert.equal(formatBoletoReceitaName({...valid,vencimento:'2028-02-29'}).endsWith('VENC 29-02-2028'),true);

const works=boletoObraOptions([{enterprise:'A3'},{enterprise:' a3 '},{enterprise:'Obra Externa'},{enterprise:'OBRA EXTERNA'}],['A3','Obra Configurada'],'Nome digitado');
assert.equal(works.filter(row=>row.value==='A3').length,1,'Obras não devem se repetir por maiúsculas/minúsculas');
assert.equal(works.filter(row=>row.value==='Obra Externa').length,0,'Obra importada sem cadastro não deve ser anunciada como configurada');
assert.ok(works.some(row=>row.value==='A3'&&row.label.includes('Araguaína')),'Obras do catálogo oficial disponíveis');
assert.ok(!works.some(row=>row.value==='Obra Configurada'),'Opção isolada sem cidade precisa ser cadastrada no catálogo central');
assert.ok(works.some(row=>row.value==='Nome digitado'),'Nome manual preservado');

const task={id:'processo-1',quadra:'50',lote:'56',enterprise:'Jardim das Palmeiras',loteamento:'P4'} as ProcessTask;
const html=renderToStaticMarkup(<BoletoReceitaRenamer task={task} tasks={[task,{id:'p2',enterprise:'A3'} as ProcessTask]} userId="user-1"/>);
assert.match(html,/Renomeação de boleto — Receita/);
assert.match(html,/aria-label="Quadra do boleto de receita"[^>]*value="50"/);
assert.match(html,/aria-label="Lote do boleto de receita"[^>]*value="56"/);
assert.match(html,/aria-label="Obra do boleto de receita"[^>]*value="Jardim das Palmeiras"/);
assert.match(html,/aria-label="Selecionar obra cadastrada no FLOWTASK"/);
assert.match(html,/<option value="A3">A3 — Araguaína/);
assert.match(html,/aria-label="Tipo de receita do boleto"/);
assert.match(html,/<option value="IPTU"/);
assert.match(html,/<option value="LIXO"/);
assert.match(html,/<option value="CIP"/);
assert.match(html,/aria-label="Ano inicial da receita"/);
assert.match(html,/aria-label="Ano final da receita"/);
assert.match(html,/aria-label="Vencimento do boleto de receita"/);
assert.match(html,/Copiar nome do boleto/);
assert.match(html,/Restaurar dados do processo/);

const generator=readFileSync('src/components/CommentGeneratorView.tsx','utf8');
assert.match(generator,/\['boleto_receita','RENOMEAÇÃO — BOLETO/);
assert.match(generator,/model==='boleto_receita'\?<BoletoReceitaRenamer/);
assert.match(generator,/<BoletoReceitaRenamer[^>]*tasks=\{tasks\}/);
assert.match(generator,/key=\{taskId\|\|'sem-processo'\}/);
assert.match(generator,/model==='municipal_title_fee'\?<MunicipalTitleFeeGenerator/);
const source=readFileSync('src/components/BoletoReceitaRenamer.tsx','utf8');
assert.match(source,/navigator\.clipboard\.writeText\(result\)/);
assert.match(source,/!result/);
assert.match(source,/const draftScope='comment-generator:boleto-receita:'/);
assert.match(source,/const fields=\{\.\.\.initialFields\(task\),\.\.\.savedFields\}/);
console.log('Gerador de Comentários: novo modelo BOLETO RECEITA, campos pré-preenchidos, validação e cópia do nome OK.');
