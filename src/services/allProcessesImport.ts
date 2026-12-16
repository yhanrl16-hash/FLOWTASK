import {collection,doc,getDocsFromServer,runTransaction,FieldPath} from 'firebase/firestore';
import {accessDb} from './accountAccess';
import {saveSharedProcess} from './sharedProcesses';
import {planAllProcessesImport,updateExisting,assertSpreadsheetFillOnly,type SpreadsheetRowPlan} from '../utils/allProcessesImport';
import {csvDuplicateKeys} from '../utils/administrativeCsv';
import type {ProcessTask,Stage} from '../types';
import type {AccountProfile} from './accessPolicy';
import type {ProcessAssigneeRules} from '../utils/processAssigneeRouting';

// FieldPaths preserve literal keys with dots and avoid rewriting unrelated maps.
function changedSpreadsheetFields(before:unknown,after:unknown,path:string[]=['task']):unknown[]{
 if(Object.is(before,after))return [];
 const map=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype;
 if(map(before)&&map(after))return Object.keys(after).flatMap(key=>changedSpreadsheetFields(before[key],after[key],[...path,key]));
 if(JSON.stringify(before)===JSON.stringify(after))return [];
 return [new FieldPath(...path),after];
}
export type SpreadsheetImportResult={updated:number;created:number;errors:string[]};
export async function importAllProcessesSpreadsheet(source:string,selected:SpreadsheetRowPlan[],stages:Stage[],actor:AccountProfile,_reason:string,_rules:ProcessAssigneeRules={},_users:Pick<AccountProfile,'id'|'name'|'department'|'active'>[]=[]):Promise<SpreadsheetImportResult>{
 if(actor.role!=='Administrador'||!actor.active)throw Error('Somente administradores podem reimportar processos.');
 if(!selected.length||selected.some(p=>!p.next||p.issues.length)||selected.some(p=>p.destinationId)||new Set(selected.map(p=>p.line)).size!==selected.length)throw Error('Seleção inválida.');
 const snapshot=await getDocsFromServer(collection(accessDb,'flowtaskProcesses'));
 const existing=snapshot.docs.flatMap(d=>d.data().task?[d.data().task as ProcessTask]:[]);
 const fresh=planAllProcessesImport(source,existing,stages,actor);
 const result:SpreadsheetImportResult={updated:0,created:0,errors:[]};
 for(const reviewed of selected){
  const row=fresh.find(p=>p.line===reviewed.line);
  if(!row?.next||row.number!==reviewed.number||row.before?.id!==reviewed.before?.id||row.destinationId!==reviewed.destinationId||JSON.stringify(row.changes)!==JSON.stringify(reviewed.changes)||JSON.stringify(row.issues)!==JSON.stringify(reviewed.issues)||JSON.stringify(row.preserved||[])!==JSON.stringify(reviewed.preserved||[])){
   result.errors.push(reviewed.number+': dados alterados desde a prévia; revise novamente.');continue;
  }
  try{
   if(row.before){
    // Read the latest document inside the transaction and fill only the reviewed
    // fields. Do not run the general save pipeline (financial sync, payments,
    // approval, stage, archive or generated keys) for spreadsheet complements.
    const ref=doc(accessDb,'flowtaskProcesses',row.before.id);
    const cells=row.sourceCells;
    if(!cells)throw Error('Colunas de origem não identificadas.');
    await runTransaction(accessDb,async tx=>{
     const latest=await tx.get(ref);
     if(!latest.exists())throw Error('Processo excluído desde a prévia.');
     const current=latest.data().task as ProcessTask;
     if(current.id!==row.before!.id||current.processNumber!==row.before!.processNumber)throw Error('Identidade alterada desde a prévia.');
     const changes:string[]=[],preserved:string[]=[];
     const next=updateExisting(current,cells,stages,new Date(),changes,preserved);
     if(JSON.stringify(changes)!==JSON.stringify(row.changes)||JSON.stringify(preserved)!==JSON.stringify(row.preserved||[]))throw Error('Dados alterados desde a prévia; nenhuma informação substituída.');
     assertSpreadsheetFillOnly(current,next);
     const stamp=new Date().toISOString();
     const audit={id:'spreadsheet-'+crypto.randomUUID(),taskId:current.id,processNumber:current.processNumber,timestamp:stamp,user:actor.name,action:'Complemento pela planilha Todos os Processos',details:changes.join(' | ')};
     // Latest document, unchanged values and nested maps retained, only missing
     // source fields and the mandatory audit event are added.
     const patch=changedSpreadsheetFields(current,next);
     if(!patch.length)throw Error('Nenhum complemento novo encontrado.');
     tx.update(ref,new FieldPath('task','auditLogs'),[...(current.auditLogs||[]),audit],new FieldPath('updatedAt'),stamp,...patch);
    });
    result.updated++;
   }else{
    const next={...row.next,auditLogs:[{id:'spreadsheet-'+crypto.randomUUID(),taskId:row.next.id,processNumber:row.number,timestamp:new Date().toISOString(),user:actor.name,action:'Importação da planilha Todos os Processos',details:row.changes.join(' | ')},...(row.next.auditLogs||[])]};
    const saved=await saveSharedProcess(next,false,actor.name,undefined,{stages,preserveNewIdentity:true,validateNewRegistration:current=>{if(csvDuplicateKeys([next],current).length)throw Error('Processo ou chave já existente; atualize a prévia.');}});
    if(!saved)throw Error('Salvamento não confirmado.');
    result.created++;
    if(saved.processNumber!==row.number)result.errors.push(row.number+': criado com número '+saved.processNumber+' devido à sequência/identidade do servidor.');
   }
  }catch(e){result.errors.push(row.number+': '+(e instanceof Error?e.message:String(e)));}
 }
 return result;
}
