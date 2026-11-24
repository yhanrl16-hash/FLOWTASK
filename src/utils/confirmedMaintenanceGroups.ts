import type {ProcessTask,InstallmentMaintenanceGroup} from '../types';
export function confirmedMaintenanceGroups(task:Pick<ProcessTask,'installmentMaintenanceGroups'>){
 return (task.installmentMaintenanceGroups||[]).filter(g=>g.confirmed);
}
export function confirmedMaintenanceRows(task:Pick<ProcessTask,'installmentMaintenanceGroups'>){
 return confirmedMaintenanceGroups(task).flatMap(g=>g.simulation.rows.map(r=>({groupId:g.id,recipient:g.recipient,purpose:g.purpose,number:r.number,amountCents:r.amountCents,dueDate:g.dueDates?.[r.number]||(r.number===1?g.firstDueDate:'')})));
}
export function maintenanceGroupTotal(task:Pick<ProcessTask,'installmentMaintenanceGroups'>){return confirmedMaintenanceRows(task).reduce((sum,r)=>sum+r.amountCents,0)/100;}
export function validateConfirmedGroup(g:InstallmentMaintenanceGroup){
 if(!g.confirmed)return;
 if(!g.simulation.rows.every(r=>{const d=g.dueDates?.[r.number]||(r.number===1?g.firstDueDate:'');return /^\d{4}-\d{2}-\d{2}$/.test(d)&&r.amountCents>0;}))throw Error('Informe valor positivo e vencimento de todas as parcelas confirmadas.');
}
