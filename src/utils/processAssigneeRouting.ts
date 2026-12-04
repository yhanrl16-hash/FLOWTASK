import type {ProcessCategory,ProcessTask,Stage} from '../types';
import type {AccountProfile} from '../services/accessPolicy';
import type {WorkflowParticipant} from './workflowParticipants';

export type AssigneeDirectoryEntry=Pick<AccountProfile,'id'|'name'|'department'|'active'|'jobTitle'>;
export const participantAssigneeId=(id:string)=>'participant:'+id;
export function buildAssigneeDirectory(users:AssigneeDirectoryEntry[],participants:WorkflowParticipant[]):AssigneeDirectoryEntry[]{
 const accountIds=new Set(users.map(user=>user.id));
 return [...users,...participants.filter(p=>!accountIds.has(participantAssigneeId(p.id))&&participantAssigneeId(p.id).length<=128).map(p=>({id:participantAssigneeId(p.id),name:p.name,department:p.department,active:p.active,jobTitle:p.jobTitle}))];
}

/** Resolve stable IDs; legacy names are accepted only when unambiguous. */
export function resolveDirectoryPerson(directory:AssigneeDirectoryEntry[],value:string){
 const active=directory.filter(p=>p.active===true);
 const byId=active.find(p=>p.id===value);if(byId)return byId;
 const matches=active.filter(p=>p.name===value);return matches.length===1?matches[0]:undefined;
}
export function directoryPersonLabel(person:AssigneeDirectoryEntry){return person.name+' — '+(person.jobTitle?.trim()||'Cargo não informado')+' — '+(person.department||'Departamento não informado')+(person.id.startsWith('participant:')?' (cadastro operacional)':'');}

export const PROCESS_ASSIGNEE_CATEGORIES: ProcessCategory[] = [
  'Distrato Unilateral', 'Distrato Bilateral', 'Acordo Jurídico',
];
/** Cada função segue a etapa de destino do fluxo, sem depender do nome da pessoa. */
export const PROCESS_ASSIGNEE_FUNCTIONS=[
  {id:'montagem',label:'Montagem / Cadastro'},
  {id:'conferencia',label:'Conferência / Revisão'},
  {id:'correcao',label:'Correção'},
  {id:'aprovacao',label:'Aprovação'},
  {id:'assinatura',label:'Assinatura'},
  {id:'pagamento',label:'Pagamento'},
  {id:'entrega',label:'Entrega ao Arquivo (assinatura do relatório)'},
  {id:'arquivo',label:'Arquivo / Recebimento'},
] as const;
export type ProcessAssigneeFunction=typeof PROCESS_ASSIGNEE_FUNCTIONS[number]['id'];
export type ProcessAssigneeRules = Partial<Record<ProcessCategory,string>> & {
  byFunction?:Partial<Record<ProcessCategory,Partial<Record<ProcessAssigneeFunction,string>>>>;
  byStage?:Partial<Record<ProcessCategory,Record<string,string>>>;
};

/** Indica a função pela etapa configurada, inclusive nomes personalizados. */
export function processAssigneeFunctionForStage(stage:Pick<Stage,'name'|'isApprovalStage'|'isPaymentStage'|'isFinal'|'isCanceled'>|undefined):ProcessAssigneeFunction|null{
 if(!stage||stage.isFinal||stage.isCanceled)return null;
 if(stage.isPaymentStage)return 'pagamento';
 if(stage.isApprovalStage)return 'aprovacao';
 const name=(stage.name||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 if(/arquiv/.test(name))return 'arquivo';
 if(/pagament|quitac|liquidac/.test(name))return 'pagamento';
 if(/aprov|autoriza/.test(name))return 'aprovacao';
 if(/assinatura|assinar/.test(name))return 'assinatura';
 if(/correc|corrig|ajuste/.test(name))return 'correcao';
 if(/confer|revis|analis/.test(name))return 'conferencia';
 if(/montagem|cadastro|recepcao|recebimento/.test(name))return 'montagem';
 return null;
}

/** Referências ativas do diretório operacional, sem conceder acesso. */
export function selectConfiguredAssignee(
  category:ProcessCategory,
  rules:ProcessAssigneeRules,
  users:Pick<AccountProfile,'id'|'name'|'department'|'active'>[],
  stage?:Pick<Stage,'name'|'isApprovalStage'|'isPaymentStage'|'isFinal'|'isCanceled'>&Partial<Pick<Stage,'id'>>,
){
  const stageAssignee=stage?.id?rules.byStage?.[category]?.[stage.id]:undefined;
  if(stageAssignee){const target=users.find(user=>user.id===stageAssignee&&user.active===true);if(target)return target;}
  const functionName=processAssigneeFunctionForStage(stage);
  const preferred=functionName?rules.byFunction?.[category]?.[functionName]:undefined;
  if(preferred){
    const target=users.find(user=>user.id===preferred && user.active===true);
    if(target)return target;
  }
  const uid=rules[category];
  return typeof uid==='string' && uid
    ?users.find(user=>user.id===uid && user.active===true)||null:null;
}

/**
 * Atribuição determinística para um cadastro novo ou movimentação de etapa.
 * Sem regra salva ou com perfil inativo, preserva o responsável atual.
 */
export function applyProcessAssigneeRule(
  task:ProcessTask,
  rules:ProcessAssigneeRules,
  users:Pick<AccountProfile,'id'|'name'|'department'|'active'>[],
  when:string,
  stage?:Pick<Stage,'name'|'isApprovalStage'|'isPaymentStage'|'isFinal'|'isCanceled'>&Partial<Pick<Stage,'id'>>,
):ProcessTask{
  const target=selectConfiguredAssignee(task.category,rules,users,stage);
  if(!target || task.currentAssigneeId===target.id && task.currentAssignee===target.name && task.department===target.department)return task;
  return {
    ...task,
    currentAssignee:target.name,
    currentAssigneeId:target.id,
    department:target.department,
    previousAssignee:task.currentAssignee===target.name?task.previousAssignee:task.currentAssignee,
    assignedAt:when,
  };
}

export function validateProcessAssigneeRules(
  rules:ProcessAssigneeRules,
  users:Pick<AccountProfile,'id'|'name'|'department'|'active'>[],
):string|null{
  const entries=Object.entries(rules).filter(([key])=>key!=='byFunction'&&key!=='byStage');
  if(entries.some(([key])=>!PROCESS_ASSIGNEE_CATEGORIES.includes(key as ProcessCategory)))return 'Tipo de processo inválido.';
  for(const [category,id] of entries){
    if(typeof id!=='string')return 'Identificador do responsável inválido para '+category+'.';
    if(id && !users.some(user=>user.id===id && user.active===true)){
      return 'Selecione uma conta ativa ou participante ativo para '+category+'.';
    }
  }
  if(!validStageAssigneeMap(rules.byStage))return 'Configuração de responsáveis por etapa inválida.';
  for(const [category,assignments] of Object.entries(rules.byStage||{})){
    for(const [stageId,id] of Object.entries(assignments||{})){
      if(id&&!users.some(user=>user.id===id&&user.active===true))return 'Selecione um responsável ativo para '+category+' — '+stageId+'.';
    }
  }
  const byFunction=rules.byFunction;
  if(byFunction!==undefined){
    if(!byFunction||typeof byFunction!=='object'||Array.isArray(byFunction))return 'Configuração de responsáveis por função inválida.';
    for(const [category,assignments] of Object.entries(byFunction)){
      if(!PROCESS_ASSIGNEE_CATEGORIES.includes(category as ProcessCategory)||!assignments||typeof assignments!=='object'||Array.isArray(assignments))
        return 'Categoria de distrato inválida na configuração por função.';
      for(const [role,id] of Object.entries(assignments)){
        if(!PROCESS_ASSIGNEE_FUNCTIONS.some(item=>item.id===role)||typeof id!=='string')
          return 'Função inválida para '+category+'.';
        if(id&&!users.some(user=>user.id===id&&user.active===true))
          return 'Selecione uma conta ativa ou participante ativo para '+category+' — '+role+'.';
      }
    }
  }
  return null;
}

/** A etapa é identificada pelo ID estável, não pelo nome editável. */
export function validStageAssigneeMap(value:unknown):boolean{
 if(value===undefined)return true;
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 return Object.entries(value).every(([category,items])=>PROCESS_ASSIGNEE_CATEGORIES.includes(category as ProcessCategory)&&items&&typeof items==='object'&&!Array.isArray(items)&&Object.keys(items).length<=200&&Object.entries(items).every(([id,uid])=>Boolean(id.trim())&&id.length<=128&&!id.includes('/')&&!['__proto__','prototype','constructor'].includes(id)&&typeof uid==='string'&&uid.length<=128));
}
