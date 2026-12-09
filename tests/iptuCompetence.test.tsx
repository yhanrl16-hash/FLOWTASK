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
assert.doesNotMatch(html,/Valor integral do IPTU atualizado hoje|Valor correspondente à empresa|Comparação do valor de competência/,
 'A comparação informativa não deve reaparecer na tela de IPTU');
assert.doesNotMatch(html,/aria-label="Valor original do período na data de hoje"|aria-label="Valor de competência do IPTU"/);
assert.doesNotMatch(html,/Divisor do proporcional: \d+ dias/,'Remover o texto redundante, preservando o campo editável');
assert.match(html,/aria-label="Divisor do proporcional IPTU"/,'O divisor financeiro editável deve permanecer');
assert.match(html,/Valor devido pelo cliente com a taxa administrativa/,'O cálculo oficial do cliente deve permanecer');
const empty=renderToStaticMarkup(<IptuPeriodFields {...props}/>);
assert.doesNotMatch(empty,/Informe o valor original/);
const noDate=renderToStaticMarkup(<IptuPeriodFields {...props} date="" originalPeriodAmount={1200}/>);
assert.doesNotMatch(noDate,/Informe a data de cálculo/);
const excluded=renderToStaticMarkup(<IptuPeriodFields {...props} saleDate="2026-01-01" originalPeriodAmount={1200}/>);
assert.match(excluded,/Valor devido pelo cliente sem a taxa administrativa/,'A competência anual continua calculada, respeitando a venda');
const source={category:'Distrato Unilateral' as const,distratoData:{totalToReceive:2000},adminCancellationData:{calculationDate:'2026-06-29',iptuBaseValue:1200,iptuAdminRate:10}};
assert.equal(buildFinancialSummary(source).provisioned,1340);
assert.equal(buildFinancialSummary({...source,adminCancellationData:{...source.adminCancellationData,iptuOriginalPeriodAmount:1200,iptuOriginalPeriodAsOf:'2026-10-26'}}).provisioned,1340,'A diferença não desconta novamente a restituição');
// Caso real: base histórica permanece 600,67 em 20/07, mesmo com o integral atualizado hoje.
// A base histórica e a data seguem iguais, independentemente da retirada do quadro.
const historicalProps={...props,date:'2026-07-20',annualBase:600.67,rate:10};
assert.equal(optionalIptuPeriod(historicalProps.date,600.67,10).proportionalAmount,335.37);
const historical=renderToStaticMarkup(<IptuPeriodFields {...historicalProps} originalPeriodAmount={625.49}/>);
const previous=renderToStaticMarkup(<IptuPeriodFields {...historicalProps} originalPeriodAmount={600.67}/>);
assert.equal(historical,previous,'Referência informativa retirada não muda a prévia do IPTU do cliente');
const withOtherYear=renderToStaticMarkup(<IptuPeriodFields {...historicalProps} originalPeriodAmount={625.49} items={[
 {id:'old',year:2025,amount:100,description:'IPTU',period:'',useCalculationDate:false},
 {id:'current',year:2026,amount:600.67,description:'IPTU',period:'',useCalculationDate:true}
]}/>);
assert.doesNotMatch(withOtherYear,/Valor correspondente à empresa/);
console.log('IPTU: comparação visual removida; cálculo histórico, divisor, venda, centavos e financeiro preservados OK.');

const integralYear=renderToStaticMarkup(<IptuPeriodFields {...props} date="2025-08-05" annualBase={0} saleDate="2023-01-11" onItems={()=>{}} items={[{id:'saved-integral',costTypeId:'iptu',description:'IPTU',period:'2025',year:2025,amount:529.42,calculationMode:'integral',useCalculationDate:false}]}/>);
assert.match(integralYear,/IPTU \+ lixo proporcional/);
assert.match(integralYear,/319,12/);
assert.match(integralYear,/351,03/);
assert.doesNotMatch(integralYear,/Há lançamento\(s\) do exercício em modo integral/);
const toggleMarkup=integralYear.match(/<input[^>]*aria-label="Usar data de cálculo IPTU 1"[^>]*>/)?.[0];
assert.ok(toggleMarkup);assert.doesNotMatch(toggleMarkup,/disabled=""/,'IPTU anual salvo como integral pode ser alterado explicitamente');


// Taxa opcional: a mesma fonte anual produz o resultado com ou sem taxa.
const unchecked=renderToStaticMarkup(<IptuPeriodFields {...props} includeAdminFee={false} onIncludeAdminFee={()=>{}}/>);
assert.match(unchecked,/Incluir taxa administrativa no cálculo do IPTU/);
assert.match(unchecked,/Taxa não incluída/);
assert.match(unchecked,/Valor devido pelo cliente — sem taxa administrativa/);
assert.match(unchecked,/600,00/);
const checked=renderToStaticMarkup(<IptuPeriodFields {...props} includeAdminFee={true} onIncludeAdminFee={()=>{}}/>);
assert.match(checked,/660,00/);
assert.match(checked,/Taxa incluída conforme o percentual configurado/);
const withoutFee=buildFinancialSummary({...source,adminCancellationData:{...source.adminCancellationData,iptuIncludeAdminFee:false}});
assert.equal(withoutFee.provisioned,1400);
assert.equal(withoutFee.revenueGroups.some(group=>group.key==='iptu:admin'),false);
assert.equal(buildFinancialSummary({...source,adminCancellationData:{...source.adminCancellationData,iptuIncludeAdminFee:true}}).provisioned,1340);
