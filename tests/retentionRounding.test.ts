import assert from 'node:assert/strict';
import {evaluateOfficialFormula} from '../src/services/officialFormulaSettings';

const retention = (totalPaid:number,retentionFraction:number)=>
  evaluateOfficialFormula('retention',{totalPaid,retentionFraction});

assert.equal(retention(3734.43,0.5),1867.22);
assert.equal(retention(2.01,0.5),1.01);
assert.equal(retention(3734.43,0.49999866),1867.21);
assert.equal(retention(3734.42,0.5),1867.21);
assert.equal(evaluateOfficialFormula('balance',{totalPaid:3734.43,retention:1867.22,debt:1603.96}),263.25);
