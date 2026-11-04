import {doc,onSnapshot,setDoc} from 'firebase/firestore';
import {accessDb} from './accountAccess';
import type {AccountProfile} from './accessPolicy';
import {
 PROCESS_ASSIGNEE_CATEGORIES,validateProcessAssigneeRules,
 type ProcessAssigneeRules,
} from '../utils/processAssigneeRouting';

const ref=doc(accessDb,'flowtaskSettings','processAssignees');
const allowed=new Set<string>(PROCESS_ASSIGNEE_CATEGORIES);

/** Regras compartilhadas são carregadas para todos os usuários ativos. */
export function watchProcessAssigneeRules(
  onChange:(rules:ProcessAssigneeRules)=>void,
  onError:(error:Error)=>void,
){
 return onSnapshot(ref,snapshot=>{
  if(!snapshot.exists()){onChange({});return;}
  const raw=snapshot.data().assignments;
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||
     Object.entries(raw).some(([category,uid])=>!allowed.has(category)||typeof uid!=='string'||uid.length>128)){
   onError(new Error('Configuração de responsáveis inválida. Mantenha as atribuições atuais até corrigir o cadastro.'));
   return;
  }
  onChange(raw as ProcessAssigneeRules);
 },onError);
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
 await setDoc(ref,{assignments,updatedAt:new Date().toISOString(),updatedBy:actor.id});
}
