import type {ProcessCategory,ProcessTask} from '../types';
import type {AccountProfile} from '../services/accessPolicy';

export const PROCESS_ASSIGNEE_CATEGORIES: ProcessCategory[] = [
  'Distrato Unilateral', 'Distrato Bilateral', 'Acordo Jurídico',
];
export type ProcessAssigneeRules = Partial<Record<ProcessCategory,string>>;

/** Somente IDs de contas ativas; não confiar em nomes digitados ou contas antigas. */
export function selectConfiguredAssignee(
  category:ProcessCategory,
  rules:ProcessAssigneeRules,
  users:Pick<AccountProfile,'id'|'name'|'department'|'active'>[],
){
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
):ProcessTask{
  const target=selectConfiguredAssignee(task.category,rules,users);
  if(!target || task.currentAssignee===target.name && task.department===target.department)return task;
  return {
    ...task,
    currentAssignee:target.name,
    department:target.department,
    previousAssignee:task.currentAssignee===target.name?task.previousAssignee:task.currentAssignee,
    assignedAt:when,
  };
}

export function validateProcessAssigneeRules(
  rules:ProcessAssigneeRules,
  users:Pick<AccountProfile,'id'|'name'|'department'|'active'>[],
):string|null{
  const entries=Object.entries(rules);
  if(entries.some(([key])=>!PROCESS_ASSIGNEE_CATEGORIES.includes(key as ProcessCategory)))return 'Tipo de processo inválido.';
  for(const [category,id] of entries){
    if(typeof id!=='string')return 'Identificador do responsável inválido para '+category+'.';
    if(id && !users.some(user=>user.id===id && user.active===true)){
      return 'Selecione uma conta ativa para '+category+'.';
    }
  }
  return null;
}
