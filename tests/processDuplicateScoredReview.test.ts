import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {ProcessTask} from '../src/types';
import {
 assessProcessDuplicate,findDuplicateProcesses,findSimilarProcesses,
 processRegistrationIdentity,duplicateReviewKeys,
} from '../src/utils/processDuplicateGuard';
import {findDuplicateReviewPairs,importedDuplicateReview} from '../src/utils/processDuplicateReview';

const task=(id:string,extra:Partial<ProcessTask>={}):ProcessTask=>({
 id,processNumber:'PROC-2026-'+id,enterprise:'A5',
 loteamento:'JARDIM DOS IPÊS III (A5)',quadra:'069',lote:'003',
 clientId:'12345',clientName:'JOSÉ DA SILVA',clientDoc:'123.456.789-09',
 companySpe:'A5 EMPREENDIMENTOS IMOBILIARIOS LTDA',
 customFields:{Venda:'5606','Número do contrato':'CCI-2026-98',
  'Matrícula do imóvel':'12398','Telefone do cliente':'(63) 99999-9999'},
 category:'Distrato Unilateral',currentStageId:'review',
 ...extra,
} as ProcessTask);
const a=task('001');
const b=task('002');
const stronger=assessProcessDuplicate(a,b)!;
assert.ok(stronger.score>=95);
assert.ok(stronger.matchedFields>=8);
assert.equal(stronger.requiresBlock,true);
assert.ok(stronger.reasons.includes('Mesmo CPF/CNPJ do cliente'));
assert.ok(stronger.reasons.includes('Mesmo número de contrato/CCI'));
assert.ok(stronger.reasons.includes('Mesma matrícula do imóvel'));
assert.ok(stronger.reasons.includes('Mesma Venda e Obra'));
assert.deepEqual(stronger.differences,[]);
const weaker=assessProcessDuplicate(a,task('003',{clientId:'',clientName:'',
 clientDoc:'',customFields:{},companySpe:''}))!;
assert.ok(weaker.score<stronger.score,
 'Cada coincidência real adicional deve aumentar o índice');
assert.equal(weaker.requiresBlock,false,'Lote em comum isoladamente não é bloqueio automático');
assert.ok(weaker.reasons.includes('Mesma Quadra e Lote'));
assert.ok(findSimilarProcesses(a,[a,b]).every(match=>match.task.id!=='001'),
 'O processo não deve comparar consigo mesmo');
assert.ok(findSimilarProcesses(a,[b])[0].score>=stronger.score);
assert.equal(findDuplicateProcesses(a,[b]).length,1);

const differentSale=task('004',{customFields:{Venda:'5607'}});
assert.equal(assessProcessDuplicate(a,differentSale),null,
 'Vendas diferentes na mesma obra devem continuar protegidas contra falso positivo');
assert.equal(findDuplicateProcesses(a,[differentSale]).length,0);
const anotherLot=task('005',{quadra:'070',lote:'004',customFields:{}});
assert.equal(assessProcessDuplicate(a,anotherLot),null,
 'Mesmo titular e CPF não bastam em outro lote sem contrato comum');
const otherWork=task('006',{enterprise:'B1',loteamento:'JARDIM DOS IPÊS (B1)'});
const differentWorkReview=assessProcessDuplicate(a,otherWork)!;
assert.ok(differentWorkReview,
 'Cliente, CPF, venda, quadra e lote coincidentes precisam gerar alerta entre obras');
assert.equal(differentWorkReview.requiresBlock,false,
 'Obras divergentes exigem conferência e nunca bloqueiam automaticamente');
assert.ok(differentWorkReview.differences.includes('Obras diferentes'));
assert.equal(findDuplicateProcesses(a,[otherWork]).length,0);
assert.equal(findDuplicateReviewPairs([a,otherWork]).length,1);
const missingDoc=task('137',{
 enterprise:'PG2 EMPREENDIMENTOS IMOBILIÁRIOS',
 loteamento:'LOTEAMENTO JARDIM DOS IPÊS III',
 clientDoc:'',customFields:{Venda:'5606'},
});
const missingDocReview=findDuplicateReviewPairs([a,missingDoc]);
assert.equal(missingDocReview.length,1,
 'Registros antigos sem CPF devem ser comparados por ID, nome, quadra e lote');
assert.equal(missingDocReview[0].requiresBlock,false);
assert.ok(duplicateReviewKeys(missingDoc).some(key=>key.startsWith('review-client-parcel:')));
assert.equal(importedDuplicateReview([missingDoc],[a]).blockedIds.size,0);
assert.equal(processRegistrationIdentity({...a,enterprise:'A5 EMPREENDIMENTOS IMOBILIARIOS'}).work,'A5');
const unrelated=task('141',{
 enterprise:'PG2',clientId:'98765',clientName:'OUTRO CLIENTE',
 clientDoc:'',customFields:{Venda:'5606'},quadra:'70',lote:'04',
});
assert.equal(assessProcessDuplicate(a,unrelated),null,
 'Mesma venda sem o mesmo cliente e imóvel não é suficiente entre obras');
assert.equal(assessProcessDuplicate(a,task('007',{clientId:'0',clientName:'',
 clientDoc:'',customFields:{},quadra:'0',lote:'-'})),null,
 'Dados em branco ou placeholders não são evidências');
const caseAccent=task('008',{clientName:'Jose Da Silva',quadra:'69',lote:'3'});
assert.ok(assessProcessDuplicate(a,caseAccent)!.reasons.includes('Mesmo nome do titular'),
 'Comparação tolerante a caixa, acentos e zeros de quadra/lote');

const collisions=findDuplicateReviewPairs([a,b,task('007',{customFields:{},clientId:'',clientName:'',clientDoc:'',companySpe:''})]);
assert.ok(collisions.some(p=>p.first.id==='001'&&p.second.id==='002'));
assert.equal(collisions[0].score,100);
assert.ok(collisions[0].matchedFields>=8);
assert.ok(collisions.every(p=>Number.isFinite(p.score)&&p.score<=100));
assert.ok(duplicateReviewKeys(a).some(key=>key.startsWith('review-parcel:')));
const imported=importedDuplicateReview([b,task('009',{customFields:{},clientId:'',clientName:'',clientDoc:''})],[a]);
assert.equal(imported.blockedIds.has('002'),true,'Identidade forte deve impedir importação');
assert.equal(imported.blockedIds.has('009'),false,'Coincidência parcial apenas alerta');
assert.ok(imported.details.some(text=>text.startsWith('Bloqueado:')));
assert.ok(imported.details.some(text=>text.startsWith('Conferir:')));

const list=readFileSync('src/components/ProcessListView.tsx','utf8');
const newProcess=readFileSync('src/components/NewProcessModal.tsx','utf8');
const preview=readFileSync('src/components/AdministrativeCsvPreview.tsx','utf8');
assert.match(list,/Semelhança: \{pair.score\}\/100/);
assert.match(list,/pair.matchedFields/);
assert.match(list,/Divergências a conferir/);
assert.match(newProcess,/findSimilarProcesses\(duplicateAssessmentInput,existingTasks,stages\)/);
assert.match(newProcess,/possibleDuplicates\.length>0/);
assert.match(newProcess,/!match.requiresBlock/);
assert.match(preview,/blockedIds\.size>0/);
console.log('Pontuação progressiva de duplicidade, alertas parciais e bloqueios de identidade forte: OK.');
