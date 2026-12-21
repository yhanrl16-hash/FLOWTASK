import test from 'node:test';
import assert from 'node:assert/strict';
import type {AnnualRevenue,ProcessTask} from '../src/types';
import {officialDebtDescriptionLines,withOfficialDebtDescription} from '../src/utils/officialCompanyDebtDescription';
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
const companyLine='DÉBITOS DE IPTU REF. 2024 A 2026 (EMPRESA)';
const historicalCompanyLine='DÉBITOS DE IPTU REF. 2024 A 2025 (EMPRESA)';
const wasteLine='DÉBITOS DE LIXO REF. 2025 (EMPRESA)';
const feesLine='DÉBITOS DE HONORÁRIOS REF. 2024 (EMPRESA)';
const clientLine='DÉBITOS DE IPTU REF. 2026 (CLIENTE)';
const cipLine='DÉBITOS DE CIP REF. 2026 (CLIENTE)';
const sharedLine='DÉBITOS DE IPTU REF. 2026 (EMPRESA)';
const expected=[clientLine,cipLine,companyLine,wasteLine,feesLine];

test('descreve exercícios da empresa e compartilhados, sem valores nem repetição',()=>{
 const task=structuredClone(source);
 task.adminCancellationData!.iptuRevenueItems!.push(row('future','Lixo',2027,300,{useCalculationDate:true,calculationMode:'annual_proportional'}),row('zero','Lixo',2023,0),row('cost','Custas de IPTU',2024,200,{costTypeId:'iptu-cost'}));
 const before=JSON.stringify(task);
 assert.deepEqual(officialDebtDescriptionLines(task),expected);
 assert.equal(JSON.stringify(task),before);
});

test('não deduz responsabilidade sem data da venda; sem cálculo, exige exercício histórico comprovado',()=>{
 const noSale=structuredClone(source);noSale.adminCancellationData!.saleDate='';
 assert.deepEqual(officialDebtDescriptionLines(noSale),[]);
 const noCalc=structuredClone(source);noCalc.adminCancellationData!.calculationDate='';
 assert.deepEqual(officialDebtDescriptionLines(noCalc),[clientLine,cipLine,historicalCompanyLine,wasteLine,feesLine]);
});

test('base anual sem linhas mantém a parte compartilhada quando confirmada',()=>{
 const task=structuredClone(source);
 Object.assign(task.adminCancellationData!,{iptuBaseValue:360,iptuRevenueItems:[],additionalRevenues:[]});
 assert.deepEqual(officialDebtDescriptionLines(task),[clientLine,sharedLine]);
});

test('todos os tipos de processo exibem descrição uma vez sem mexer em valores',()=>{
 for(const category of ['Distrato Unilateral','Distrato Bilateral','Acordo Jurídico'] as const){
  const task={...source,category};
  const baseline=structuredClone(task);
  baseline.adminCancellationData!.iptuRevenueItems=clientRows;
  baseline.adminCancellationData!.additionalRevenues=[];
  const oldText=generateOfficialProcessComment(baseline),newText=generateOfficialProcessComment(task);
  for(const line of expected)assert.equal(newText.split(line).length,2,category+' '+line);
  assert.deepEqual(newText.match(/R\$\s*[\d.,]+/g),oldText.match(/R\$\s*[\d.,]+/g),category);
  const before=buildFinancialSummary(baseline),after=buildFinancialSummary(task);
  assert.equal(after.provisioned,before.provisioned,category);
  assert.deepEqual(after.allocationRows,before.allocationRows,category);
  assert.equal(withOfficialDebtDescription(task,newText),newText);
 }
});

test('preserva comentário manual salvo; complementa automático e não altera pagamento',()=>{
 assert.equal(resolveOfficialProcessComment({...source,generatedProcessComment:'TEXTO MANUAL'},'GERADO'),'TEXTO MANUAL');
 const comment=configuredComment(source,'process','MODELO');
 assert.equal(comment,'MODELO\n\n'+expected.join('\n'));
 assert.equal(configuredComment(source,'payment','MODELO PGTO'),'MODELO PGTO');
});

test('se só a empresa tem IPTU, não afirma inexistência geral de IPTU',()=>{
 const task=structuredClone(source);
 task.adminCancellationData!.iptuRevenueItems=companyRows;
 const comment=generateOfficialProcessComment(task);
 assert.match(comment,/NÃO HÁ IPTU EM ABERTO DE RESPONSABILIDADE DO CLIENTE\./);
 assert.doesNotMatch(comment,/IPTU EM ABERTO: R\$/);
 assert.ok(comment.includes(historicalCompanyLine));
});

test('intervalos de cliente e empresa são independentes e não preenchem lacunas',()=>{
 const task=structuredClone(source);
 Object.assign(task.adminCancellationData!,{saleDate:'2022-01-01',iptuRevenueItems:[
  ...[2023,2024,2025,2026].map(y=>row('i'+y,'IPTU',y,100,{costTypeId:'iptu',annualCalculationOverride:'integral'})),
  row('lixo2026','Lixo',2026,360,{costTypeId:'lixo'}),
  row('historic1','IPTU',2020,100),row('historic2','IPTU',2022,100),
 ],additionalRevenues:[]});
 assert.deepEqual(officialDebtDescriptionLines(task),[
  'DÉBITOS DE IPTU REF. 2023 A 2026 (CLIENTE)',
  'DÉBITOS DE LIXO REF. 2026 (CLIENTE)',
  'DÉBITOS DE LIXO REF. 2026 (EMPRESA)',
  'DÉBITOS DE IPTU REF. 2020, 2022 (EMPRESA)',
 ]);
});
test('legado sem responsabilidade comprovada conserva a referência sem rótulo',()=>{
 const task=structuredClone(source);
 Object.assign(task.adminCancellationData!,{saleDate:'',iptuRevenueItems:[row('i','IPTU',2024,100)],additionalRevenues:[]});
 assert.deepEqual(officialDebtDescriptionLines(task,true),['DÉBITOS DE IPTU REF. 2024']);
 assert.deepEqual(officialDebtDescriptionLines(task),[]);
});

test('texto automático anterior não repete referência genérica quando responsabilidade é confirmada',()=>{
 const text=withOfficialDebtDescription(source,'DÉBITOS DE IPTU REF. 2026');
 assert.deepEqual(text.split(/\n+/),expected);
});
