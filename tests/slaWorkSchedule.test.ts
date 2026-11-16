import assert from 'node:assert/strict';
import {setActiveSlaWorkSchedule,calculateWorkingMsBetween,addWorkingMs,DEFAULT_SLA_WORK_SCHEDULE} from '../src/utils/slaWorkSchedule';
const H=3600000;
setActiveSlaWorkSchedule(DEFAULT_SLA_WORK_SCHEDULE);
// Segunda 10h até terça 10h: 2h antes do almoço + 5h à tarde + 2h na manhã seguinte.
assert.equal(calculateWorkingMsBetween('2026-11-16T10:00:00','2026-11-17T10:00:00'),9*H);
assert.equal(addWorkingMs('2026-11-16T10:00:00',9*H).toISOString(),'2026-11-17T10:00:00.000Z');
// Sexta 17h até segunda 9h: só uma hora na sexta e uma na segunda.
assert.equal(calculateWorkingMsBetween('2026-11-20T17:00:00','2026-11-23T09:00:00'),2*H);
assert.equal(addWorkingMs('2026-11-16T10:00:00',48*H).toISOString(),'2026-11-23T12:00:00.000Z');
// Fora do expediente, o prazo só começa no próximo período útil.
assert.equal(addWorkingMs('2026-11-16T19:00:00',H).toISOString(),'2026-11-17T09:00:00.000Z');
console.log('SLA em expediente: noites, almoço e finais de semana excluídos.');
