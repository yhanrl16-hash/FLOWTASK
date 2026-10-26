import {getDocsFromServer} from 'firebase/firestore';
import {collection} from 'firebase/firestore';
import {accessDb} from './accountAccess';
import type {ProcessTask} from '../types';

/** A full-fidelity spreadsheet backup. The JSON column preserves nested fields. */
const csvCell=(value:unknown)=>'"'+String(value??'').replace(/"/g,'""')+'"';
export async function exportAllProcessesBackup():Promise<number>{
 const snapshot=await getDocsFromServer(collection(accessDb,'flowtaskProcesses'));
 const tasks=snapshot.docs.map(d=>d.data().task as ProcessTask|undefined).filter((t):t is ProcessTask=>Boolean(t?.id));
 if(snapshot.size!==tasks.length)throw new Error('Há registros sem dados válidos. Backup interrompido para evitar arquivo incompleto.');
 const headings=['ID do processo','Número do processo','ID do cliente','Nome do cliente','Categoria','Loteamento','Quadra','Lote','Atualizado em','Dados completos (JSON)'];
 const rows=tasks.map(task=>[
 task.id,task.processNumber,task.clientId,task.clientName,task.category,
 task.loteamento,task.quadra,task.lote,
 snapshot.docs.find(d=>d.id===task.id)?.data().updatedAt??'',JSON.stringify(task)
 ]);
 const csv='\uFEFF'+[headings,...rows].map(row=>row.map(csvCell).join(';')).join('\r\n');
 const blob=new Blob([csv],{type:'text/csv;charset=utf-8'});
 const url=URL.createObjectURL(blob);
 try{
  const a=document.createElement('a');
  a.href=url;
  a.download='FLOWTASK-BACKUP-'+new Date().toISOString().slice(0,10)+'.csv';
  document.body.appendChild(a);a.click();a.remove();
 }finally{setTimeout(()=>URL.revokeObjectURL(url),1000);}
 return tasks.length;
}
