import {createProcessesWithIdentity} from './processIdentity';
import {validateImportedProcesses} from '../utils/backupFormats';
import {collection,getDocsFromServer} from 'firebase/firestore';
import {accessDb} from './accountAccess';
import {csvDuplicateKeys,csvRepeatedWorkSaleKeys} from '../utils/administrativeCsv';
import {importedDuplicateReview} from '../utils/processDuplicateReview';
import type {ProcessTask} from '../types';
const processes=collection(accessDb,'flowtaskProcesses');

/** Inclusão de CSV revisado: somente novos, com confirmação após commit atômico. */
export async function importAssociatedCsvProcesses(tasks:ProcessTask[],actor:{role:string;name?:string}):Promise<number>{
 if(actor.role!=='Administrador')throw Error('Somente administradores podem importar CSV.');
 if(!tasks.length||tasks.length>100||tasks.some(t=>t.csvImport?.source!=='administrative-csv'||!t.id.startsWith('csv-adm-')))throw Error('Lote CSV inválido (1 a 100 novos processos).');
 if(new Set(tasks.map(t=>t.id)).size!==tasks.length||new Set(tasks.map(t=>t.processNumber)).size!==tasks.length)throw Error('Chaves duplicadas no lote.');
 const repeated=csvRepeatedWorkSaleKeys(tasks);
 if(repeated.length)throw Error('Obra + Venda repetidas no lote: '+repeated.join(', ')+'. Nenhum processo foi importado.');
 const current=await getDocsFromServer(processes);
 const existing=current.docs.flatMap(d=>d.data().task?[d.data().task as ProcessTask]:[]);
 const duplicate=csvDuplicateKeys(tasks,existing);
 if(duplicate.length)throw Error('Chaves já existentes: '+duplicate.join(', ')+'. Nenhum processo foi substituído.');
 const review=importedDuplicateReview(tasks,existing);
 if(review.blockedIds.size)throw Error('Revisão de duplicidades necessária: '+review.details.slice(0,5).join(' | ')+'. Atualize a prévia. Nenhum processo foi importado.');
 await createProcessesWithIdentity(tasks,actor.name||tasks[0]?.csvImport?.importedBy||'Importação CSV',true);
 return tasks.length;
}

/** Restores only absent processes; matching records are left untouched. */
export async function importNewBackupProcesses(tasks:ProcessTask[],actor:{role:string;name:string}):Promise<number>{
 if(actor.role!=='Administrador')throw Error('Somente administradores podem importar backups.');
 validateImportedProcesses(tasks);
 const repeated=csvRepeatedWorkSaleKeys(tasks);
 if(repeated.length)throw Error('Obra + Venda repetidas no backup: '+repeated.join(', ')+'. Nenhum processo foi importado.');
 const current=await getDocsFromServer(processes);
 const existing=current.docs.flatMap(d=>d.data().task?[d.data().task as ProcessTask]:[]);
 const duplicate=csvDuplicateKeys(tasks,existing);
 if(duplicate.length)throw Error('A base mudou ou há processos já existentes: '+duplicate.join(', ')+'. Atualize a prévia.');
 const review=importedDuplicateReview(tasks,existing);
 if(review.blockedIds.size)throw Error('Revisão de duplicidades necessária: '+review.details.slice(0,5).join(' | ')+'. Atualize a prévia antes de importar backup.');
 const now=new Date().toISOString();
 await createProcessesWithIdentity(tasks.map(task=>({...task,auditLogs:[...task.auditLogs,{id:'backup-import-'+now,taskId:task.id,processNumber:task.processNumber,timestamp:now,user:actor.name,action:'Importação de backup',details:'Inclusão de processo ausente; histórico original preservado.'}]})),actor.name);
 return tasks.length;
}
