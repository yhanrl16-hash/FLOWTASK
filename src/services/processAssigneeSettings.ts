import {doc,onSnapshot,setDoc,getDocFromServer} from 'firebase/firestore';
import {accessDb} from './accountAccess';
import type {AccountProfile} from './accessPolicy';
import {
 PROCESS_ASSIGNEE_CATEGORIES,PROCESS_ASSIGNEE_FUNCTIONS,validateProcessAssigneeRules,validStageAssigneeMap,
 type ProcessAssigneeRules,
} from '../utils/processAssigneeRouting';

const ref=doc(accessDb,'flowtaskSettings','processAssignees');
const allowed=new Set<string>(PROCESS_ASSIGNEE_CATEGORIES);

function parseAssigneeRules(data:Record<string,unknown>):ProcessAssigneeRules{
  const raw=data.assignments;
  const functions=data.functionAssignments||{};
  const stageAssignments=data.stageAssignments;
  const allowedFunctions=new Set<string>(PROCESS_ASSIGNEE_FUNCTIONS.map(item=>item.id));
  if(!validStageAssigneeMap(stageAssignments)||!raw||typeof raw!=='object'||Array.isArray(raw)||
     Object.entries(raw).some(([category,uid])=>!allowed.has(category)||typeof uid!=='string'||uid.length>128)||
     !functions||typeof functions!=='object'||Array.isArray(functions)||
     Object.entries(functions).some(([category,assignments])=>
       !allowed.has(category)||!assignments||typeof assignments!=='object'||Array.isArray(assignments)||
       Object.entries(assignments).some(([role,uid])=>!allowedFunctions.has(role)||typeof uid!=='string'||uid.length>128))){
   throw Error('Configuração de responsáveis inválida. Mantenha as atribuições atuais até corrigir o cadastro.');
  }
  return {...raw as ProcessAssigneeRules,byFunction:functions as ProcessAssigneeRules['byFunction'],byStage:stageAssignments as ProcessAssigneeRules['byStage']};
}

export async function readProcessAssigneeRulesFromServer():Promise<ProcessAssigneeRules>{
 const snapshot=await getDocFromServer(ref);
 return snapshot.exists()?parseAssigneeRules(snapshot.data()):{};
}

/** Regras compartilhadas são carregadas para todos os usuários ativos. */
export function watchProcessAssigneeRules(onChange:(rules:ProcessAssigneeRules)=>void,onError:(error:Error)=>void){
 return onSnapshot(ref,snapshot=>{try{onChange(snapshot.exists()?parseAssigneeRules(snapshot.data()):{});}catch(error){onError(error instanceof Error?error:new Error(String(error)));}},onError);
}

/** Apenas administradores podem salvar, inclusive protegido por regras Firestore. */
export async function saveProcessAssigneeRules(
  rules:ProcessAssigneeRules,
  actor:AccountProfile,
  users:Pick<AccountProfile,'id'|'name'|'department'|'active'>[],
){
 if(actor.active!==true || actor.role!=='Administrador')throw Error('Somente administradores podem definir responsáveis por tipo de processo.');
 const error=validateProcessAssigneeRules(rules,users);
 if(error)throw Error(error);
 const assignments=Object.fromEntries(
   PROCESS_ASSIGNEE_CATEGORIES.map(category=>[category,rules[category]||'']),
 );
 const functionAssignments=Object.fromEntries(PROCESS_ASSIGNEE_CATEGORIES.map(category=>[
   category,Object.fromEntries(PROCESS_ASSIGNEE_FUNCTIONS.map(role=>[
     role.id,rules.byFunction?.[category]?.[role.id]||''
   ])),
 ]));
 const stageAssignments=Object.fromEntries(PROCESS_ASSIGNEE_CATEGORIES.map(category=>[category,Object.fromEntries(Object.entries(rules.byStage?.[category]||{}).filter(([,id])=>id))]));
 await setDoc(ref,{assignments,functionAssignments,stageAssignments,updatedAt:new Date().toISOString(),updatedBy:actor.id});
}
