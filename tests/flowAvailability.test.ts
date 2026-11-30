import assert from 'node:assert/strict';
import {flowAvailability,flowSyncChecks,saturdayAccessFailure,type FlowSyncState} from '../src/utils/flowAvailability';
const ok:FlowSyncState={processesReady:true,processError:'',stagesReady:true,stageError:'',pendingWrites:0,scheduleReady:true,scheduleError:'',saturdayReady:true,saturdayError:''};
assert.deepEqual(flowAvailability(ok),{dataReady:true,clockReady:true,slaReady:true});
for(const change of [{scheduleReady:false},{scheduleError:'permission-denied'},{saturdayReady:false},{saturdayError:'permission-denied'}]){
 assert.deepEqual(flowAvailability({...ok,...change}),{dataReady:true,clockReady:false,slaReady:false});
}
for(const change of [{processesReady:false},{processError:'conflict'},{stagesReady:false},{stageError:'permission-denied'},{pendingWrites:1}]){
 assert.equal(flowAvailability({...ok,...change}).dataReady,false);
 assert.equal(flowAvailability({...ok,...change}).slaReady,false);
}
const checks=flowSyncChecks({...ok,saturdayError:'permission-denied',pendingWrites:2});
assert.equal(checks.find(row=>row.label==='Acessos de sábado')?.status,'Falha');
assert.match(checks.find(row=>row.label==='Gravações')?.detail||'',/2 processo/);
console.log('Disponibilidade independente de expediente e base confirmada.');

assert.match(saturdayAccessFailure({code:'permission-denied',message:'Missing or insufficient permissions.'}),/flowtaskSlaSaturdayAccesses/);
assert.match(saturdayAccessFailure({code:'permission-denied'},'register'),/o registro/);
assert.match(saturdayAccessFailure(new Error('Missing or insufficient permissions.')),/Reconectar não concede permissões/);
assert.match(saturdayAccessFailure(new Error('offline')),/offline/);
