import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {jsPDF} from 'jspdf';
import {REPORT_MODEL_TITLES,defaultReportModel,normalizeReportModel,reportModelRGB} from '../src/utils/reportModelPreferences';
import {drawInstitutionalHeading} from '../src/utils/institutionalReport';
import {reportAutoTable} from '../src/utils/reportModelTable';
assert.equal(new Set(REPORT_MODEL_TITLES).size,9);
const title=REPORT_MODEL_TITLES[0],defaults=defaultReportModel(title);
assert.deepEqual(normalizeReportModel(null,title),defaults);
assert.deepEqual(reportModelRGB('#166534'),[22,101,52]);
const custom=normalizeReportModel({...defaults,title:'MODELO PERSONALIZADO',titleSize:99,tableFontSize:100,tablePadding:-1},title);
assert.equal(custom.titleSize,14);assert.equal(custom.tableFontSize,9);assert.equal(custom.tablePadding,.7);
assert.equal(normalizeReportModel({accent:'invalid'},title).accent,defaults.accent);
const doc=new jsPDF({orientation:'portrait',unit:'mm',format:'a4'});
const y=drawInstitutionalHeading(doc,title);
let calls=0;
reportAutoTable(doc,{startY:y,head:[['Campo','Valor']],body:[['Teste','Preservado']],didParseCell:()=>{calls++;}});
assert.ok(calls>0);
assert.ok(doc.output().includes('Preservado'));
for(const file of ['src/utils/processPdfExport.ts','src/utils/blankReportTemplate.ts','src/components/ReportsView.tsx','src/utils/financeDispatchReport.ts','src/utils/archiveReport.ts']){
 assert.ok(readFileSync(file,'utf8').includes('reportAutoTable as autoTable'),file+' must use shared model renderer');
}
assert.ok(readFileSync('src/components/BlankReportTemplateSettings.tsx','utf8').includes('saveReportModel(modelTitle,next)'));
console.log('Independent report models, original data and common PDF rendering.');
