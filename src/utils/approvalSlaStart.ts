import type {ProcessTask,Stage} from '../types';

export function hasApprovalForwardingDateTime(task:Pick<ProcessTask,'approvalForwardedAt'>):boolean{
 const value=task.approvalForwardedAt;
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(value))return false;
 const time=Date.parse(value);
 return Number.isFinite(time)&&new Date(time).toISOString().slice(0,10)===value.slice(0,10);
}

export function isApprovalSlaStage(stageId:string,stages:readonly Stage[]):boolean{
 const stage=stages.find(item=>item.id===stageId);
 if(stage?.sidebarGroups?.length)return stage.sidebarGroups.includes('approvals');
 if(stage?.sidebarGroup)return stage.sidebarGroup==='approvals';
 return Boolean(stage?.isApprovalStage||['stage-5','stage-6'].includes(stageId));
}
