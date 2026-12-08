import type {User,UserRole} from '../types';
export const INITIAL_ADMIN_EMAIL='yhanrl16@gmail.com';
export const SECOND_ADMIN_EMAIL='analistadetributos@fixurbanismo.com.br';
export const ACCESS_ROLES:UserRole[]=['Administrador','Gestor','Responsável','Aprovador','Visualização'];
export const INITIAL_DEPARTMENTS=['Gestão Geral','Conferência & Escrituração','Diretoria & Controladoria','Financeiro & Contas a Pagar','Operações Administrativas','Auditoria Interna','Jurídico','Atendimento & Contratos'];
export type AccountProfile=User&{processPermissions?:ProcessPermission[];canEditProcesses?:boolean;departmentId:string;active:boolean;createdAt:string;updatedAt:string};
export type Department={id:string;name:string;active:boolean;deletedAt?:string;deletedBy?:string};
export const departmentNameKey=(name:string)=>name.trim().replace(/\s+/g,' ').toLocaleLowerCase('pt-BR');
export function validateDepartmentName(name:string,departments:Department[],excludeId?:string){
 const clean=name.trim().replace(/\s+/g,' ');
 if(!clean||clean.length>120)throw Error('Informe um nome de departamento com até 120 caracteres.');
 if(departments.some(d=>d.id!==excludeId&&!d.deletedAt&&departmentNameKey(d.name)===departmentNameKey(clean)))throw Error('Este departamento já existe.');
 return clean;
}
export function selectableDepartments(departments:Department[]){
 return departments.filter(d=>d.active&&!d.deletedAt).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
}
export function departmentProtected(department:Department,users:Pick<AccountProfile,'email'|'departmentId'>[]){
 return department.id==='initial-0'||users.some(u=>normalizeEmail(u.email)===INITIAL_ADMIN_EMAIL&&u.departmentId===department.id);
}
export type AccessInvitation={email:string;name:string;role:UserRole;department:string;jobTitle?:string;departmentId:string;active:boolean;processPermissions?:ProcessPermission[];canEditProcesses?:boolean;claimedUid:string|null;updatedAt:string};
export const normalizeEmail=(value:string)=>value.trim().toLowerCase();
export function validateAccount(value:{name:string;email:string;role:UserRole;department:string;jobTitle?:string},departments:Department[]){
 if(!value.name.trim()||!/^\S+@\S+\.\S+$/.test(normalizeEmail(value.email)))throw Error('Informe nome e e-mail válidos.');
 if(value.jobTitle!==undefined&&(typeof value.jobTitle!=='string'||value.jobTitle.trim().length>120))throw Error('Informe um cargo com até 120 caracteres.');
 if(!ACCESS_ROLES.includes(value.role))throw Error('Perfil inválido.');
 if(!departments.some(d=>d.active&&d.name===value.department))throw Error('Selecione um departamento ativo.');
}
export function canAccess(profile:AccountProfile|null,verified:boolean,departments:Department[]){return Boolean(verified&&profile?.active&&departments.some(d=>d.active&&d.id===profile.departmentId&&d.name===profile.department));}

/** Somente administradores ou usuários expressamente autorizados podem editar processos. */
export function canEditProcess(profile: AccountProfile | null): boolean {
  return hasProcessPermission(profile, 'edit');
}

export const PROCESS_PERMISSIONS = [
  { id: 'create', label: 'Criar processos' },
  { id: 'edit', label: 'Editar dados dos processos' },
  { id: 'delete', label: 'Excluir processos' },
  { id: 'approve', label: 'Alterar etapas' },
  { id: 'decide_approval', label: 'Aprovar, reprovar ou solicitar correção (requer edição)' },
  { id: 'pause_sla', label: 'Pausar e retomar SLA (requer edição)' },
  { id: 'transfer', label: 'Transferir processos' },
  { id: 'view_financial', label: 'Visualizar valores financeiros' }
] as const;
export type ProcessPermission = typeof PROCESS_PERMISSIONS[number]['id'];
export function hasProcessPermission(profile: AccountProfile | null, permission: ProcessPermission): boolean {
  return Boolean(profile?.active && (profile.role==='Administrador' ||
    profile.processPermissions?.includes(permission) ||
    (permission==='edit' && profile.canEditProcesses===true)));
}

/**
 * Política central de autorização.
 * Toda nova operação mutável deve ser registrada como ProcessPermission
 * e validada também na camada persistente (Firestore/serviço/API).
 * A ausência de uma permissão registrada nunca autoriza uma operação.
 */
export function authorizeProcessAction(profile: AccountProfile | null, action: string): boolean {
  const registered = PROCESS_PERMISSIONS.some(permission => permission.id === action);
  return registered && hasProcessPermission(profile, action as ProcessPermission);
}
