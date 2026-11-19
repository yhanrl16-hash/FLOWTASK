import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {CSV_ASSOCIATIONS,repairCsvText,csvHeaderKey,readAdministrativeCsv,inspectAdministrativeCsv,associatedCsvTask,csvDuplicateKeys,csvRepeatedWorkSaleKeys,csvWorkSaleIdentity,decodeCsvBytes,csvMoney,preserveImportedIptu} from '../src/utils/administrativeCsv';
import {AdministrativeCsvPreview} from '../src/components/AdministrativeCsvPreview';
import {getAdministrativeRefund} from '../src/utils/refundDeductions';
import {importProcessCsv,SHEETS_COLUMNS,generateTasksCSV} from '../src/services/googleSheets';
import type {Stage,User} from '../src/types';
const headers=CSV_ASSOCIATIONS.map(([h])=>h);
const values=['A5','A53754','LOTEAMENTO JARDIM DOS IPÃŠS III','3754','QUADRA 122 LOTE 45','72115','WILSON DIAS ROCHA','30215765168','R$ 6.099,92','R$ 1.234,65','2025 E 2026','10/07/2025','','','','','','','','','SIM','UNILATERAL COM PROVISÃƒO','R$ 0,00','R$ 0,00','','13/10/26 14:00','13/10/2026 17:00','DISTRATO PRONTO/ ENCAMINHADO PARA CONFERÃŠNCIA','13/10/26 14:00','','829 DEVOLUÃ‡ÃƒO DE VENDAS CANCELADAS','','','','','LOTEAMENTO JARDIM DOS IPÃŠS III'];
assert.equal(values.length,headers.length);
values[headers.indexOf('STATUS DO PROCESSO')]='Aguardando Conferência'; // Origem real da etapa da linha
const encode=(rows:string[][],delimiter=',')=>rows.map(row=>row.map(v=>'"'+v.replace(/"/g,'""')+'"').join(delimiter)).join('\r\n');
const csv=encode([headers,values]);
const stage:Stage={id:'conference',name:'Aguardando Conferência',order:1,color:'',badgeBg:'',badgeText:'',isInitial:true};
const actor={id:'admin',name:'Operador',role:'Administrador'} as User;
const now='2026-10-26T20:00:00.000Z';
const preview=inspectAdministrativeCsv(csv),row=preview.rows[0];
assert.equal(preview.associations.length,36);
assert.equal(repairCsvText('CÃ“D. OBRA'),'CÓD. OBRA');
assert.equal(repairCsvText('UNILATERAL COM PROVISÃƒO'),'UNILATERAL COM PROVISÃO');
assert.equal(row.values[csvHeaderKey('LOTEAMENTO')],'LOTEAMENTO JARDIM DOS IPÊS III');
assert.ok(row.warnings.some(w=>w.includes('anterior à conferência')));
const task=associatedCsvTask(row,preview.headers,stage,actor,'beforeCharges',now);
assert.equal(task.processNumber,'A53754');assert.equal(task.clientId,'72115');assert.equal(task.clientName,values[6]);assert.equal(task.clientDoc,values[7]);
assert.equal(task.enterprise,'A5');assert.equal(task.companySpe,'A5 EMPREENDIMENTOS IMOBILIARIOS LTDA');assert.equal(task.customFields?.Venda,'3754');assert.equal(task.quadra,'122');assert.equal(task.lote,'45');
assert.equal(task.category,'Distrato Unilateral');assert.equal(task.processType,'UNILATERAL COM PROVISÃO');
assert.equal(task.adminCancellationData?.iptuPendingAmount,1234.65);assert.equal(task.adminCancellationData?.iptuAdminRate,0);assert.equal(task.adminCancellationData?.calculationDate,undefined);assert.equal(task.adminCancellationData?.iptuRevenueItems,undefined);
assert.equal(task.adminCancellationData?.defaultingSinceDate,'2025-07-10');assert.equal(task.adminCancellationData?.hasInspectionPhoto,true);
assert.equal(task.adminCancellationData?.refundInstallmentsCount,undefined);assert.equal(task.adminCancellationData?.inspectionPhotoDate,'');
assert.equal(task.distratoData,undefined,'Não inventa total pago ou retenção');
assert.equal(getAdministrativeRefund(task).base,6099.92);
assert.equal(getAdministrativeRefund(task).finalAmount,6099.92,
 'IPTU legado importado não pode ser abatido sem conferência');
assert.equal(getAdministrativeRefund({...task,adminCancellationData:{...task.adminCancellationData!,legacyIptuConfirmed:true}}).finalAmount,4865.27,
 'Após confirmação, a importação conserva o valor original de IPTU');
assert.equal(task.customFields?.['VALOR A SER PROVISIONADO'],'R$ 0,00','Zero original preservado');
assert.deepEqual(task.csvImport?.row,values);assert.equal(task.openedAt,now);assert.equal(task.approvals.length,0);assert.equal(task.payment,undefined);
const final=associatedCsvTask(row,preview.headers,stage,actor,'finalRefund',now);
assert.equal(getAdministrativeRefund(final).finalAmount,6099.92,'Saldo já líquido não sofre desconto duplicado');
const reversed=inspectAdministrativeCsv(encode([[...headers].reverse(),[...values].reverse()],';'));
assert.equal(associatedCsvTask(reversed.rows[0],reversed.headers,stage,actor,'beforeCharges',now).clientName,task.clientName,'Associação pelos cabeçalhos e não posições');
assert.deepEqual(readAdministrativeCsv('a,b\r\n"linha\nsegunda","aspas ""ok"""'),[['a','b'],['linha\nsegunda','aspas "ok"']]);
assert.equal(decodeCsvBytes(new Uint8Array([0x43,0xf3,0x64]).buffer),'Cód');
assert.throws(()=>readAdministrativeCsv('a,b\n"incompleto'),/aspas abertas/);
assert.match(inspectAdministrativeCsv(encode([headers,[...values,'extra']])).rows[0].errors.join(' '),/37 valores/);
assert.ok(inspectAdministrativeCsv(encode([headers,values,values])).rows.every(row=>row.warnings.some(w=>w.includes('Chave repetida'))));
assert.throws(()=>inspectAdministrativeCsv(encode([[...headers.slice(0,-1),headers[0]],values])),/duplicados/);
assert.throws(()=>csvMoney('R$ texto','Teste'),/inválido/);assert.equal(csvMoney('','Teste'),undefined);assert.equal(csvMoney('R$ 0,00','Teste'),0);
const changed=[...values];changed[13]='R$ 10,00';changed[14]='R$ 20,00';changed[15]='R$ 30,00';changed[16]='R$ 40,00';changed[17]='R$ 50,00';changed[19]='R$ 60,00';changed[22]='R$ 210,00';
const detailed=inspectAdministrativeCsv(encode([headers,changed]));const detailedTask=associatedCsvTask(detailed.rows[0],headers,stage,actor,'beforeCharges',now);
assert.equal(getAdministrativeRefund(detailedTask).chargesGross,210,
 'Custas detalhadas não transformam IPTU legado em débito antes da confirmação');
assert.equal(getAdministrativeRefund({...detailedTask,adminCancellationData:{...detailedTask.adminCancellationData!,legacyIptuConfirmed:true}}).chargesGross,1444.65,
 'Após confirmação, preservar custas detalhadas sem duplicar IPTU importado');
changed[21]='BILATERAL';const bilateral=inspectAdministrativeCsv(encode([headers,changed]));assert.equal(associatedCsvTask(bilateral.rows[0],headers,stage,actor,'beforeCharges',now).adminCancellationData?.inspectionCost,0);
assert.deepEqual(csvDuplicateKeys([task],[{...task,id:'other',processNumber:'different',customFields:{Chave:'a53754'}}]),['A53754']);

const sameSaleOtherKey={...task,id:'another-csv-id',processNumber:'DIFFERENT-KEY',csvImport:undefined,customFields:{Chave:'DIFFERENT-KEY',Venda:'3754'}};
assert.equal(csvWorkSaleIdentity(task),csvWorkSaleIdentity(sameSaleOtherKey),'Obra + Venda determina a mesma identidade apesar da chave CSV diferente');
assert.deepEqual(csvDuplicateKeys([sameSaleOtherKey],[task]),['DIFFERENT-KEY'],'Mesmo negócio já cadastrado é bloqueado');
assert.deepEqual(csvRepeatedWorkSaleKeys([task,sameSaleOtherKey]),['A53754','DIFFERENT-KEY'],'Duas linhas do lote não podem representar a mesma venda da mesma obra');
assert.deepEqual(csvRepeatedWorkSaleKeys([task,{...sameSaleOtherKey,enterprise:'B1'}]),[],'Vendas iguais em obras diferentes são distintas');
assert.deepEqual(csvDuplicateKeys([{...sameSaleOtherKey,enterprise:'B1'}],[task]),[],'Não bloquear obra diferente');
assert.deepEqual(csvDuplicateKeys([{...sameSaleOtherKey,customFields:{Chave:'DIFFERENT-KEY'}}],[task]),[],'Venda ausente não pode gerar falso positivo por inferência');
const repeatedValues=[...values];repeatedValues[1]='A5-OTHER-KEY';
const repeatedPreview=inspectAdministrativeCsv(encode([headers,values,repeatedValues]));
const repeatedMarkup=renderToStaticMarkup(<AdministrativeCsvPreview preview={repeatedPreview} stages={[stage]} actor={actor} existing={[]} onImport={async()=>1} onCancel={()=>{}}/>);
assert.match(repeatedMarkup,/2 repetido\(s\) excluído\(s\) da lista/,'Prévia omite ambas as ocorrências repetidas');
assert.match(repeatedMarkup,/Confirmar associação e importar \(0\)/,'Não importar nenhuma ocorrência da venda repetida');
assert.doesNotMatch(repeatedMarkup,/Linha \d+: A5-OTHER-KEY/,'Linha repetida não aparece na lista');
const existingDifferentKey=renderToStaticMarkup(<AdministrativeCsvPreview preview={preview} stages={[stage]} actor={actor} existing={[sameSaleOtherKey]} onImport={async()=>1} onCancel={()=>{}}/>);
assert.match(existingDifferentKey,/Confirmar associação e importar \(0\)/,'A prévia exclui negócios já presentes no FLOWTASK');
assert.match(existingDifferentKey,/Nenhum processo novo encontrado neste CSV/,'Lista vazia para processos já cadastrados');

const html=renderToStaticMarkup(<AdministrativeCsvPreview preview={preview} stages={[stage]} actor={actor} existing={[]} onImport={async()=>1} onCancel={()=>{}}/>);
assert.match(html,/Associação do CSV administrativo/);assert.match(html,/Significado do valor do distrato/);
assert.match(html,/Etapa atual informada na planilha/);
assert.match(html,/Etapa FLOWTASK correspondente a/);
assert.match(html,/Preservar os valores do arquivo, sem recalcular/);
assert.match(html,/Confirmar associação e importar \(1\)/,'Etapa identificada na própria planilha habilita o processo correto');
const native=encode([[...SHEETS_COLUMNS,'Dados completos JSON (parte 1)'],[task.processNumber,...Array.from({length:24},()=>''),JSON.stringify(task)]]);
assert.deepEqual(importProcessCsv(native,[stage],actor.name),[task],'CSV nativo conserva objeto completo');
assert.throws(()=>importProcessCsv(csv,[stage],actor.name),/não reconhecido/,'CSV administrativo não cai no importador posicional');
console.log('CSV administrativo: 36 associações, acentos, moeda, linhas/aspas, cabeçalhos reordenados, totais sem duplicação, datas externas, duplicados, prévia e backup completo OK.');

assert.equal(preserveImportedIptu(task,1234.65,0,'',[]),1234.65,'Abrir/salvar sem base anual mantém IPTU agregado');
assert.equal(preserveImportedIptu(task,500,0,'',[]),500,'Edição manual anterior no painel é preservada');
assert.equal(preserveImportedIptu(task,1234.65,100,'2026-07-20',[]),100,'Cálculo anual explícito substitui o agregado');
assert.equal(preserveImportedIptu({},1234.65,0,'',[]),0,'Não muda o comportamento de processos anteriores');

assert.deepEqual(importProcessCsv(generateTasksCSV([task],[stage]),[stage],actor.name),[task],'Round-trip real do CSV exportado preserva todas as associações');
