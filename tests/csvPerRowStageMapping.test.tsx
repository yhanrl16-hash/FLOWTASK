import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import type {Stage,User} from '../src/types';
import {
 csvStageLabel,csvStageLabelKey,detectCsvStageColumn,resolveCsvStageLabel,resolveCsvRowStage,
} from '../src/utils/csvStageMapping';
import {inspectAdministrativeCsv,associatedCsvTask} from '../src/utils/administrativeCsv';
import {CsvColumnMappingPreview} from '../src/components/CsvColumnMappingPreview';
import {AdministrativeCsvPreview} from '../src/components/AdministrativeCsvPreview';

const stages=[
 {id:'review',name:'Em Conferência'},
 {id:'approval',name:'Aguardando Aprovação'},
 {id:'payment',name:'Encaminhado p/ pagamento',isPaymentStage:true},
] as Stage[];
const csv=(rows:string[][])=>rows.map(row=>row.map(x=>'"'+x.replace(/"/g,'""')+'"').join(';')).join('\r\n');
const headers=['CÓD. OBRA','CHAVE','VENDA','NOME DO CLIENTE','TIPO DO DISTRATO','ETAPA ATUAL'];
const data=[
 ['A5','A5-001','001','CLIENTE UM','UNILATERAL','Em Conferência'],
 ['A5','A5-002','002','CLIENTE DOIS','UNILATERAL','Aguardando Aprovação'],
 ['A5','A5-003','003','CLIENTE TRES','BILATERAL','Encaminhado p/ pagamento'],
];
const col=detectCsvStageColumn(headers,data);
assert.equal(col,5,'Identificar automaticamente a coluna de etapa existente');
assert.equal(csvStageLabel(data[0],col),'Em Conferência');
assert.equal(resolveCsvRowStage(data[0],col,stages)?.id,'review');
assert.equal(resolveCsvRowStage(data[1],col,stages)?.id,'approval');
assert.equal(resolveCsvRowStage(data[2],col,stages)?.id,'payment',
 'Etapa de pagamento proveniente do arquivo não pode ser descartada');
assert.equal(resolveCsvRowStage(data[1],null,stages),null,
 'Sem coluna não atribuir etapa inicial por padrão');
assert.equal(resolveCsvStageLabel('em conferencia',stages)?.id,'review',
 'Ignorar apenas diferenças de acento e caixa, não o sentido da etapa');
assert.equal(resolveCsvStageLabel('Encaminhado para conferência',stages),null,
 'Não transformar estágio encaminhado em etapa Em Conferência por adivinhação');
assert.equal(resolveCsvStageLabel('DISTRATO PRONTO/ENCAMINHADO PARA CONFERÊNCIA',stages),null);
const aliases={ [csvStageLabelKey('DISTRATO PRONTO/ENCAMINHADO PARA CONFERÊNCIA')]:'review' };
assert.equal(resolveCsvRowStage(['DISTRATO PRONTO/ENCAMINHADO PARA CONFERÊNCIA'],0,stages,aliases)?.id,'review',
 'Operador pode associar uma descrição externa desconhecida à etapa existente');

assert.equal(detectCsvStageColumn(['OBRA_ORIGEM','FASE_IMPORTADA'],data),null,
 'Coluna desconhecida exige seleção pelo operador');
assert.equal(detectCsvStageColumn(['ETAPA ATUAL','ETAPA ATUAL'],[['Em Conferência','Em Conferência']]),null,
 'Títulos igualmente prováveis exigem confirmação e não escolha aleatória');
assert.equal(detectCsvStageColumn(['STATUS DO PROCESSO','STATUS DO PROCESSO DE DISTRATO'],
 [['','Em Conferência'],['','Aguardando Aprovação']]),1,
 'Escolher coluna com etapas preenchidas, não um status genérico vazio');

const preview=inspectAdministrativeCsv(csv([headers,...data]),'auto',{headerLine:1});
assert.deepEqual(preview.rows.map(row=>csvStageLabel(row.raw,col)),
 ['Em Conferência','Aguardando Aprovação','Encaminhado p/ pagamento']);
const actor={id:'admin',name:'Operador',role:'Administrador'} as User;
const converted=preview.rows.map(row=>associatedCsvTask(
 row,preview.headers,resolveCsvRowStage(row.raw,col,stages)!,actor,'sourceValues',
 '2026-11-17T17:00:00.000Z'));
assert.deepEqual(converted.map(t=>t.currentStageId),['review','approval','payment']);
assert.deepEqual(converted.map(t=>t.timers[0].stageName),
 ['Em Conferência','Aguardando Aprovação','Encaminhado p/ pagamento']);
assert.equal(converted[1].history[0].newStageName,'Aguardando Aprovação');
assert.equal(converted[2].customFields?.['ETAPA ATUAL'],'Encaminhado p/ pagamento',
 'A informação original e sua origem permanecem no cadastro');

const html=renderToStaticMarkup(<AdministrativeCsvPreview
 preview={preview} stages={stages} actor={actor} existing={[]} onImport={async()=>3} onCancel={()=>{}} stageColumnIndex={col}/>);
assert.match(html,/Etapa atual informada na planilha/);
assert.match(html,/Etapa no CSV: Em Conferência/);
assert.match(html,/Etapa no CSV: Aguardando Aprovação/);
assert.match(html,/Etapa no CSV: Encaminhado p\/ pagamento/);
assert.match(html,/Confirmar associação e importar \(3\)/);
assert.doesNotMatch(html,/Etapa de entrada no FLOWTASK/);

const unknownPreview=inspectAdministrativeCsv(csv([
 [...headers.slice(0,5),'ETAPA EXTERNA'],...data.map(row=>[...row.slice(0,5),'REVISAR DOCUMENTOS'])
]),'auto',{headerLine:1});
const unknownHtml=renderToStaticMarkup(<AdministrativeCsvPreview
 preview={unknownPreview} stages={stages} actor={actor} existing={[]}
 stageColumnIndex={5} onImport={async()=>0} onCancel={()=>{}}/>);
assert.match(unknownHtml,/linha\(s\) ainda sem etapa correspondente/);
assert.match(unknownHtml,/Confirma[r]? associação e importar \(0\)/);
assert.match(unknownHtml,/Etapa FLOWTASK correspondente a REVISAR DOCUMENTOS/);

const noStage=renderToStaticMarkup(<CsvColumnMappingPreview
 text={csv([['ORIENTAÇÕES'],[...headers.slice(0,5),'FASE EXTERNA'],...data])}
 separator="auto" stages={stages} actor={actor} existing={[]} onImport={async()=>0} onCancel={()=>{}}/>);
assert.match(noStage,/Coluna do CSV com a etapa do processo/);
assert.match(noStage,/Não foi possível identificar com segurança a coluna da etapa/);
assert.match(noStage,/Selecione a coluna que informa a etapa/);
console.log('CSV: coluna de etapa detectada ou solicitada; cada linha usa sua etapa, valores externos exigem associação manual.');
