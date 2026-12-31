import type {ProcessTask} from '../types';

type Row={id:string;data:()=>Record<string,unknown>};
type Source={docs:readonly Row[];docChanges:(options:{includeMetadataChanges:true})=>readonly {doc:{id:string}}[]};

// One index per subscription. Firestore owns ordering and document identity.
export function processSnapshotIndex(){
  let rows=new Map<string,Row>();
  let previous:Row[]|undefined;
  return (snapshot:Source)=>{
    const docs=snapshot.docs;
    if(previous){
      const changes=snapshot.docChanges({includeMetadataChanges:true});
      if(!changes.length&&docs.length===previous.length)return previous;
      for(const {doc} of changes)rows.delete(doc.id);
    }
    const next=new Map<string,Row>();
    previous=docs.map(doc=>{
      let row=rows.get(doc.id);
      if(!row){
        const data=doc.data();
        row={id:doc.id,data:()=>data};
      }
      next.set(doc.id,row);
      return row;
    });
    rows=next;
    return previous;
  };
}

// React process updates replace objects. Retain just the current remote signatures.
export function processSignatures(){
  const signatures=new WeakMap<ProcessTask,string>();
  return (task:ProcessTask)=>{
    let signature=signatures.get(task);
    if(signature===undefined){
      signature=JSON.stringify(task);
      signatures.set(task,signature);
    }
    return signature;
  };
}

export function reconcileProcesses(remote:ProcessTask[],pending:ReadonlyMap<string,ProcessTask>,deleted:ReadonlySet<string>,baseline:ReadonlyMap<string,string>){
  if(!pending.size)return remote;
  const result=remote.map(task=>pending.get(task.id)??task);
  for(const task of pending.values())if(!baseline.has(task.id)&&!deleted.has(task.id))result.push(task);
  return result;
}
