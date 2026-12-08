import type {ProcessTask} from '../types';
import type {AccountProfile} from '../services/accessPolicy';
export const WORKFLOW_FUNCTIONS=[{id:'montagem',label:'Montagem do processo'},{id:'conferencia',label:'Conferência'},{id:'aprovacao',label:'Aprovação'},{id:'financeiro',label:'Responsável financeiro'},{id:'correcao',label:'Correção de pendências'},{id:'assinatura',label:'Coleta de assinaturas'},{id:'pagamento',label:'Programação e controle de pagamentos'},{id:'entrega',label:'Entrega ao Arquivo'},{id:'arquivo',label:'Recebimento e arquivamento'},{id:'auditoria',label:'Auditoria e controle'}] as const;
export type WorkflowFunction=typeof WORKFLOW_FUNCTIONS[number]['id'];
export type WorkflowParticipant={id:string;name:string;department:string;jobTitle?:string;functions:WorkflowFunction[];active:boolean;linkedUserId:string;createdAt:string;createdBy:string;updatedAt:string;deletedAt?:string;deletedBy?:string};
export type ParticipantSelection=Partial<Record<WorkflowFunction,{participantId:string;name:string;department:string;jobTitle?:string}>>;
/** Account identities share operational selectors without creating participant documents. */
export const workflowAccountId=(uid:string)=>'account:'+uid;
export function workflowAccountReference(account:Pick<AccountProfile,'id'|'name'|'department'|'jobTitle'|'active'|'createdAt'|'updatedAt'>):WorkflowParticipant{
 return {id:workflowAccountId(account.id),name:account.name,department:account.department,jobTitle:account.jobTitle,active:account.active,linkedUserId:account.id,functions:[],createdAt:account.createdAt,updatedAt:account.updatedAt,createdBy:account.id};
}
export const PARTICIPANT_EXAMPLES=[
 {id:'reference-janayna',name:'Janayna',department:'Diretoria & Controladoria',functions:['aprovacao'] as WorkflowFunction[]},
 {id:'reference-yhan',name:'Yhan',department:'Conferência & Escrituração',functions:['conferencia'] as WorkflowFunction[]},
 {id:'reference-wilson',name:'Wilson',department:'Atendimento & Contratos',functions:[] as WorkflowFunction[]},
];
export function validateWorkflowParticipant(value:unknown):asserts value is WorkflowParticipant{
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Participante inválido.');
 const p=value as WorkflowParticipant;
 if(typeof p.id!=='string'||!p.id||p.id.includes('/')||typeof p.name!=='string'||!p.name.trim()||p.name.length>120||typeof p.department!=='string'||p.department.length>120||(p.jobTitle!==undefined&&(typeof p.jobTitle!=='string'||p.jobTitle.length>120))||typeof p.active!=='boolean'||typeof p.linkedUserId!=='string'||p.linkedUserId.includes('/')||!Array.isArray(p.functions)||p.functions.length>WORKFLOW_FUNCTIONS.length||new Set(p.functions).size!==p.functions.length||p.functions.some(f=>!WORKFLOW_FUNCTIONS.some(item=>item.id===f))||[p.createdAt,p.createdBy,p.updatedAt].some(v=>typeof v!=='string'||!v))throw Error('Confira nome, departamento, funções e vínculo do participante.');
}
export function selectWorkflowParticipants(ids:Partial<Record<WorkflowFunction,string>>,directory:WorkflowParticipant[],prior:ParticipantSelection={}):ParticipantSelection{
 if(Object.keys(ids).some(key=>!WORKFLOW_FUNCTIONS.some(f=>f.id===key))||Object.values(ids).some(id=>typeof id!=='string'||id.includes('/')))throw Error('Seleção de funções inválida.');
 const result:ParticipantSelection={};
 for(const {id:role} of WORKFLOW_FUNCTIONS){
  const id=ids[role];if(!id)continue;
  const participant=directory.find(p=>p.id===id&&p.active);
  if(!participant){if(prior[role]?.participantId===id){result[role]=prior[role];continue;}throw Error('Um participante foi desativado ou não existe. Atualize a lista.');}
  if(participant.functions.length&&!participant.functions.includes(role))throw Error('A função selecionada não está habilitada para este participante.');
  result[role]={participantId:id,name:participant.name,department:participant.department,...(participant.jobTitle?.trim()?{jobTitle:participant.jobTitle.trim()}: {})};
 }
 return result;
}
export function withWorkflowParticipants(task:ProcessTask,selection:ParticipantSelection,actor:{id:string;name:string},now:string):ProcessTask{
 return {...task,workflowParticipants:selection,auditLogs:[...task.auditLogs,{id:'participants-'+now,taskId:task.id,processNumber:task.processNumber,timestamp:now,user:actor.name,action:'Responsáveis por função',details:'Indicações de responsabilidades operacionais atualizadas; sem alteração de permissões, etapas ou decisões.'}]};
}
