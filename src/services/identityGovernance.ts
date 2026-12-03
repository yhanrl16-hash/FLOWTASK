import {collection,doc,getDocsFromServer,limit,orderBy,query,runTransaction,serverTimestamp} from 'firebase/firestore';
import {accessDb} from './accountAccess';
import type {AccountProfile,Department,ProcessPermission} from './accessPolicy';

export type IdentityPolicyKind='hierarchy'|'profiles'|'scope'|'authority'|'delegation'|'routing'|'separation'|'security';
export const IDENTITY_POLICY_KINDS: {id:IdentityPolicyKind;label:string;description:string}[]=[
 {id:'hierarchy',label:'Hierarquia e funções',description:'Gestores, subordinados, funções, equipes e departamentos substitutos.'},
 {id:'profiles',label:'Perfis reutilizáveis',description:'Modelo de permissões a revisar antes de atribuir às contas.'},
 {id:'scope',label:'Escopos e condições',description:'Processos próprios, departamento, etapa, tipo e empreendimento.'},
 {id:'authority',label:'Alçadas de aprovação',description:'Limites, autoridades, aprovação dupla e exceções.'},
 {id:'delegation',label:'Delegações temporárias',description:'Substituições, autorizações, datas de início e término.'},
 {id:'routing',label:'Distribuição de responsabilidades',description:'PEPS, round robin, carga, capacidade, habilidade e disponibilidade.'},
 {id:'separation',label:'Segregação de funções',description:'Atividades incompatíveis e dupla validação.'},
 {id:'security',label:'Políticas de segurança',description:'Horários, sessões, inatividade, autenticação reforçada e revogação.'}
];
export type IdentityPolicy={id:string;kind:IdentityPolicyKind;name:string;subject:string;details:string;start:string;end:string};
export type IdentityPlan={revision:number;policies:IdentityPolicy[]};
export const EMPTY_IDENTITY_PLAN:IdentityPlan={revision:0,policies:[]};
const planRef=doc(accessDb,'flowtaskSettings','identityPlan');
export function validateIdentityPlan(policies:IdentityPolicy[]){
 if(policies.length>100)throw Error('Limite de 100 políticas documentais.');
 if(new Set(policies.map(p=>p.id)).size!==policies.length)throw Error('Identificadores duplicados.');
 for(const p of policies){
  if(!IDENTITY_POLICY_KINDS.some(k=>k.id===p.kind)||!p.name.trim()||p.name.length>120||p.subject.length>200||!p.details.trim()||p.details.length>1000)throw Error('Informe título e descrição válidos para cada política.');
  if(p.kind==='delegation'&&(!p.start||!p.end||p.start>p.end))throw Error('Informe período válido para a delegação.');
 }
}
export async function loadIdentityPlan():Promise<IdentityPlan>{
 // read via transaction to require server data and avoid stale cache
 return runTransaction(accessDb,async tx=>{const snap=await tx.get(planRef);return snap.exists()?{revision:snap.data().revision,policies:snap.data().policies}:EMPTY_IDENTITY_PLAN;});
}
export async function publishIdentityPlan(expected:IdentityPlan,policies:IdentityPolicy[],uid:string,reason:string,protocol:'0'|'1'='0'){
 validateIdentityPlan(policies);reason=reason.trim();if(!reason||reason.length>500)throw Error('Informe justificativa de até 500 caracteres.');
 const version=doc(collection(planRef,'versions'));
 await runTransaction(accessDb,async tx=>{
  const snap=await tx.get(planRef);const revision=snap.exists()?snap.data().revision:0;
  if(revision!==expected.revision)throw Error('Outra publicação ocorreu. Recarregue o planejamento.');
  const previous=snap.exists()?snap.data().policies:[];
  tx.set(planRef,{revision:revision+1,policies,updatedBy:uid,updatedAt:serverTimestamp()});
  tx.set(version,{revision:revision+1,previous,policies,reason,protocol,actor:uid,at:serverTimestamp()});
 });
}
export type IdentityVersion={id:string;revision:number;previous:IdentityPolicy[];policies:IdentityPolicy[];reason:string;protocol:string;actor:string;at:{toDate:()=>Date}};
export async function loadIdentityVersions():Promise<IdentityVersion[]>{
 const snap=await getDocsFromServer(query(collection(planRef,'versions'),orderBy('revision','desc'),limit(30)));
 return snap.docs.map(d=>({id:d.id,...d.data()} as IdentityVersion));
}
export type AccountAccessEvent={id:string;uid:string;actor:string;reason:string;protocol:string;before:Record<string,unknown>;after:Record<string,unknown>;at:{toDate:()=>Date}};
export async function loadAccountAccessEvents():Promise<AccountAccessEvent[]>{
 const snap=await getDocsFromServer(query(collection(accessDb,'flowtaskIdentityAccessEvents'),orderBy('at','desc'),limit(50)));
 return snap.docs.map(d=>({id:d.id,...d.data()} as AccountAccessEvent));
}
export type IdentityPresence={id:string;uid:string;name:string;department:string;location?:string;lastSeen:{toDate:()=>Date};expiresAt:{toMillis:()=>number}};
export async function loadIdentityPresence():Promise<IdentityPresence[]>{
 const snap=await getDocsFromServer(collection(accessDb,'flowtaskPresenceSessions'));
 return snap.docs.map(d=>({id:d.id,...d.data()} as IdentityPresence)).filter(d=>d.expiresAt.toMillis()>Date.now());
}
