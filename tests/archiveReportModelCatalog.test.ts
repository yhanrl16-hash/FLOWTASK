import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {REPORT_MODEL_GROUPS,REPORT_MODEL_TITLES,ARCHIVE_REPORT_MODEL_TITLES,FINANCE_REPORT_MODEL_TITLES} from '../src/utils/reportModelPreferences';
assert.deepEqual(REPORT_MODEL_GROUPS.flatMap(g=>[...g.titles]),[...REPORT_MODEL_TITLES]);
for(const [path,titles] of [['src/utils/archiveReport.ts',ARCHIVE_REPORT_MODEL_TITLES],['src/utils/financeDispatchReport.ts',FINANCE_REPORT_MODEL_TITLES]] as const){
 const source=readFileSync(path,'utf8');
 for(const title of titles)assert.ok(source.includes(title),'Missing canonical PDF model '+title);
 assert.ok(source.includes('drawInstitutionalHeading(doc,title'));
}
const app=readFileSync('src/App.tsx','utf8');
assert.ok(app.includes('initialGroup={dispatchDestination} modelsOnly'));
assert.ok(app.includes("effectiveSettingsTab === 'report_templates' && <BlankReportTemplateSettings"));
console.log('Archive and Finance models are available from central settings and the Archive page.');
