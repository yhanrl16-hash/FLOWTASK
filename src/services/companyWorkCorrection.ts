import {collection,doc,getDocsFromServer,runTransaction} from 'firebase/firestore';
import {accessDb} from './accountAccess';
import {getCompanyWorks} from './companyWorks';
import {companyCorrectionForTask,planCompanyWorkCorrections,type CompanyWorkCorrection} from '../utils/companyWorkCorrection';
import type {ProcessTask} from '../types';

export async function correctCompanyWorkRecords(
 preview:readonly CompanyWorkCorrection[],actor:{name:string;role:string},
):Promise<number>{
 if(actor.role!=='Administrador')throw Error('Somente administradores podem corrigir vínculos em lote.');
 const catalog=getCompanyWorks();
 const processes=collection(accessDb,'flowtaskProcesses');
 const snapshot=await getDocsFromServer(processes);
 const tasks=snapshot.docs.flatMap(item=>{
  const task=item.data().task as ProcessTask|undefined;
  return task&&task.id===item.id?[task]:[];
 });
 const current=new Map(planCompanyWorkCorrections(tasks,catalog).map(row=>[row.id,row]));
 if(preview.some(row=>row.blocked||JSON.stringify(current.get(row.id))!==JSON.stringify(row)))
  throw Error('O cadastro compartilhado ou o catálogo mudou. Atualize a prévia antes de corrigir.');
 let changed=0;
 for(let offset=0;offset<preview.length;offset+=20){
  const group=preview.slice(offset,offset+20);
  try{
   await runTransaction(accessDb,async tx=>{
    const refs=group.map(row=>doc(processes,row.id));
    const snapshots=await Promise.all(refs.map(ref=>tx.get(ref)));
    for(let i=0;i<group.length;i++){
     const row=group[i];
     const task=snapshots[i].data()?.task as ProcessTask|undefined;
     const fresh=task?companyCorrectionForTask(task,catalog):null;
     if(!task||task.processNumber!==row.processNumber||!fresh||fresh.blocked||
      JSON.stringify(fresh.before)!==JSON.stringify(row.before)||
      JSON.stringify(fresh.after)!==JSON.stringify(row.after)||
      JSON.stringify(fresh.metadata)!==JSON.stringify(row.metadata))
      throw Error('O processo '+row.processNumber+' mudou em outra sessão. Gere nova prévia.');
     const stamp=new Date().toISOString();
     tx.update(refs[i],{
      'task.taskName':row.after.taskName,
      'task.enterprise':row.after.enterprise,
      'task.companySpe':row.after.companySpe,
      'task.loteamento':row.after.loteamento,
      'task.customFields':{...task.customFields,...row.metadata},
      'task.auditLogs':[...(task.auditLogs||[]),{
       id:'company-work-'+crypto.randomUUID(),taskId:task.id,processNumber:task.processNumber,
       timestamp:stamp,user:actor.name,action:'Padronização de loteamento, obra, SPE e nome da tarefa',
       previousValue:JSON.stringify(row.before),
       newValue:JSON.stringify({...row.after,metadata:row.metadata}),
       details:'Correção em lote confirmada na Auditoria de empresas e obras.'
      }],
      updatedAt:stamp,
     });
    }
   });
  }catch(error){
   throw Error(changed+' processo(s) corrigido(s) antes da interrupção. '+(error instanceof Error?error.message:String(error)));
  }
  changed+=group.length;
 }
 return changed;
}
