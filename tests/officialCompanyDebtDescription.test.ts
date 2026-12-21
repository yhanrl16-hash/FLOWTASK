import test from 'node:test';
import assert from 'node:assert/strict';
import type {AnnualRevenue,ProcessTask} from '../src/types';
import {companyDebtDescriptionLines,withCompanyDebtDescription} from '../src/utils/officialCompanyDebtDescription';
import {generateOfficialProcessComment,resolveOfficialProcessComment} from '../src/utils/officialProcessComment';
import {configuredComment} from '../src/services/advancedSettings';
import {buildFinancialSummary} from '../src/utils/financialSummary';

const row=(id:string,description:string,year:number,amount:number,extra:Partial<AnnualRevenue>={}):AnnualRevenue=>({id,description,year,period:String(year),amount,...extra});
const clientRows=[
 row('shared','IPTU',2026,360,{costTypeId:'iptu'}),
 row('client','CIP',2026,40,{costTypeId:'cip',annualCalculationOverride:'integral'}),
];
const companyRows=[
 row('historical1','IPTU',2024,800,{costTypeId:'iptu'}),
 row('historical2','IPTU',2025,900,{costTypeId:'iptu'}),
 row('duplicate','IPTU',2025,10,{costTypeId:'iptu'}),
 row('waste','Taxa de lixo',2025,99,{costTypeId:'lixo'}),
];
const source={
 id:'synthetic',processNumber:'PROC-TEST',taskName:'Teste',category:'Distrato Unilateral',
 clientName:'CLIENTE TESTE',adminCancellationData:{
 saleDate:'2025-06-15',calculationDate:'2026-06-30',iptuYearDivisor:360,refundBaseAmount:2000,
 iptuRevenueItems:[...companyRows,...clientRows],
 additionalRevenues:[{...row('fees','Honorários',2024,87.65),discountFromRefund:false}],
 },
} as ProcessTask;
const companyLine='DÉBITOS DE RESPONSABILIDADE DA EMPRESA (INFORMATIVO, SEM ABATIMENTO): IPTU (2024 A 2025); LIXO (2025); HONORÁRIOS (2024)';
const sharedLine='DÉBITOS COMPARTILHADOS — PARTE DA EMPRESA (INFORMATIVO, SEM ABATIMENTO): IPTU (2026)';

test('descreve exercícios da empresa e compartilhados, sem valores nem repetição',()=>{
 const task=structuredClone(source);
 task.adminCancellationData!.iptuRevenueItems!.push(row('future','Lixo',2027,300,{useCalculationDate:true,calculationMode:'annual_proportional'}),row('zero','Lixo',2023,0),row('cost','Custas de IPTU',2024,200,{costTypeId:'iptu-cost'}));
 const before=JSON.stringify(task);
 assert.deepEqual(companyDebtDescriptionLines(task),[companyLine,sharedLine]);
 assert.equal(JSON.stringify(task),before);
});

test('não deduz responsabilidade sem data da venda; sem cálculo, exige exercício histórico comprovado',()=>{
 const noSale=structuredClone(source);noSale.adminCancellationData!.saleDate='';
 assert.deepEqual(companyDebtDescriptionLines(noSale),[]);
 const noCalc=structuredClone(source);noCalc.adminCancellationData!.calculationDate='';
 assert.deepEqual(companyDebtDescriptionLines(noCalc),[companyLine]);
});

test('base anual sem linhas mantém a parte compartilhada quando confirmada',()=>{
 const task=structuredClone(source);
 Object.assign(task.adminCancellationData!,{iptuBaseValue:360,iptuRevenueItems:[],additionalRevenues:[]});
 assert.deepEqual(companyDebtDescriptionLines(task),[sharedLine]);
});

test('todos os tipos de processo exibem descrição uma vez sem mexer em valores',()=>{
 for(const category of ['Distrato Unilateral','Distrato Bilateral','Acordo Jurídico'] as const){
  const task={...source,category};
  const baseline=structuredClone(task);
  baseline.adminCancellationData!.iptuRevenueItems=clientRows;
  baseline.adminCancellationData!.additionalRevenues=[];
  const oldText=generateOfficialProcessComment(baseline),newText=generateOfficialProcessComment(task);
  assert.equal(newText.split(companyLine).length,2,category);
  assert.equal(newText.split(sharedLine).length,2,category);
  assert.deepEqual(newText.match(/R\$\s*[\d.,]+/g),oldText.match(/R\$\s*[\d.,]+/g),category);
  const before=buildFinancialSummary(baseline),after=buildFinancialSummary(task);
  assert.equal(after.provisioned,before.provisioned,category);
  assert.deepEqual(after.allocationRows,before.allocationRows,category);
  assert.equal(withCompanyDebtDescription(task,newText),newText);
 }
});

test('preserva comentário manual salvo; complementa automático e não altera pagamento',()=>{
 assert.equal(resolveOfficialProcessComment({...source,generatedProcessComment:'TEXTO MANUAL'},'GERADO'),'TEXTO MANUAL');
 const comment=configuredComment(source,'process','MODELO');
 assert.equal(comment,'MODELO\n\n'+companyLine+'\n'+sharedLine);
 assert.equal(configuredComment(source,'payment','MODELO PGTO'),'MODELO PGTO');
});

test('se só a empresa tem IPTU, não afirma inexistência geral de IPTU',()=>{
 const task=structuredClone(source);
 task.adminCancellationData!.iptuRevenueItems=companyRows;
 const comment=generateOfficialProcessComment(task);
 assert.match(comment,/NÃO HÁ IPTU EM ABERTO DE RESPONSABILIDADE DO CLIENTE\./);
 assert.doesNotMatch(comment,/IPTU EM ABERTO: R\$/);
 assert.ok(comment.includes(companyLine));
});
