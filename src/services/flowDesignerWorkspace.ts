import {collection,doc,getDocFromServer,getDocsFromServer,query,orderBy,limit,runTransaction,serverTimestamp} from 'firebase/firestore';
import {accessDb} from './accountAccess';
import type {Stage} from '../types';
import {emptyFlowPlan,validateFlowWorkspace,type FlowWorkspacePlan} from '../utils/flowWorkspacePlan';
const ref=doc(accessDb,'flowtaskSettings','flowDesignerWorkspace');
export type FlowWorkspaceVersion={revision:number;plan:FlowWorkspacePlan};
export async function loadFlowWorkspace():Promise<FlowWorkspaceVersion>{
 const snap=await getDocFromServer(ref);
 return snap.exists()?{revision:snap.data().revision,plan:snap.data().plan as FlowWorkspacePlan}:{revision:0,plan:emptyFlowPlan()};
}
export async function publishFlowWorkspace(expected:number,plan:FlowWorkspacePlan,stages:readonly Stage[],uid:string,reason:string){
 const errors=validateFlowWorkspace(plan,stages);
 if(errors.length)throw Error(errors.join('; '));
 if(!reason.trim()||reason.length>500)throw Error('Informe justificativa de até 500 caracteres.');
 const version=doc(collection(ref,'versions'));
 await runTransaction(accessDb,async tx=>{
 const snapshot=await tx.get(ref);const revision=snapshot.exists()?snapshot.data().revision:0;
 if(revision!==expected)throw Error('Outra publicação ocorreu. Recarregue o planejamento.');
 const catalog=await tx.get(doc(accessDb,'flowtaskSettings','stages'));
 if(!catalog.exists())throw Error('Publique primeiro o catálogo compartilhado de etapas.');
 const issues=validateFlowWorkspace(plan,catalog.data().stages as Stage[]);
 if(issues.length)throw Error(issues.join('; '));
 const previous=snapshot.exists()?snapshot.data().plan:emptyFlowPlan();
 tx.set(ref,{revision:revision+1,plan,updatedBy:uid,updatedAt:serverTimestamp()});
 tx.set(version,{revision:revision+1,previous,plan,reason:reason.trim(),actor:uid,at:serverTimestamp()});
 });
}
export type FlowPlanHistory={id:string;revision:number;previous:FlowWorkspacePlan;plan:FlowWorkspacePlan;reason:string;actor:string;at:{toDate:()=>Date}};
export async function loadFlowWorkspaceHistory():Promise<FlowPlanHistory[]>{
 const snap=await getDocsFromServer(query(collection(ref,'versions'),orderBy('revision','desc'),limit(20)));
 return snap.docs.map(d=>({id:d.id,...d.data()} as FlowPlanHistory));
}
