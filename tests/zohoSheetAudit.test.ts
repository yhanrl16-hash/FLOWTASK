import assert from 'node:assert/strict';
import type {ProcessTask,Stage} from '../src/types';
import {compareZohoSheetRows,zohoAuditFingerprint} from '../src/utils/zohoSheetAudit';

const base={id:'p-1',category:'Distrato Unilateral',processNumber:'PROC-2026-0001',
 enterprise:'A4',loteamento:'JARDIM EXEMPLO',clientId:'123',clientName:'Maria Souza',quadra:'06',lote:'03',
 customFields:{Venda:'5656'},currentStageId:'conferencia'} as unknown as ProcessTask;
const stages=[{id:'conferencia',name:'Em Conferência'}] as Stage[];
const row={'CHAVE':'A45656','CÓD. OBRA':'A4','VENDA':'5656',
 'CÓD. CLIENTE':'123','NOME DO CLIENTE':'MARIA SOUZA',
 'LOTEAMENTO':'JARDIM EXEMPLO','IDENTIFICADOR':'QD 6 LT 3',
 'STATUS DO PROCESSO':'EM CONFERÊNCIA',row_index:11};
const compare=(tasks:ProcessTask[],records:Record<string,unknown>[],truncated=false)=>
 compareZohoSheetRows('Distrato Unilateral',tasks,stages,records,truncated);

assert.deepEqual(compare([base],[row]),[],'Mesmo processo e mesmos dados não geram alerta');
assert.equal(compareZohoSheetRows('Distrato Unilateral',[base],stages,
 [{...row,'STATUS DO PROCESSO DE DISTRATO':'Aguardando Revisão'}],false,'STATUS DO PROCESSO').length,0,
 'Com duas colunas de status, comparar somente a configurada e não gerar falso alerta');

const modified={...row,'NOME DO CLIENTE':'Maria Santos','STATUS DO PROCESSO':'Aguardando Aprovação'};
const issues=compare([base],[modified]);
assert.equal(issues.filter(issue=>issue.kind==='different-field').length,2);
assert.ok(issues.some(issue=>issue.field==='Nome do cliente'&&issue.systemValue==='Maria Souza'&&issue.sheetValue==='Maria Santos'));
assert.ok(issues.some(issue=>issue.field==='Etapa'));
assert.equal(compare([base],[]).filter(issue=>issue.kind==='missing-row').length,1);
assert.equal(compare([base],[],true).filter(issue=>issue.kind==='missing-row').length,0,
 'Prévia truncada não comprova ausência na planilha');
assert.ok(compare([],[row]).some(issue=>issue.kind==='new-process'&&issue.key==='A45656'));
assert.ok(compare([base],[row,{...row,row_index:12}]).some(issue=>issue.kind==='duplicate-row'));
assert.ok(compare([base,{...base,id:'p-2',processNumber:'PROC-2026-0002'}],[row]).some(issue=>issue.kind==='duplicate-process'));
assert.ok(compare([{...base,customFields:{}}],[row]).some(issue=>issue.kind==='missing-key'));
const sections=[{category:'Distrato Unilateral',worksheet:'Sheet1',checkedRows:1,truncated:false,state:'checked' as const,differences:issues}];
assert.equal(zohoAuditFingerprint(sections),zohoAuditFingerprint(sections));
console.log('Auditoria Zoho: processos novos, diferenças cadastrais/etapas, duplicados e proteção de consulta truncada OK.');
