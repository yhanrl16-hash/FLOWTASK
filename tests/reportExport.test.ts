import assert from 'node:assert/strict';
import {exportProcessFullPDF,exportArchiveRemittancePDF} from '../src/utils/processPdfExport';
import {getExportFile,subscribeExportFile,clearExportFile,downloadExport} from '../src/utils/exportDownload';
import {getProcessChecklist} from '../src/utils/processChecklist';
import type {ProcessTask} from '../src/types';
const calls:{href:string;download:string}[]=[];
const removed:unknown[]=[];
(globalThis as any).document={body:{appendChild:()=>{}},createElement:()=>({href:'',download:'',rel:'',click(){calls.push({href:this.href,download:this.download});},remove(){removed.push(true);}})};
const partial={id:'qa',processNumber:'PROC-QA',clientName:'Cliente de teste',isArchived:true} as ProcessTask;
let notifications=0;const stop=subscribeExportFile(()=>notifications++);
for(const category of ['Distrato Unilateral','Distrato Bilateral','Acordo Jurídico'] as const){
 const task={...partial,category};assert.doesNotThrow(()=>getProcessChecklist(task));
 exportProcessFullPDF(task);const file=getExportFile()!;assert.equal(file.type,'application/pdf');const blob=await fetch(file.url).then(r=>r.blob());assert.ok(blob.size>1000);assert.equal((await blob.text()).slice(0,5),'%PDF-');
}
exportArchiveRemittancePDF([{...partial,category:'Distrato Bilateral'}]);assert.match(getExportFile()!.name,/Guia_Remessa/);
assert.equal(calls.length,4);assert.equal(removed.length,4);assert.equal(notifications,4);
downloadExport(new Blob(['a;b\n1;2'],{type:'text/csv;charset=utf-8;'}),'relatorio.csv');assert.equal(await fetch(getExportFile()!.url).then(r=>r.text()),'a;b\n1;2');
const file=getExportFile();assert.ok(file?.url);clearExportFile();assert.equal(getExportFile(),null);stop();
console.log('Exportação real: PDF dos três tipos sem documentos/aprovações, remessa, Blob PDF válido, link persistente, CSV e limpeza: OK.');
