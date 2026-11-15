import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const css=readFileSync('src/index.css','utf8');
const list=readFileSync('src/components/ProcessListView.tsx','utf8');
assert.match(list,/className="ft-process-table/);
const rule=css.slice(css.indexOf('PROCESS-TABLE-GLASSY-CONTRAST'));
assert.ok(rule.startsWith('PROCESS-TABLE-GLASSY-CONTRAST'));
for(const c of ['div.text-slate-900','div.text-slate-800','div.text-slate-700','div.text-slate-600','strong.text-slate-600','div.text-indigo-700']){
 assert.ok(rule.includes(c),'Missing formerly illegible class '+c);
}
assert.ok(rule.includes('-webkit-text-fill-color:#edf5ff !important;'));
assert.ok(rule.includes('tbody tr:nth-child(even)'));
assert.ok(rule.includes('tbody tr:hover'));
assert.ok(rule.includes('button.text-indigo-600'));
assert.doesNotMatch(rule,/tbody td span\s*\{/,'Do not overwrite badges with semantic color');
assert.match(list,/sla\.isOverdue[\s\S]*?'bg-rose-100 text-rose-700/,'Keep overdue badge semantics');
console.log('Contraste da lista: nomes, datas, identificadores e status preservados.');
