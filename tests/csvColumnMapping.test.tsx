import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {
 CSV_ASSOCIATIONS,csvHeaderKey,readAdministrativeCsv,suggestCsvHeaderLine,
 defaultCsvColumnMapping,csvImportRowErrors,inspectAdministrativeCsv,
 associatedCsvTask,withAdministrativeCsvProvenance,
} from '../src/utils/administrativeCsv';
import {CsvColumnMappingPreview} from '../src/components/CsvColumnMappingPreview';
import type {Stage,User} from '../src/types';

const columns=['OBRA_ORIGEM','REFERENCIA_EXTERNA','NUMERO_VENDA','PESSOA','TIPO_EXTERNO','IPTU_ABERTO','VALOR_DISTRATO',...Array.from({length:25},(_,i)=>'EXTRA_'+String(i+1))];
assert.equal(columns.length,32);
const values=['A5','A59991','9991','CLIENTE DO ARQUIVO','','R$ 500,00','R$ 1.250,00',...Array.from({length:25},()=> '')];
const csv=(rows:string[][])=>rows.map(row=>row.map(value=>'"'+value.replace(/"/g,'""')+'"').join(';')).join('\r\n');
const text=csv([['INSTRUÇÕES DO DEPARTAMENTO'],columns,values]);
const rows=readAdministrativeCsv(text);
const headerLine=suggestCsvHeaderLine(rows);
assert.equal(headerLine,2,'Ignora faixa de instruções para detectar os 32 cabeçalhos.');
const automatic=defaultCsvColumnMapping(columns);
assert.equal(Object.keys(automatic).length,0,'Colunas desconhecidas não são associadas por adivinhação.');
const mapping={
 ...automatic,
 [csvHeaderKey('CÓD. OBRA')]:0,
 [csvHeaderKey('CHAVE')]:1,
 [csvHeaderKey('VENDA')]:2,
 [csvHeaderKey('NOME DO CLIENTE')]:3,
 [csvHeaderKey('TIPO DO DISTRATO')]:4,
 [csvHeaderKey('IPTU EM ABERTO (CLIENTE)')]:5,
 [csvHeaderKey('VALOR DO DISTRATO')]:6,
};
const preview=inspectAdministrativeCsv(text,'auto',{headerLine,mapping});
assert.equal(preview.headers.length,32);
assert.equal(preview.rows.length,1);
assert.equal(preview.rows[0].key,'A59991');
assert.equal(preview.rows[0].category,null,'Tipo ausente precisa ser selecionado pelo operador.');
assert.ok(preview.rows[0].errors.some(message=>message.includes('Tipo do distrato')));
assert.deepEqual(csvImportRowErrors(preview.rows[0],'Distrato Bilateral'),[]);
const stage={id:'review',name:'Conferência',isInitial:true} as Stage;
const actor={id:'admin',name:'Operador',role:'Administrador'} as User;
assert.throws(()=>associatedCsvTask(preview.rows[0],preview.headers,stage,actor,'sourceValues'),/pendente/);
const converted=associatedCsvTask(preview.rows[0],preview.headers,stage,actor,'sourceValues','2026-11-06T19:30:00.000Z','Distrato Bilateral');
assert.equal(converted.category,'Distrato Bilateral');
assert.equal(converted.processType,'Distrato Bilateral');
assert.equal(converted.clientName,'CLIENTE DO ARQUIVO');
assert.equal(converted.adminCancellationData?.iptuPendingAmount,500);
assert.equal(converted.adminCancellationData?.inspectionCost,0);
assert.equal(converted.customFields?.PESSOA,'CLIENTE DO ARQUIVO','Cabeçalho e dado original preservados.');
assert.equal(converted.csvImport?.categoryOverride,'Distrato Bilateral');
const withSource=withAdministrativeCsvProvenance(converted,preview,preview.rows[0]);
assert.equal(withSource.csvImport?.columnMapping?.[csvHeaderKey('NOME DO CLIENTE')],'PESSOA');
assert.deepEqual(withSource.csvImport?.row,values,'A linha original de 32 colunas permanece no histórico.');
assert.equal(withSource.csvImport?.preamble?.[0]?.row[0],'INSTRUÇÕES DO DEPARTAMENTO');
const noClient={...preview.rows[0],errors:[...preview.rows[0].errors,'Cliente não identificado: linha parcial mantida para revisão.']};
assert.ok(csvImportRowErrors(noClient,'Distrato Bilateral').some(message=>message.includes('Cliente não identificado')),'Categoria manual não remove as demais validações.');
assert.equal(CSV_ASSOCIATIONS.length,36);
const screen=renderToStaticMarkup(<CsvColumnMappingPreview text={text} separator="auto" stages={[stage]} actor={actor} existing={[]} onImport={async()=>1} onCancel={()=>{}}/>);
assert.match(screen,/Campo FLOWTASK/);
assert.match(screen,/Coluna da planilha enviada/);
assert.match(screen,/Categoria de destino do CSV/);
assert.match(screen,/Coluna do CSV para NOME DO CLIENTE/);
assert.match(screen,/PESSOA/);
assert.match(screen,/Não associar/);
assert.match(screen,/Coluna do CSV com a etapa do processo/);
assert.match(screen,/Não foi possível identificar com segurança a coluna da etapa/);
assert.match(screen,/Selecione a coluna que informa a etapa/);
console.log('Mapeamento de CSV com 32 cabeçalhos diferentes, categoria manual, prévia, validações e auditoria do arquivo original: OK.');
