import type {ProcessTask,User} from '../types';

const formatter=new Intl.DateTimeFormat('pt-BR',{
 timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short',
});
const format=(iso:string|undefined)=>iso&&Number.isFinite(Date.parse(iso))?formatter.format(new Date(iso)):'Não informado';

export function approvalTimeComments(
 task:ProcessTask,actor:User,kind:'forward'|'effective',
 before:string|undefined,after:string|undefined,registeredAt:string,id:string,
):ProcessTask['comments']{
 if(before===after)return task.comments||[];
 const label=kind==='forward'?'Encaminhamento para aprovação':'Aprovação efetiva';
 const message=after?label+': '+format(after)+' (horário de Brasília).':
  label+': registro manual removido.';
 return [{
  id,authorId:actor.id,authorName:actor.name,authorRole:actor.role,createdAt:registeredAt,isResolved:false,
  content:message+(before?' Registro anterior: '+format(before)+'.':''),
 },...(task.comments||[])];
}
