import assert from 'node:assert/strict';
import {calculationDateFromDays as date,optionalIptuPeriod as calc} from '../src/utils/administrativeCharges';
assert.equal(date(2026,1),'2026-01-01');assert.equal(date(2026,280),'2026-10-07');assert.equal(date(2026,365),'2026-12-31');assert.equal(date(2024,60),'2024-02-29');assert.equal(date(2024,366),'2024-12-31');
for(const year of [2024,2026]){const limit=year===2024?366:365;for(let days=1;days<=limit;days++){assert.equal(calc(date(year,days)).daysElapsed,days);}for(const bad of [0,-1,1.5,limit+1,NaN,Infinity])assert.throws(()=>date(year,bad));}
assert.throws(()=>date(0,1));console.log('Dias ↔ data: contagem inclusiva, exemplo de 280 dias, ano bissexto, limites e todos os dias de dois exercícios: OK.');
