import assert from 'node:assert/strict';
import {prepareCompleteTaskPaste,prepareTaskPaste,TASK_PASTE_HEADERS} from '../src/utils/taskPaste';
import {inspectAdministrativeCsv,defaultCsvColumnMapping,associatedCsvTask,csvHeaderKey,csvWorkSaleIdentity} from '../src/utils/administrativeCsv';
import {findDuplicateProcesses} from '../src/utils/processDuplicateGuard';
import type {Stage,User} from '../src/types';
const headers=TASK_PASTE_HEADERS.split('\t');
const make=(sale:string,lot:string,cci:string,start:string)=>headers.map(h=>({
 'Obra':'B1E02','CHAVE':'B1E02'+sale,'LOTEAMENTO':'LOTEAMENTO TESTE','VENDA':sale,'IDENTIFICADOR':'QD 29 LT '+lot,
 'CÓD. CLIENTE':'000123','NOME DO CLIENTE':'CLIENTE TESTE','CPF/CNPJ DO CLIENTE':'00123456789','CCI':cci,
 'VALOR DO DISTRATO':'R$ 48.347,80','IPTU EM ABERTO (CLIENTE)':'R$ 601,62','ANO REF. IPTU':'2026',
 'DATA DA VISTORIA':'30/11/2026','VALOR DA VISTORIA':'316,53','STATUS DA VISTORIA':'SEM CONSTRUÇÃO','VISTORIA COM FOTO':'SIM',
 'TIPO DO DISTRATO':'UNILATERAL COM PROVISÃO','VALOR DAS CUSTAS':'R$ 2.468,77','VALOR A SER PROVISIONADO':'R$ 45.277,41',
 'DATA E HORA QUE O INICIOU O PROCESSO':start,'DATA E HORA DA LIBERAÇÃO DO DISTRATO (PARA CONFERÊNCIA)':'16/12/2026 17:50',
 } as Record<string,string>)[h]||'');
const rows=[make('1997','01','007065','C'),make('157','32','007985','16/12/26 17:50'),make('156','33','007986','16/12/26 17:50')];
const markdown=(r:string[])=>'| '+r.map(v=>v?'**'+v+'**':'').join(' | ')+' |';
const align=markdown(headers.map((_,i)=>i%2?':-:':':---:')).replace(/\*\*/g,'');
const pasted=[markdown(headers),align,'',markdown(rows[0]),align,markdown(rows[1]),markdown(rows[2])].join('\n');
const prepared=prepareCompleteTaskPaste(pasted);
assert.equal(prepared.count,3);
assert.ok(prepared.source);
const preview=inspectAdministrativeCsv(prepared.source!,'auto',{headerLine:1,mapping:defaultCsvColumnMapping(headers)});
assert.equal(preview.rows.length,3);
assert.ok(preview.rows.every(row=>!row.errors.length));
assert.deepEqual(preview.rows.map(r=>r.values[csvHeaderKey('CCI')]),['007065','007985','007986']);
const stage={id:'review',name:'Aguardando Conferência',order:1} as Stage;
const actor={id:'test',name:'Operador'} as User;
const tasks=preview.rows.map(row=>associatedCsvTask(row,headers,stage,actor,'sourceValues'));
assert.equal(new Set(tasks.map(t=>t.id)).size,3);
assert.equal(new Set(tasks.map(csvWorkSaleIdentity)).size,3);
assert.equal(tasks[1].clientDoc,tasks[2].clientDoc);
assert.equal(findDuplicateProcesses(tasks[1],[tasks[2]], [stage]).length,0);
assert.equal(tasks[1].customFields?.CCI,'007985');
assert.equal(tasks[0].customFields?.['DATA E HORA QUE O INICIOU O PROCESSO'],'C');
assert.equal(tasks[1].adminCancellationData?.inspectionPhotoDate,'2026-11-30');
assert.equal(tasks[1].adminCancellationData?.provisionedRefundAmount,45277.41);
assert.equal(tasks[1].approvals.length,0);
assert.equal(prepareCompleteTaskPaste([headers,...rows].map(r=>r.join('\t')).join('\n')).count,3);
assert.equal(prepareTaskPaste(markdown(headers)+'\n'+align,rows.map(markdown).join('\n')).count,3);
assert.equal(prepareCompleteTaskPaste([headers,rows[0].slice(0,-2)].map(r=>r.join('\t')).join('\n')).source,null);
console.log('Colagem em lote: três processos, mesmo titular em vendas diferentes, CCI e campos financeiros preservados.');
