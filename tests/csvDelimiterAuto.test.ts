import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
 readAdministrativeCsv,inspectAdministrativeCsv,administrativeHeaderIndex,decodeCsvBytes,
} from '../src/utils/administrativeCsv';

const administrativeHeaders='CÓD. OBRA;CHAVE;VENDA;NOME DO CLIENTE;TIPO DO DISTRATO;LOTEAMENTO';
const administrativeText=[
 'INSTRUÇÕES: cancelar, conferir, revisar, aprovar, encaminhar, arquivar',
 'Dados para importação, provenientes de relatório legado',
 administrativeHeaders,
 'ITAGY;ITAGY0001;0001;"JOÃO, SILVA";"Distrato Unilateral";"LAGUNA II (ITAGY)"',
 'A3;A30002;0002;MARIA SOUZA;Distrato Bilateral;JARDIM DOS IPES I (A3)',
].join('\r\n');
const automatic=readAdministrativeCsv(administrativeText);
assert.equal(administrativeHeaderIndex(automatic),2,'Detectar cabeçalho depois de instruções com muitas vírgulas');
assert.equal(automatic[2].length,6,'Usar separador de cabeçalho real em vez do preâmbulo');
assert.equal(automatic[3][3],'JOÃO, SILVA','Vírgula entre aspas não separa cliente');
assert.equal(automatic[4][0],'A3');
const preview=inspectAdministrativeCsv(administrativeText);
assert.equal(preview.headerLine,3);
assert.equal(preview.rows.length,2);
assert.equal(preview.rows[0].values.NOMEDOCLIENTE,'JOÃO, SILVA');
assert.equal(preview.rows[1].category,'Distrato Bilateral');
assert.equal(preview.rows[0].errors.length,0);
assert.equal(preview.rows[1].errors.length,0);
const explicit=readAdministrativeCsv(administrativeText,';');
assert.deepEqual(automatic,explicit,'Modo automático concorda com separador selecionado manualmente');

const commaText=[
 'CÓD. OBRA,CHAVE,VENDA,NOME DO CLIENTE,TIPO DO DISTRATO,LOTEAMENTO',
 'ITAGY,ITAGY0001,0001,JOÃO SILVA,Distrato Unilateral,LAGUNA II (ITAGY)',
].join('\n');
assert.equal(readAdministrativeCsv(commaText)[0].length,6);
assert.equal(inspectAdministrativeCsv(commaText).rows.length,1);

const pastedTsv=[
 'CÓD. OBRA\tCHAVE\tVENDA\tNOME DO CLIENTE\tTIPO DO DISTRATO',
 'A3\tA3002\t0002\tMARIA SILVA\tDistrato Bilateral',
].join('\n');
assert.equal(readAdministrativeCsv(pastedTsv)[0].length,5,'Colagem de células do Excel usa tabulação');
assert.equal(inspectAdministrativeCsv(pastedTsv).rows[0].category,'Distrato Bilateral');

const backupLike=[
 'Número do Processo;Cliente;Obra;Responsável',
 'P0001;Cliente Alpha;A3;Ana',
 'P0002;Cliente Beta;A4;Bruna',
].join('\n');
assert.equal(readAdministrativeCsv(backupLike)[0].length,4,'CSV genérico com ponto e vírgula detectado');
assert.equal(readAdministrativeCsv(backupLike)[2][1],'Cliente Beta');
const mixedHeader=[
 'Instrução antes do cabeçalho, com vírgulas',
 'Número do Processo;Cliente;Obra',
 'P0001;Cliente Alpha;A3',
 'P0002;Cliente Beta;A4',
].join('\n');
assert.equal(readAdministrativeCsv(mixedHeader)[1].length,3);

const legacyText='CÓD. OBRA;CHAVE;VENDA;NOME DO CLIENTE;TIPO DO DISTRATO\nA3;A3002;2;JOSÉ;Distrato Unilateral';
const bytes=new Uint8Array([...(new TextEncoder().encode(legacyText.slice(0,legacyText.indexOf('JOSÉ')))),0x4A,0x4F,0x53,0xC9,...new TextEncoder().encode(legacyText.slice(legacyText.indexOf('JOSÉ')+4))]).buffer;
assert.equal(inspectAdministrativeCsv(decodeCsvBytes(bytes)).rows[0].values.NOMEDOCLIENTE,'JOSÉ');

const uploader=readFileSync('src/components/GoogleSheetsModal.tsx','utf8');
assert.match(uploader,/const parsedRows=readAdministrativeCsv\(text,csvSeparator\)/);
assert.match(uploader,/if \(parsedRows\.length <= 1\)/);
assert.doesNotMatch(uploader,/const rows = parseCSV\(text\)/,'A prévia não deve usar um segundo parser limitado a vírgula');
assert.match(uploader,/setCsvSource\(\{text,separator:csvSeparator\}\)/,'CSV com cabeçalhos diferentes deve abrir o mapeamento manual');
assert.match(uploader,/CsvColumnMappingPreview/,'A importação deve apresentar os dois campos de associação');
assert.doesNotMatch(uploader,/cabeçalhos não correspondem ao modelo administrativo ou ao backup FLOWTASK/,'Não rejeitar cabeçalhos externos conhecidos apenas por não serem do modelo');
const newProcessForm=readFileSync('src/components/NewProcessModal.tsx','utf8');
assert.match(newProcessForm,/Colar conteúdo CSV de novos processos/);
assert.match(newProcessForm,/validateCsvSource\(csvPastedText\)/);
assert.match(uploader,/Colar conteúdo CSV para importação/);
assert.match(uploader,/previewCsvText\(csvPastedText\)/);
console.log('CSV: autoidentificação de separador pelo cabeçalho real, preâmbulos, campos com vírgulas, backups, codificação e diagnóstico OK.');
