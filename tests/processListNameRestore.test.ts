import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {transformSync} from 'esbuild';
import {standardTaskName,allocateProcessIdentities,officialProcessNumber,sequenceMaximum} from '../src/utils/processIdentity';
import type {ProcessTask} from '../src/types';

const task={
 id:'p-1',processNumber:'PROC-2026-0113',taskName:'Nome manual',
 clientId:'224745',clientName:'ITAMAR VAZ CARDOSO NETO',enterprise:'PG2',
 companySpe:'PG2 EMPREENDIMENTOS IMOBILIARIOS LTDA',loteamento:'Loteamento de teste',quadra:'10',lote:'44',
 customFields:{Venda:'2335'},auditLogs:[],comments:[{id:'c1',text:'Histórico'}],
 adminCancellationData:{iptuPendingAmount:123.45},history:[],currentStageId:'conferencia'
} as unknown as ProcessTask;
const rows=new Map<string,{task:ProcessTask;updatedAt?:string}>([['flowtaskProcesses/p-1',{task}]]);
let interrupt=false;
const fire={
 collection:(_db:unknown,path:string)=>({path}),
 doc:(ref:{path:string},id:string)=>({path:ref.path+'/'+id}),
 getDocsFromServer:async()=>({docs:[]}),
 runTransaction:async(_db:unknown,fn:Function)=>{
  const staged:Array<{ref:{path:string};values:Record<string,unknown>}>=[];
  const result=await fn({
   get:async(ref:{path:string})=>{const row=rows.get(ref.path);return {exists:()=>Boolean(row),data:()=>row};},
   update:(ref:{path:string},values:Record<string,unknown>)=>staged.push({ref,values})
  });
  if(interrupt)throw Error('Permissão negada');
  for(const {ref,values} of staged){
   const row=rows.get(ref.path)!;
   const next=structuredClone(row);
   for(const [key,value] of Object.entries(values)){
    if(key==='task.taskName')next.task.taskName=value as string;
    else if(key==='task.auditLogs')next.task.auditLogs=value as ProcessTask['auditLogs'];
    else if(key==='updatedAt')next.updatedAt=value as string;
    else throw Error('Campo inesperado na transação: '+key);
   }
   rows.set(ref.path,next);
  }
  return result;
 }
};
const exports={exports:{} as {restoreStandardTaskNames:(rows:readonly {id:string;name:string;processNumber:string}[],actor:{name:string;role:string})=>Promise<number>}};
const require=(id:string)=>id==='firebase/firestore'?fire:
 id==='./accessPolicy'?{canEditProcess:()=>true}:
 id==='./accountAccess'?{accessDb:{}}:
 id==='../utils/processIdentity'?{standardTaskName,allocateProcessIdentities,officialProcessNumber,sequenceMaximum}:
 (()=>{throw Error(id)})();
new Function('module','exports','require',transformSync(readFileSync('src/services/processIdentity.ts','utf8'),{loader:'ts',format:'cjs'}).code)(exports,exports.exports,require);
const restore=exports.exports.restoreStandardTaskNames;
const admin={role:'Administrador',name:'Operador'};
const expected=[{id:task.id,name:task.taskName,processNumber:task.processNumber}];
assert.equal(await restore(expected,admin),1);
const updated=rows.get('flowtaskProcesses/p-1')!.task;
assert.equal(updated.taskName,standardTaskName(task));
assert.match(updated.taskName,/LOTEAMENTO DE TESTE$/);
assert.equal(updated.processNumber,task.processNumber,'Número permanece o mesmo');
assert.deepEqual(updated.customFields,task.customFields,'Venda permanece a mesma');
assert.deepEqual(updated.comments,task.comments,'Comentários permanecem intocados');
assert.deepEqual(updated.history,task.history,'Histórico preservado');
assert.deepEqual(updated.adminCancellationData,task.adminCancellationData,'Valores financeiros não são modificados');
assert.equal(updated.auditLogs.length,1,'Auditoria registra alteração do nome');
assert.equal(updated.auditLogs[0].user,'Operador');
assert.equal(await restore([{...expected[0],name:updated.taskName}],admin),0,'Operação é idempotente');
await assert.rejects(()=>restore(expected,admin),/outra sessão/,'Não sobrescrever nome alterado após prévia');
await assert.rejects(()=>restore(expected,{role:'Visualização',name:'Outra conta'}),/administradores/);
await assert.rejects(()=>restore([expected[0],expected[0]],admin),/repetidos/);
interrupt=true;
const old=structuredClone(rows.get('flowtaskProcesses/p-1'));
await assert.rejects(()=>restore([{...expected[0],name:updated.taskName,processNumber:updated.processNumber.replace('0113','0220')}],admin),/alterado/);
assert.deepEqual(rows.get('flowtaskProcesses/p-1'),old);

const app=readFileSync('src/App.tsx','utf8');
const list=readFileSync('src/components/ProcessListView.tsx','utf8');
assert.ok(app.includes('restoreStandardTaskNames(rows,currentUser)'), 'A tela chama somente a função de nomes');
const restoreHandler=app.slice(app.indexOf('onRestoreNamesAll='),app.indexOf('onStandardizeProcesses='));
assert.ok(restoreHandler.includes('restoreStandardTaskNames(rows,currentUser)'), 'O botão de restaurar nomes usa somente a rotina de nomes');
assert.ok(!restoreHandler.includes('standardizeExistingProcesses'), 'Restaurar nomes não pode renumerar processos');
assert.ok(list.includes('aria-label="Configurações dos processos"'),'Engrenagem acessível na lista');
assert.ok(list.includes('Conferir nomes antes de restaurar'),'Prévia obrigatória');
assert.ok(list.includes('incluindo nomes manuais?'),'Confirmação explícita para nomes manuais');
assert.ok(list.includes('setWidths(defaultTableWidths())'),'Reusar configuração de colunas');
console.log('Restauração de nomes: alteração isolada, preservação financeira, auditoria, idempotência e conflito protegidos.');
