import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {calculateIptuCompetence,iptuReferenceToday} from '../src/utils/iptuCompetence';
import {optionalIptuPeriod} from '../src/utils/administrativeCharges';
import {buildFinancialSummary} from '../src/utils/financialSummary';
import {IptuPeriodFields} from '../src/components/AdministrativeChargeFields';
assert.deepEqual(calculateIptuCompetence(1200,660),{original:1200,clientCompetence:660,competence:540});
assert.equal(calculateIptuCompetence(100,110)?.competence,-10,'Não limita uma diferença negativa a zero');
assert.equal(calculateIptuCompetence(100,100)?.competence,0);
assert.equal(calculateIptuCompetence(0,10)?.competence,-10,'Zero informado é válido');
assert.equal(calculateIptuCompetence(.3,.2)?.competence,.1,'Subtração em centavos');
for(const value of [undefined,NaN,Infinity,-1])assert.equal(calculateIptuCompetence(value,10),null);
assert.equal(iptuReferenceToday(new Date('2026-10-27T01:30:00Z')),'2026-10-26','Referência usa o dia em São Paulo');
const period=optionalIptuPeriod('2026-06-29',1200,10);
assert.equal(period.daysElapsed,180);assert.equal(period.totalPendingAmount,660);
assert.equal(calculateIptuCompetence(1200,period.totalPendingAmount)?.competence,540);
const props={date:'2026-06-29',annualBase:1200,rate:10,onDate:()=>{},onBase:()=>{},onRate:()=>{}};
const html=renderToStaticMarkup(<IptuPeriodFields {...props} originalPeriodAmount={1200} originalPeriodAsOf="2026-10-26" onOriginalPeriod={()=>{}}/>);
assert.match(html,/aria-label="Valor original do período na data de hoje"/);
assert.match(html,/aria-label="Valor de competência do IPTU"[^>]*readOnly=""[^>]*value="R\$ 600,00"/);
assert.match(html,/26\/10\/2026/);
assert.match(html,/não gera outro desconto/);
const empty=renderToStaticMarkup(<IptuPeriodFields {...props}/>);
assert.match(empty,/placeholder="Informe o valor original"/);
const noDate=renderToStaticMarkup(<IptuPeriodFields {...props} date="" originalPeriodAmount={1200}/>);
assert.match(noDate,/placeholder="Informe a data de cálculo"/);
const excluded=renderToStaticMarkup(<IptuPeriodFields {...props} saleDate="2026-01-01" originalPeriodAmount={1200}/>);
assert.match(excluded,/value="R\$ 1\.200,00"/,'Usa a competência do cliente já filtrada pelo ano da venda');
const source={category:'Distrato Unilateral' as const,distratoData:{totalToReceive:2000},adminCancellationData:{calculationDate:'2026-06-29',iptuBaseValue:1200,iptuAdminRate:10}};
assert.equal(buildFinancialSummary(source).provisioned,1340);
assert.equal(buildFinancialSummary({...source,adminCancellationData:{...source.adminCancellationData,iptuOriginalPeriodAmount:1200,iptuOriginalPeriodAsOf:'2026-10-26'}}).provisioned,1340,'A diferença não desconta novamente a restituição');
// Caso real: base histórica permanece 600,67 em 20/07, mesmo com o integral atualizado hoje.
const historicalProps={...props,date:'2026-07-20',annualBase:600.67,rate:10};
assert.equal(optionalIptuPeriod(historicalProps.date,600.67,10).proportionalAmount,335.37);
const historical=renderToStaticMarkup(<IptuPeriodFields {...historicalProps} originalPeriodAmount={625.49}/>);
assert.match(historical,/aria-label="Valor de competência do IPTU"[^>]*value="R\$ 290,12"/);
assert.match(historical,/Valor correspondente à empresa/);
assert.match(historical,/20\/07\/2026/);
const previous=renderToStaticMarkup(<IptuPeriodFields {...historicalProps} originalPeriodAmount={600.67}/>);
assert.match(previous,/aria-label="Valor de competência do IPTU"[^>]*value="R\$ 265,30"/);
// Outros exercícios e a taxa continuam no financeiro, mas não entram na diferença deste ano.
const withOtherYear=renderToStaticMarkup(<IptuPeriodFields {...historicalProps} originalPeriodAmount={625.49} items={[
 {id:'old',year:2025,amount:100,description:'IPTU',period:'',useCalculationDate:false},
 {id:'current',year:2026,amount:600.67,description:'IPTU',period:'',useCalculationDate:true}
]}/>);
assert.match(withOtherYear,/aria-label="Valor de competência do IPTU"[^>]*value="R\$ 290,12"/);
console.log('Competência da empresa: IPTU atualizado menos competência histórica do cliente, centavos e financeiro preservado OK.');
