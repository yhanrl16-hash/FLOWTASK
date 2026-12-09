import type {ProcessTask} from '../types';
import {buildFinalHandoffComment} from './finalHandoffComment';
/** Sugestão CAPYS — mesma fonte da conclusão e da remessa. */
export function buildCapysFinalizationComment(task:ProcessTask):string{return buildFinalHandoffComment(task);}

/** A confirmação exige destinatário e data; a mera cópia não conclui o requisito. */
export function confirmedFinalizationComment(task:Partial<ProcessTask>):boolean{
 const prefixes=task.category==='Acordo Jurídico'?['Comentário na venda — categoria Cancelamento: ','Destinatário CRM: ','Destinatário CAPYS: ']:['Destinatário CAPYS: '];
 return (task.pendings||[]).some(p=>p.id==='post-approval:capys-responsible-comment'&&p.status==='concluida'&&Boolean(p.completedAt&&Number.isFinite(Date.parse(p.completedAt)))&&prefixes.some(prefix=>Boolean(p.notes?.startsWith(prefix)&&p.notes.slice(prefix.length).trim())));
}
