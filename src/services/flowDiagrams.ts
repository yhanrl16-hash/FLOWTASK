import {collection, doc, onSnapshot, runTransaction, query, where} from 'firebase/firestore';
import {accessDb} from './accountAccess';

export type FlowNodeType='start'|'process'|'decision'|'document'|'wait'|'end';
export type FlowCategory='process'|'document'|'financial'|'decision'|'rule';
export type FlowNode={id:string;type:FlowNodeType;category?:FlowCategory;title:string;x:number;y:number;description?:string;stageId?:string;processId?:string};
export type FlowEdge={id:string;source:string;target:string;label:string};
export type FlowDiagram={id:string;name:string;description:string;ownerId:string;ownerName:string;createdAt:string;updatedAt:string;version:number;nodes:FlowNode[];edges:FlowEdge[];status:'rascunho'|'ativo'|'arquivado'};
const diagrams=collection(accessDb,'flowtaskDiagrams');
export const newId=()=>crypto.randomUUID();
export function subscribeDiagrams(userId:string,next:(items:FlowDiagram[])=>void,error:(error:Error)=>void){
 return onSnapshot(query(diagrams,where('ownerId','==',userId)),snap=>next(snap.docs.map(d=>({...d.data(),id:d.id}) as FlowDiagram).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt))),error);
}
export async function persistDiagram(diagram:FlowDiagram){
 if(!diagram.name.trim()||diagram.name.length>160)throw Error('Informe nome de até 160 caracteres.');
 if(diagram.nodes.length>200||diagram.edges.length>400)throw Error('Limite de 200 blocos e 400 conexões.');
 const ids=new Set(diagram.nodes.map(n=>n.id));
 if(ids.size!==diagram.nodes.length||diagram.edges.some(e=>!ids.has(e.source)||!ids.has(e.target)))throw Error('Conexões inválidas no fluxograma.');
 const ref=doc(diagrams,diagram.id);
 let saved:FlowDiagram|undefined;
 await runTransaction(accessDb,async tx=>{
   const snap=await tx.get(ref);
   const previous=snap.exists()?snap.data() as FlowDiagram:null;
   if(previous&&previous.version!==diagram.version)throw Error('Fluxograma alterado em outra sessão. Recarregue para evitar sobrescrever alterações.');
   if(previous&&previous.ownerId!==diagram.ownerId)throw Error('Proprietário inconsistente.');
   saved={...diagram,version:(previous?.version??0)+1,createdAt:previous?.createdAt??diagram.createdAt,updatedAt:new Date().toISOString()};
   tx.set(ref,saved);
 });
 return saved!;
}
export async function removeDiagram(id:string,ownerId:string){
 const ref=doc(diagrams,id);
 await runTransaction(accessDb,async tx=>{
   const snap=await tx.get(ref);
   if(!snap.exists())return;
   if(snap.data().ownerId!==ownerId)throw Error('Somente o proprietário pode excluir o diagrama.');
   tx.delete(ref);
 });
}
