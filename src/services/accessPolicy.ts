import type {User,UserRole} from '../types';
export const INITIAL_ADMIN_EMAIL='yhanrl16@gmail.com';
export const ACCESS_ROLES:UserRole[]=['Administrador','Gestor','Responsável','Aprovador','Visualização'];
export const INITIAL_DEPARTMENTS=['Gestão Geral','Conferência & Escrituração','Diretoria & Controladoria','Financeiro & Contas a Pagar','Operações Administrativas','Auditoria Interna','Jurídico','Atendimento & Contratos'];
export type AccountProfile=User&{canEditProcesses?:boolean;departmentId:string;active:boolean;createdAt:string;updatedAt:string};
export type Department={id:string;name:string;active:boolean};
export type AccessInvitation={email:string;name:string;role:UserRole;department:string;departmentId:string;active:boolean;canEditProcesses?:boolean;claimedUid:string|null;updatedAt:string};
export const normalizeEmail=(value:string)=>value.trim().toLowerCase();
export function validateAccount(value:{name:string;email:string;role:UserRole;department:string},departments:Department[]){
 if(!value.name.trim()||!/^\S+@\S+\.\S+$/.test(normalizeEmail(value.email)))throw Error('Informe nome e e-mail válidos.');
 if(!ACCESS_ROLES.includes(value.role))throw Error('Perfil inválido.');
 if(!departments.some(d=>d.active&&d.name===value.department))throw Error('Selecione um departamento ativo.');
}
export function canAccess(profile:AccountProfile|null,verified:boolean,departments:Department[]){return Boolean(verified&&profile?.active&&departments.some(d=>d.active&&d.id===profile.departmentId&&d.name===profile.department));}

/** Somente administradores ou usuários expressamente autorizados podem editar processos. */
export function canEditProcess(profile: AccountProfile | null): boolean {
  return Boolean(profile?.active && (profile.role === 'Administrador' || profile.canEditProcesses === true));
}
