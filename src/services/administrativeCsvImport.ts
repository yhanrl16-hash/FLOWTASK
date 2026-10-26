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
