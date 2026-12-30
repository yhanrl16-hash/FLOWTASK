import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import assert from 'node:assert/strict';
import {pendingJudicial} from '../src/utils/judicialAlerts';
import {alertError,JudicialAlertSettings} from '../src/components/JudicialAlertSettings';
import type {ProcessTask} from '../src/types';
const base={category:'Acordo Jurídico',processNumber:'FT-1',currentStageId:'stage-2',
  agreementData:{netAmountToReceive:200,installmentsCount:2,firstDueDate:'2027-01-09',agreementReferenceType:'ACORDO JUDICIAL'}};
const check=(patch:object={})=>pendingJudicial({...base,...patch} as unknown as ProcessTask,undefined,new Date('2026-12-31T02:50:00Z'));
assert.match(renderToStaticMarkup(<JudicialAlertSettings/>),/Configurar alertas por e-mail/);
assert.equal(check()[0].days,10);
assert.equal(check()[0].approved,false);
assert.equal(check({approvalEffectiveRegistration:{approvedAt:'2026-12-20T12:00:00Z'}})[0].approved,true);
for(const patch of [{isArchived:true},{currentStageId:'stage-12'},{currentStageId:'stage-11'},{category:'Distrato Bilateral'},
 {agreementData:{...base.agreementData,agreementReferenceType:'ACORDO EXTRAJUDICIAL'}}])assert.equal(check(patch).length,0);
const entry={sourceId:'applicant:1',status:'programado',processNumber:'   ',plannedDate:'2027-01-06'};
assert.equal(check({paymentEntries:[entry]})[0].days,7);
for(const patch of [{processNumber:'PG-1'},{status:'pago'},{status:'cancelado'}]){
 assert.deepEqual(check({paymentEntries:[{...entry,...patch}]}).map(r=>r.id),['applicant:2']);
}
assert.equal(check({paymentProcessNumber:'PG-1',paymentDate:'2027-01-09'})[0].id,'applicant:2');
assert.equal(check({agreementData:{...base.agreementData,installmentsCount:1},paymentProcessNumber:'PG-1'}).length,0);
assert.equal(check({agreementData:{...base.agreementData,lawyerFeesAmount:30,lawyerInstallmentsCount:1,lawyerFirstDueDate:'2027-01-09'},paymentEntries:[{...entry,processNumber:'PG-2'}]})[1].id,'lawyer:1');

assert.match(alertError({code:'functions/not-found'}),/manageJudicialAlerts/);
assert.match(alertError({code:'functions/internal'}),/publicação/);
assert.match(alertError({code:'functions/permission-denied'}),/administrador/);
assert.match(alertError({code:'functions/unauthenticated'}),/verificado/);
