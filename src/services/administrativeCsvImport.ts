import {validateImportedProcesses} from '../utils/backupFormats';
import {collection,doc,getDocsFromServer,runTransaction} from 'firebase/firestore';
import {accessDb} from './accountAccess';
import {csvDuplicateKeys} from '../utils/administrativeCsv';
import type {ProcessTask} from '../types';
const processes=collection(accessDb,'flowtaskProcesses');
const clean=(task:ProcessTask):ProcessTask=>JSON.parse(JSON.stringify(task));

/** Inclusão de CSV revisado: somente novos, com confirmação após commit atômico. */
export async function importAssociatedCsvProcesses(tasks:ProcessTask[],actor:{role:string}):Promise<number>{
 if(actor.role!=='Administrador')throw Error('Somente administradores podem importar CSV.');
 if(!tasks.length||tasks.length>100||tasks.some(t=>t.csvImport?.source!=='administrative-csv'||!t.id.startsWith('csv-adm-')))throw Error('Lote CSV inválido (1 a 100 novos processos).');
 if(new Set(tasks.map(t=>t.id)).size!==tasks.length||new Set(tasks.map(t=>t.processNumber)).size!==tasks.length)throw Error('Chaves duplicadas no lote.');
 const current=await getDocsFromServer(processes);
 const duplicate=csvDuplicateKeys(tasks,current.docs.flatMap(d=>d.data().task?[d.data().task as ProcessTask]:[]));
 if(duplicate.length)throw Error('Chaves já existentes: '+duplicate.join(', ')+'. Nenhum processo foi substituído.');
 await runTransaction(accessDb,async tx=>{
  const refs=tasks.map(t=>doc(processes,t.id));
  const snapshots=await Promise.all(refs.map(ref=>tx.get(ref)));
  if(snapshots.some(s=>s.exists()))throw Error('Uma chave foi importada em outra sessão. Atualize a lista.');
  for(let i=0;i<tasks.length;i++)tx.set(refs[i],{task:clean(tasks[i]),updatedAt:new Date().toISOString()});
 });
 return tasks.length;
}

/** Restores only absent processes; matching records are left untouched. */
export async function importNewBackupProcesses(tasks:ProcessTask[],actor:{role:string;name:string}):Promise<number>{
 if(actor.role!=='Administrador')throw Error('Somente administradores podem importar backups.');
 validateImportedProcesses(tasks);
 const current=await getDocsFromServer(processes);
 const duplicate=csvDuplicateKeys(tasks,current.docs.flatMap(d=>d.data().task?[d.data().task as ProcessTask]:[]));
 if(duplicate.length)throw Error('A base mudou ou há processos já existentes: '+duplicate.join(', ')+'. Atualize a prévia.');
 await runTransaction(accessDb,async tx=>{
  const refs=tasks.map(t=>doc(processes,t.id));
  const snapshots=await Promise.all(refs.map(ref=>tx.get(ref)));
  if(snapshots.some(s=>s.exists()))throw Error('Um registro foi importado em outra sessão. Atualize a prévia.');
  const now=new Date().toISOString();
  for(let i=0;i<tasks.length;i++){
   const task=tasks[i];
   tx.set(refs[i],{task:clean({...task,auditLogs:[...task.auditLogs,{id:'backup-import-'+now,taskId:task.id,processNumber:task.processNumber,timestamp:now,user:actor.name,action:'Importação de backup',details:'Inclusão de processo ausente; histórico original preservado.'}]}),updatedAt:now});
  }
 });
 return tasks.length;
}
