import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {refundCostAlert} from '../src/utils/refundCostAlert';
import {FinancialSummary} from '../src/components/FinancialSummary';

const costs=(base:number,items:Array<{label:string;amount:number}>)=>refundCostAlert({base,chargeItems:items});
assert.deepEqual(costs(100,[{label:'Custas de cartório e demais custas',amount:100}]),{show:false,refund:100,costs:100,difference:0},'Igualdade não gera alerta');
assert.equal(costs(100.00,[{label:'Custas de cartório e demais custas',amount:100.01}]).difference,0.01,'Compara centavos');
assert.equal(costs(100,[{label:'IPTU calculado com taxa administrativa',amount:150}]).show,false,'IPTU em aberto não é confundido com custas');
assert.equal(costs(100,[{label:'Custas de IPTU',amount:75},{label:'Custas de cartório e demais custas',amount:50}]).show,true);
assert.equal(costs(0,[{label:'Taxa de vistoria',amount:5}]).show,true,'Devolução zero inferior à custa lançada');
assert.equal(costs(100,[]).show,false,'Não alertar sem custas');

const source={category:'Distrato Bilateral' as const,distratoData:{paidPrincipalAmount:100,retentionPercentage:0,totalToReceive:100},adminCancellationData:{cartorioCostsAmount:130}};
const html=renderToStaticMarkup(<FinancialSummary source={source}/>);
assert.ok(html.includes('valor total a restituir inferior às custas lançadas'),'Alerta acessível no resumo');
assert.ok(html.includes('role="alert"'));
console.log('Alertas de custas versus restituição, valores em centavos e interface: OK.');
