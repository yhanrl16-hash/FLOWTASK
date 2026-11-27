import assert from 'node:assert/strict';
import {setActiveSlaWorkSchedule,calculateWorkingMsBetween,addWorkingMs,DEFAULT_SLA_WORK_SCHEDULE,setSlaSaturdayAccesses,saturdayAccessKey,hasExceptionalSaturdayBetween} from '../src/utils/slaWorkSchedule';
const H=3600000;
setActiveSlaWorkSchedule(DEFAULT_SLA_WORK_SCHEDULE);
// Segunda 10h até terça 10h: 2h antes do almoço + 5h à tarde + 2h na manhã seguinte.
assert.equal(calculateWorkingMsBetween('2026-11-16T10:00:00','2026-11-17T10:00:00'),9*H);
assert.equal(addWorkingMs('2026-11-16T10:00:00',9*H).toISOString(),'2026-11-17T10:00:00.000Z');
// Sexta 17h até segunda 9h: só uma hora na sexta e uma na segunda.
assert.equal(calculateWorkingMsBetween('2026-11-20T17:00:00','2026-11-23T09:00:00'),2*H);
assert.equal(addWorkingMs('2026-11-16T10:00:00',48*H).toISOString(),'2026-11-23T14:00:00.000Z');
// Fora do expediente, o prazo só começa no próximo período útil.
assert.equal(addWorkingMs('2026-11-16T19:00:00',H).toISOString(),'2026-11-17T09:00:00.000Z');
console.log('SLA em expediente: noites, almoço e finais de semana excluídos.');

// Acesso confirmado sábado 21/11 às 09h de Tocantins (12h UTC).
// Test runner usa UTC; o cálculo base continua com a hora civil configurada no navegador.
const access=Date.parse('2026-11-21T12:00:00Z');
assert.equal(saturdayAccessKey(new Date(access)),'2026-11-21');
assert.equal(saturdayAccessKey(new Date('2026-11-22T02:59:59Z')),'2026-11-21');
assert.equal(saturdayAccessKey(new Date('2026-11-22T03:00:00Z')),null);
setSlaSaturdayAccesses([{day:'2026-11-21',firstAccessAt:access},{day:'2026-11-21',firstAccessAt:access+H},{day:'2026-11-28',firstAccessAt:access}]);
const friday=new Date('2026-11-20T17:00:00'),monday=new Date('2026-11-23T09:00:00');
assert.equal(calculateWorkingMsBetween(friday,monday),7*H);
assert.equal(calculateWorkingMsBetween(friday,monday,DEFAULT_SLA_WORK_SCHEDULE,false),2*H);
assert.equal(hasExceptionalSaturdayBetween(friday,monday),true);
assert.equal(addWorkingMs(friday,4*H).toISOString(),'2026-11-21T16:00:00.000Z');
assert.equal(calculateWorkingMsBetween('2026-11-28T08:00:00','2026-11-28T18:00:00'),0);
assert.equal(calculateWorkingMsBetween('2026-11-21T08:00:00','2026-11-21T18:00:00',{...DEFAULT_SLA_WORK_SCHEDULE,workingDays:[1,2,3,4,5,6]}),9*H);
setSlaSaturdayAccesses([]);
assert.equal(calculateWorkingMsBetween(friday,monday),2*H);
