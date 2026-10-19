import assert from 'node:assert/strict';
import {editIptuYear as edit} from '../src/utils/editIptuYear';
import {optionalIptuPeriod as calc} from '../src/utils/administrativeCharges';
let rows=edit([],2025,732.9,2026,691.92);assert.equal(rows.length,2);assert.equal(rows[0].amount,691.92);assert.equal(rows[0].useCalculationDate,true);assert.equal(rows[1].year,2025);assert.equal(rows[1].calculationMode,'integral');
const id=rows[1].id;rows=edit(rows,2025,100,2026,0,id);assert.equal(rows.length,2);assert.equal(rows[1].year,2025);assert.equal(rows[1].amount,100);
rows=edit(rows,2024,713.93,2026);assert.equal(rows.length,3);const loaded=JSON.parse(JSON.stringify(rows));assert.equal(calc('2026-10-07',0,10,'',loaded).proportionalAmount,1352.09);
rows=edit(rows,2025,0,2026,0,id);assert.equal(rows[1].amount,0);assert.throws(()=>edit(rows,2025,-1,2026));console.log('Extratos: inclusão por exercício, ano preservado, base legada, edição sem duplicação, persistência e recálculo: OK.');
