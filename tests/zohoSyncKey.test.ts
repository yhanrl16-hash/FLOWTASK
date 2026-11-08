import assert from 'node:assert/strict';
import type {ProcessTask,Stage} from '../src/types';
import {
 zohoProcessKey,taskZohoProcessKey,rowZohoProcessKey,rowMatchesKey,oneSheetRowByKey,
 sheetCsvExactShape,serializeZohoCsv,statusHeader
} from '../src/services/zohoSyncKey';
import {saleWorkRowMatches} from '../src/services/saleWorkMatching';

assert.equal(zohoProcessKey('A4','5656'),'A45656');
assert.equal(zohoProcessKey('JARDIM DOS IPÊS II (A4)','5656'),'A45656');
assert.equal(zohoProcessKey('P4','3887'),'P43887');
assert.throws(()=>zohoProcessKey('Obra sem código','5656'),/Obra/);
assert.throws(()=>zohoProcessKey('A4',''),/Obra/);
const first={'Cód. obra':'A4','Chave':'A45656','Venda':'5656',
 'Nome do cliente':'Cliente A','STATUS DO PROCESSO':'Montagem','Identificador':'QUADRA 06 LOTE 03'};
const another={'Cód. obra':'A5','Chave':'A55656','Venda':'5656',
 'Nome do cliente':'Cliente B','STATUS DO PROCESSO':'Conferência'};
assert.equal(rowZohoProcessKey(first),'A45656');
assert.equal(rowMatchesKey(first,'A45656'),true);
assert.equal(rowMatchesKey(another,'A45656'),false);
assert.equal(saleWorkRowMatches(first,'5656','A4'),true);
assert.equal(saleWorkRowMatches(another,'5656','A4'),false);
assert.equal(saleWorkRowMatches({...first,'Chave':'A55656'},'5656','A4'),false,
 'Inconsistência entre Chave e Obra/Venda não pode retornar cadastro de outra unidade.');
assert.deepEqual(oneSheetRowByKey([first,another],'A45656'),first);
assert.throws(()=>oneSheetRowByKey([first,first],'A45656'),/mais de uma/);
assert.throws(()=>oneSheetRowByKey([another],'A45656'),/não encontrada/);
const stages=[{id:'montagem',name:'Montagem'},{id:'conferencia',name:'Conferência'}] as Stage[];
const task={id:'process-1',processNumber:'PROC-2026-0001',enterprise:'A4',loteamento:'JARDIM DOS IPÊS II',
 customFields:{'Venda':'5656','Obra':'A4','Chave':'A45656'},currentStageId:'conferencia',
 category:'Distrato Unilateral'} as unknown as ProcessTask;
assert.equal(taskZohoProcessKey(task),'A45656');
const columns=['Cód. obra','Chave','Venda','Nome do cliente','STATUS DO PROCESSO','Identificador'];
const data=sheetCsvExactShape(columns,[first,another],[task],stages);
assert.deepEqual(data.headers,columns);
assert.equal(data.matched,1);
assert.equal(data.rows[0][4],'Conferência','Etapa do Flowtask substitui apenas o status no CSV');
assert.equal(data.rows[0][3],'Cliente A','Campos cadastrais originais preservados');
assert.deepEqual(data.rows[1],columns.map(h=>String(another[h as keyof typeof another]??'')),
 'Linhas sem processo correspondente são copiadas sem alteração');
assert.throws(()=>sheetCsvExactShape(columns,[first],[task,{...task,id:'process-2'}],stages),/duplicados/);
assert.throws(()=>sheetCsvExactShape(columns,[first,{...first}],[task],stages),/chave repetida/i,
 'Exportação deve bloquear duas linhas Zoho com a mesma Chave Obra+Venda');
assert.throws(()=>sheetCsvExactShape(['Chave','Venda'],[first],[task],stages),/status/);
assert.equal(statusHeader(['Venda','Status do Processo de Distrato'],'STATUS DO PROCESSO DE DISTRATO'),'Status do Processo de Distrato');
assert.match(serializeZohoCsv(['Descrição','Status'],[['Valor; com ponto e vírgula','Conferência']]),/^\uFEFF"Descrição";"Status"\r\n"Valor; com ponto e vírgula";"Conferência"$/);
console.log('Zoho: chave Obra+Venda, bloqueio de linhas duplicadas e exportação fiel aos cabeçalhos originais OK.');
