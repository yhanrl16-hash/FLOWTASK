import type {Stage} from '../types';

const reviewQueueNames=['aguardando revisao','aguardando conferencia','revisao'];
export function reviewForwardingStage(stages:readonly Stage[]):Stage|undefined{
 const normalized=(name:string)=>name.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 for(const name of reviewQueueNames){
  const matches=stages.filter(stage=>normalized(stage.name)===name);
  if(matches.length===1)return matches[0];
 }
 return undefined;
}
