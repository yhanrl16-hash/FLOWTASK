import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DAILY_EXPORT_NAME,dailyExportDueDay,isDailyExportDue,localExportDay,replaceDailyExportFile,type ExportFolder} from '../src/utils/dailySpreadsheetExport.ts';
import {buildProcessXlsx} from '../src/utils/processXlsx.ts';

const before=new Date('2026-12-18T20:59:00Z');
const closing=new Date('2026-12-18T21:00:00Z');
assert.equal(localExportDay(closing),'2026-12-18');
assert.equal(dailyExportDueDay(before,'18:00'),'2026-12-17');
assert.equal(dailyExportDueDay(closing,'18:00'),'2026-12-18');
assert.equal(dailyExportDueDay(new Date('2026-12-19T10:00:00Z'),'18:00'),'2026-12-18');
assert.equal(dailyExportDueDay(new Date('2026-12-19T03:00:00Z'),'24:00'),'2026-12-18');
assert.equal(dailyExportDueDay(closing,'25:00'),null);
assert.equal(isDailyExportDue(before,'18:00','2026-12-18'),false);
assert.equal(isDailyExportDue(closing,'18:00','2026-12-18'),true);
assert.equal(isDailyExportDue(closing,'18:00','2026-12-18','2026-12-18'),false);
assert.equal(isDailyExportDue(new Date('2026-12-19T21:00:00Z'),'18:00','2026-12-18','2026-12-18'),true);
assert.equal(isDailyExportDue(new Date('2026-12-19T10:00:00Z'),'18:00','2026-12-18','2026-12-17'),true);
assert.equal(isDailyExportDue(new Date('2026-12-19T10:00:00Z'),'18:00','2026-12-19'),false);
let content='original',name='',opened=0,aborted=0,fail=false,allowed=true;
const folder={async getFileHandle(file:string,options?:FileSystemGetFileOptions){
 name=file;assert.equal(options?.create,true);opened++;
 return {async createWritable(options?:FileSystemCreateWritableOptions){
  assert.equal(options?.keepExistingData,false);let pending='';
  return {async write(blob:Blob){pending=await blob.text();if(fail)throw Error('write failed');},
   async close(){content=pending;},async abort(){aborted++;}};
 }};
}} as unknown as Pick<ExportFolder,'getFileHandle'>;
await replaceDailyExportFile(folder,new Blob(['primeira']),()=>allowed);
assert.equal(content,'primeira');assert.equal(name,DAILY_EXPORT_NAME);
await replaceDailyExportFile(folder,new Blob(['segunda']),()=>allowed);
assert.equal(content,'segunda');assert.equal(opened,2);assert.equal(name,DAILY_EXPORT_NAME);
fail=true;
await assert.rejects(replaceDailyExportFile(folder,new Blob(['incompleta']),()=>allowed));
assert.equal(content,'segunda');assert.equal(aborted,1);
allowed=false;
await assert.rejects(replaceDailyExportFile(folder,new Blob(['negada']),()=>allowed));
assert.equal(opened,3);assert.equal(content,'segunda');
allowed=true;
await assert.rejects(replaceDailyExportFile(folder,new Blob([]),()=>allowed));
// Se a sessão for perdida durante a gravação, o arquivo não deve ser substituído.
fail=false;let validations=0;
await assert.rejects(replaceDailyExportFile(folder,new Blob(['não confirmar']),()=>++validations<4));
assert.equal(content,'segunda');assert.equal(aborted,2);
const app=readFileSync('src/App.tsx','utf8');
const list=readFileSync('src/components/ProcessListView.tsx','utf8');
const hook=readFileSync('src/hooks/useDailySpreadsheetExport.ts','utf8');
assert.match(app,/useDailySpreadsheetExport\(\{[\s\S]*?tasks:confirmedBackupTasks,stages/);
assert.match(app,/authorized:currentUser.active&&currentUser.role==='Administrador'/);
assert.match(app,/dailySpreadsheetExportPanel=\{currentUser.active&&currentUser.role==='Administrador'/);
assert.match(list,/buildAllProcessesSpreadsheet\(tasks,stages,now,exportHeaderOrder\)/);
assert.match(hook,/buildAllProcessesSpreadsheet\(fresh.tasks!,fresh.stages,stamp,loadExportHeaderOrder\(\)\)/);
assert.match(list,/buildProcessXlsx\(result.headers,result.rows,buildProcessCategorySheets\(/);
assert.match(hook,/buildProcessXlsx\(rows.headers,rows.rows,buildProcessCategorySheets\(/);
assert.match(hook,/navigator.locks.request/);
const xlsx=buildProcessXlsx(['VENDA'],[['000123']]);
assert.deepEqual([...xlsx.slice(0,4)],[80,75,3,4]);
console.log('Exportação diária: horário, virada de dia, recuperação, substituição, proteção de arquivo e XLSX aprovados.');
