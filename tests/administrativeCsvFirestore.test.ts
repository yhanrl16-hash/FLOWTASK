import assert from 'node:assert/strict';
import {initializeApp,deleteApp} from 'firebase/app';
import {getFirestore,writeBatch,doc,terminate} from 'firebase/firestore';
import {CSV_ASSOCIATIONS,inspectAdministrativeCsv,associatedCsvTask,withAdministrativeCsvProvenance} from '../src/utils/administrativeCsv';
import {generateTasksCSV,importProcessCsv} from '../src/services/googleSheets';
import type {Stage,User} from '../src/types';

const headers=CSV_ASSOCIATIONS.map(([header])=>header);
const values:Record<string,string>={'CÓD. OBRA':'A5',CHAVE:'A52407',VENDA:'2407','NOME DO CLIENTE':'CLIENTE DE TESTE','TIPO DO DISTRATO':'UNILATERAL COM PROVISÃO','VALOR DO DISTRATO':'R$ 8.046,65','VALOR DAS CUSTAS':'R$ 2.746,82','VALOR A SER PROVISIONADO':'R$ 2.907,71'};
const row=headers.map(header=>values[header]||'');
const banner=['COBRANÇA ADMINISTRATIVA','','Entregar no mesmo dia até 17h'];
const encode=(rows:string[][])=>rows.map(cells=>cells.map(cell=>'"'+cell.replace(/"/g,'""')+'"').join(',')).join('\r\n');
const preview=inspectAdministrativeCsv(encode([banner,headers,row,row]));
const stage={id:'review',name:'Conferência',isInitial:true} as Stage;
const actor={id:'admin',name:'Operador',role:'Administrador'} as User;
const original=associatedCsvTask(preview.rows[0],headers,stage,actor,'sourceValues');
const app=initializeApp({projectId:'flowtask-csv-regression',apiKey:'test-only'},'csv-firestore-regression');
const db=getFirestore(app);
try{
 const ref=doc(db,'flowtaskProcesses',original.id);
 const clean=(value:unknown)=>JSON.parse(JSON.stringify(value));
 // The SDK validates synchronously. No commit, network request or real Firebase data.
 assert.throws(()=>writeBatch(db).set(ref,{task:clean({...original,csvImport:{...original.csvImport,preamble:preview.preamble}})}),/Nested arrays are not supported/);
 const task=withAdministrativeCsvProvenance(original,preview,preview.rows[0]);
 assert.deepEqual(task.csvImport?.preamble,[{row:banner}]);
 assert.deepEqual(task.csvImport?.otherOccurrences,[{line:4,row}]);
 assert.deepEqual(task.csvImport?.row,row);
 assert.deepEqual(task.adminCancellationData,original.adminCancellationData,'Metadata conversion does not change financial values');
 assert.doesNotThrow(()=>writeBatch(db).set(ref,{task:clean(task)}),'Complete CSV payload is accepted by the real Firestore SDK');
 const restored=importProcessCsv(generateTasksCSV([task],[stage]),[stage],actor.name);
 assert.deepEqual(restored,[task],'Backup preserves banner cells and duplicate provenance');
 assert.doesNotThrow(()=>writeBatch(db).set(ref,{task:clean(restored[0])}));
 const noBanner=inspectAdministrativeCsv(encode([headers,row]));
 const simple=withAdministrativeCsvProvenance(associatedCsvTask(noBanner.rows[0],headers,stage,actor,'sourceValues'),noBanner,noBanner.rows[0]);
 assert.deepEqual(simple.csvImport?.preamble,[]);
 assert.deepEqual(simple.csvImport?.otherOccurrences,[]);
 assert.doesNotThrow(()=>writeBatch(db).set(ref,{task:clean(simple)}));
}finally{await terminate(db);await deleteApp(app);}
console.log('CSV Firestore: erro reproduzido no SDK, faixa e duplicados preservados sem listas aninhadas, backup e arquivo sem faixa OK.');
