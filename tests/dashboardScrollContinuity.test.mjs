import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const css=readFileSync('src/components/OperationsCenter.css','utf8');
const app=readFileSync('src/App.tsx','utf8');
const rule=(selector)=>css.slice(css.indexOf(selector),css.indexOf('}',css.indexOf(selector))+1);
for(const selector of [
 '.ft-operations-center :is(.ops-card,.ft-glass-card,.ft-glass-welcome-chart,.ft-theme-panel){max-height:',
 '.ft-operations-center .ops-integrated-group[aria-label="Relatórios"]>div:not([hidden])',
 '.ft-flowcommand .fc-scroll{max-height:'
]){
 const style=rule(selector);
 assert.ok(style.includes('overflow:auto')&&style.includes('max-height:'),selector+' preserves internal scrolling');
 assert.ok(style.includes('overscroll-behavior-y:auto'),selector+' hands vertical gestures to parent');
}
assert.ok(rule('.ft-flowcommand .fc-scroll{max-height:').includes('overscroll-behavior-x:contain'));
assert.ok(rule('.ft-dashboard-detail-dialog .ft-detail-scroll').includes('overscroll-behavior:contain'),'Modal scroll stays isolated');
const performance=css.slice(css.indexOf('/* DASHBOARD-SCROLL-CONTINUITY'));
assert.match(performance,/main\.ft-unified-dashboard \.ft-operations-center/);
assert.ok(performance.includes('backdrop-filter:none!important')&&performance.includes('-webkit-backdrop-filter:none!important'));
assert.doesNotMatch(performance,/background:|opacity:|animation:|visibility:/);
assert.ok(app.includes('Ambient globe is outside the scrolling and filtered main element'));
console.log('Dashboard: bounded scroll with vertical chaining, scoped paint optimization and persistent globe.');
