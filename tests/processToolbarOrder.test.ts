import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DEFAULT_TOOL_ORDER,DEFAULT_TAB_ORDER,normalizeProcessToolbar,moveToolbarItem,splitToolbar} from '../src/utils/processToolbarOrder';
assert.deepEqual(normalizeProcessToolbar(null),{tools:DEFAULT_TOOL_ORDER,tabs:DEFAULT_TAB_ORDER});
const saved=normalizeProcessToolbar({tools:['close','close','unknown','identity'],tabs:['pagamento','resumo']});
assert.deepEqual(saved.tools.slice(0,2),['close','identity']);
assert.equal(saved.tools.length,DEFAULT_TOOL_ORDER.length);
assert.deepEqual(saved.tabs.slice(0,2),['pagamento','resumo']);
assert.deepEqual(moveToolbarItem(['a','b','c'],'b',-1),['b','a','c']);
assert.deepEqual(moveToolbarItem(['a','b','c'],'a',-1),['a','b','c']);
for(let count=0;count<=10;count++){const items=DEFAULT_TOOL_ORDER.slice(0,count);const [left,right]=splitToolbar(items);assert.ok(Math.abs(left.length-right.length)<=1);assert.deepEqual([...left,...right],items);}
const source=readFileSync('src/components/ProcessDetailModal.tsx','utf8');
assert.ok(source.includes('splitToolbar(toolbarOrder.tools.filter')&&source.includes('toolbarOrder.tabs.indexOf')&&source.includes('saveProcessToolbar(currentUser.id,order)'));
assert.ok(source.includes('Restaurar ordem padrão')&&source.includes('role="tablist"'));
console.log('Process toolbar: balanced visible controls, normalized per-user order and reset.');
