import assert from 'node:assert/strict';
import {FLOWCOMMAND_PANELS,flowCommandOwnership,duplicateMetricOwners,flowCommandRisks,inspectFlowCommandLayout,flowCommandMovements} from '../src/utils/flowCommandModel';
assert.equal(Object.keys(FLOWCOMMAND_PANELS).length,13);
assert.deepEqual(duplicateMetricOwners(flowCommandOwnership()),[]);
assert.deepEqual(FLOWCOMMAND_PANELS['ops-approval-forwardings'],['history.approvalForwarded.daily']);
assert.deepEqual(duplicateMetricOwners([{panel:'a',key:'stage.active'},{panel:'b',key:'stage.active'}]),[{key:'stage.active',panels:['a','b']}]);
const risks=flowCommandRisks([
 {taskId:'a',kind:'sla',level:'critical',detail:'Prazo'},
 {taskId:'a',kind:'inspection',level:'critical',detail:'Vistoria'},
 {taskId:'a',kind:'inspection',level:'critical',detail:'Vistoria'},
 {taskId:'a',kind:'pending',level:'high',detail:'Pendência'},
 {taskId:'a',kind:'payment',level:'high',detail:'Pagamento'},
 {taskId:'b',kind:'duplicate',level:'moderate',detail:'Outra categoria'}
],new Set(['a']));
assert.equal(risks.attention.length,1);
assert.deepEqual(risks.attention[0].risks.map(r=>r.kind),['inspection','pending']);
assert.deepEqual(risks.paymentIds,['a']);
const a={id:'a',x:0,y:0,width:100,height:60,scrollHeight:60,clientHeight:60};
const b={...a,id:'b',y:66};
assert.deepEqual(inspectFlowCommandLayout([a,b]).verticalGaps,[]);
assert.deepEqual(inspectFlowCommandLayout([a,{...b,y:100}]).verticalGaps,[{above:'a',below:'b',pixels:40}]);
assert.deepEqual(inspectFlowCommandLayout([a,{...b,y:55}]).overlaps,[{first:'a',second:'b'}]);
assert.deepEqual(inspectFlowCommandLayout([{...a,scrollHeight:100}]).scrolling,['a']);
console.log('FlowCommand: unique metric owners, disjoint risk groups, geometry and scroll audit.');

assert.equal(flowCommandMovements([],new Date(2026,11,8)).length,35);
assert.equal(flowCommandMovements([],new Date(2026,11,8),'2024-02').length,29);
assert.equal(flowCommandMovements([],new Date(2026,11,8),'2026-02').length,28);
