import {collection,getDocsFromServer} from 'firebase/firestore';
import {accessDb} from './accountAccess';
import {saveSharedProcess,advanceSharedProcesses} from './sharedProcesses';
import {planAllProcessesImport,type SpreadsheetRowPlan} from '../utils/allProcessesImport';
import {csvDuplicateKeys} from '../utils/administrativeCsv';
import type {ProcessTask,Stage} from '../types';
import type {AccountProfile} from './accessPolicy';
import type {ProcessAssigneeRules} from '../utils/processAssigneeRouting';

export type SpreadsheetImportResult={updated:number;created:number;errors:string[]};
export async function importAllProcessesSpreadsheet(source:string,selected:SpreadsheetRowPlan[],stages:Stage[],actor:AccountProfile,reason:string,rules:ProcessAssigneeRules={},users:Pick<AccountProfile,'id'|'name'|'department'|'active'>[]=[]):Promise<SpreadsheetImportResult>{
 if(actor.role!=='Administrador'||!actor.active)throw Error('Somente administradores podem reimportar processos.');
 if(!selected.length||selected.some(p=>!p.next||p.issues.length)||selected.some(p=>p.destinationId)&&!reason.trim()||new Set(selected.map(p=>p.line)).size!==selected.length)throw Error('Seleção inválida.');
 const snapshot=await getDocsFromServer(collection(accessDb,'flowtaskProcesses'));
 const existing=snapshot.docs.flatMap(d=>d.data().task?[d.data().task as ProcessTask]:[]);
 const fresh=planAllProcessesImport(source,existing,stages,actor);
 const result:SpreadsheetImportResult={updated:0,created:0,errors:[]};
 for(const reviewed of selected){
  const row=fresh.find(p=>p.line===reviewed.line);
  if(!row?.next||row.number!==reviewed.number||row.before?.id!==reviewed.before?.id||row.destinationId!==reviewed.destinationId||JSON.stringify(row.changes)!==JSON.stringify(reviewed.changes)||JSON.stringify(row.issues)!==JSON.stringify(reviewed.issues)){
   result.errors.push(reviewed.number+': dados alterados desde a prévia; revise novamente.');continue;
  }
  try{
   const next={...row.next,auditLogs:[{id:'spreadsheet-'+crypto.randomUUID(),taskId:row.next.id,processNumber:row.number,timestamp:new Date().toISOString(),user:actor.name,action:'Reimportação da planilha Todos os Processos',details:row.changes.join(' | ')},...(row.next.auditLogs||[])]};
   const saved=await saveSharedProcess(next,Boolean(row.before),actor.name,row.before,{stages,preserveNewIdentity:true,validateNewRegistration:current=>{if(csvDuplicateKeys([next],current).length)throw Error('Processo ou chave já existente; atualize a prévia.');}});
   if(!saved)throw Error('Salvamento não confirmado.');
   if(!row.before&&saved.processNumber!==row.number)result.errors.push(row.number+': criado com número '+saved.processNumber+' devido à sequência/identidade do servidor.');
   if(row.before)result.updated++;else result.created++;
   if(row.destinationId&&row.before){
    const destination=stages.find(s=>s.id===row.destinationId);
    if(!destination)throw Error('Etapa não localizada.');
    const [moved]=await advanceSharedProcesses([saved.id],destination,stages,actor,reason,rules,users,undefined,row.before.currentStageId);
    if(!moved?.ok)throw Error('Dados cadastrais salvos, mas etapa não alterada: '+(moved?.message||'não confirmada'));
   }
  }catch(e){result.errors.push(row.number+': '+(e instanceof Error?e.message:String(e)));}
 }
 return result;
}
