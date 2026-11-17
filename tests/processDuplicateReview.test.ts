import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {findDuplicateReviewPairs,importedDuplicateReview} from '../src/utils/processDuplicateReview';
import type {ProcessTask} from '../src/types';

const task=(id:string,work:string,sale:string,number=id):ProcessTask=>({
 id,processNumber:number,enterprise:work,loteamento:'',companySpe:'',
 clientId:'100',clientName:'MARIA SILVA',quadra:'10',lote:'02',
 customFields:sale?{Venda:sale}:{},history:[],currentStageId:'review'
} as unknown as ProcessTask);
const first=task('a','A5','2001','PROC-1');
const sameSale=task('b','A5','2001','PROC-2');
const otherSale=task('c','A5','2002','PROC-3');
const otherWork=task('d','B1','2001','PROC-4');
const noSale=task('e','A5','','PROC-5');
const noSaleOther=task('f','A5','','PROC-6');
const pairs=findDuplicateReviewPairs([first,sameSale,otherSale,otherWork,noSale,noSaleOther]);
assert.ok(pairs.some(p=>[p.first.id,p.second.id].sort().join(',')==='a,b'&&p.reasons.includes('Mesma Venda e Obra')),
 'Mesmo negócio em IDs diferentes deve aparecer na revisão');
assert.ok(!pairs.some(p=>[p.first.id,p.second.id].includes('c')&&[p.first.id,p.second.id].includes('a')),
 'Vendas diferentes não são duplicidade por titular/lote');
const crossWork=pairs.find(p=>[p.first.id,p.second.id].sort().join(',')==='a,d');
assert.ok(crossWork,'Mesmo cliente, unidade e venda deve ser revisado mesmo com obra diferente');
assert.equal(crossWork.requiresBlock,false,'Conflito de obra exige conferência, não bloqueio');
assert.ok(crossWork.differences.includes('Obras diferentes'));
assert.ok(!findDuplicateReviewPairs([first,{...otherWork,id:'d2',quadra:'99',lote:'98'}]).length,
 'Mesma pessoa e venda em unidade distinta não bastam para confundir obras diferentes');
assert.ok(pairs.some(p=>[p.first.id,p.second.id].sort().join(',')==='e,f'),
 'Mesma obra/titular/quadra/lote sem venda definida deve ser conferida');
assert.equal(findDuplicateReviewPairs([first]).length,0);
assert.ok(findDuplicateReviewPairs([first,{...otherSale,processNumber:'PROC-1'}]).some(p=>p.reasons.includes('Mesmo número de processo')),
 'Identificador de processo coincidente é destacado');

const importCheck=importedDuplicateReview([sameSale,otherSale],[first]);
assert.equal(importCheck.blockedIds.has('b'),true,'Processo existente é protegido');
assert.equal(importCheck.blockedIds.has('c'),false,'Venda válida diferente não é bloqueada');
const crossWorkImport=importedDuplicateReview([otherWork],[first]);
assert.equal(crossWorkImport.blockedIds.size,0,
 'Divergência de obra deve aparecer para revisão, sem impedir automaticamente o CSV');
assert.ok(crossWorkImport.details.some(message=>message.startsWith('Conferir:')));
const inBatch=importedDuplicateReview([first,sameSale],[]);
assert.equal(inBatch.blockedIds.size,2,'Ambas as ocorrências repetidas do lote são bloqueadas');

const list=readFileSync('src/components/ProcessListView.tsx','utf8');
const app=readFileSync('src/App.tsx','utf8');
const preview=readFileSync('src/components/AdministrativeCsvPreview.tsx','utf8');
const service=readFileSync('src/services/administrativeCsvImport.ts','utf8');
assert.match(app,/currentView === 'all_tasks'[\s\S]*?<ProcessListView\s+enableDuplicateReview/);
assert.match(list,/Revisão de possíveis duplicidades/);
assert.match(list,/onOpenTask\(task\)/,'Os dois processos podem ser abertos para análise');
assert.match(preview,/duplicateReview\.blockedIds\.has\(task\.id\)/,'A prévia bloqueia suspeitos');
assert.match(service,/importedDuplicateReview\(tasks,existing\)/,'O servidor de importação revalida antes de gravar');
console.log('Revisão de duplicidade: coincidências, exceções, prévia e validação de importação preservadas.');
