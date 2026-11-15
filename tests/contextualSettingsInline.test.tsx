import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {contextualSettingsForView} from '../src/utils/contextualSettings';
import {visibleParameterSections} from '../src/components/ConfigurationParametersView';

const app=readFileSync('src/App.tsx','utf8');
const drawer=readFileSync('src/components/ContextualSettingsDrawer.tsx','utf8');
const header=readFileSync('src/components/NavigationPageHeader.tsx','utf8');

const callback=app.split('onOpenSettings={(section)=>{')[1]?.split('}}/>')[0];
assert.ok(callback,'Each tab must open its own settings');
assert.match(callback,/setParameterSection\(section\)/,'Gear opens corresponding existing editor');
assert.match(callback,/setInlineSettingsOpen\(true\)/,'Gear must open editor in place');
assert.doesNotMatch(callback,/setCurrentView\(|setSelectedTask\(|setCustomFilter\(/,
 'Gear must never navigate away, close current process or reset current filters');
assert.match(app,/inlineSettingsOpen && !\(\['advanced_settings'/,'Contextual panel stays out of full settings view');
assert.match(app,/<ContextualSettingsDrawer[\s\S]*?renderSettingsEditors\(true\)/,
 'Open existing editors directly in the drawer');
assert.match(app, /!inline && settingsTab==='parameters' && <ConfigurationParametersView/,
 'Contextual view skips the central list of shortcuts and shows the actual settings');
assert.equal((app.match(/<SystemPreferencesView /g)||[]).length,1,'Only one canonical preferences editor');
assert.equal((app.match(/<LayoutThemeSettings /g)||[]).length,1,'Only one canonical appearance editor');
assert.equal((app.match(/<AdvancedSettingsView /g)||[]).length,1,'Only one canonical advanced editor');
assert.match(drawer,/createPortal/,'Drawer must escape the main content stacking context');
assert.match(drawer,/role="dialog" aria-modal="true"/,'Drawer must identify itself as modal');
assert.match(drawer,/previous\?\.focus\(\)/,'Return keyboard focus to gear when closed');
assert.match(drawer,/Escape/,'Escape must close settings');
assert.match(header,/visibleParameterSections\(isAdmin\)/,'Admin-only settings stay hidden in context menu');
for(const view of ['dashboard','all_tasks','payments','simulation','calendar','flowcharts'] as const){
 const sections=contextualSettingsForView(view);
 assert.ok(sections.length>0&&sections.every(section=>visibleParameterSections(true).some(item=>item.id===section)),
  'No category should route to a missing editor: '+view);
}
console.log('Engrenagem contextual exibe editores originais sem navegação, duplicação ou perda de foco.');
